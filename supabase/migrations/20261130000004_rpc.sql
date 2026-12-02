-- =============================================================================
-- ЭТАП 1. RPC-функции (серверная бизнес-логика)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Может ли текущий зритель видеть данные уровня p_level владельца p_owner
-- ---------------------------------------------------------------------------
create or replace function public.viewer_can_see(p_owner uuid, p_level public.visibility_level)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is not null and auth.uid() = p_owner then true
    when public.is_admin() then true
    when p_level = 'public' then true
    when p_level = 'registered' then auth.uid() is not null
    when p_level = 'verified_companies' then exists (
      select 1 from public.company_profiles c
      join public.profiles p on p.id = c.user_id
      where c.user_id = auth.uid() and c.is_verified and p.account_type = 'company'
    )
    else false
  end;
$$;

-- ---------------------------------------------------------------------------
-- Выбор типа аккаунта. Роль admin назначить невозможно — допустимы
-- только developer / company (тип параметра account_type).
-- ---------------------------------------------------------------------------
create or replace function public.choose_account_type(p_type public.account_type)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Профиль не найден' using errcode = 'P0002';
  end if;

  if v_profile.onboarding_completed and v_profile.account_type is distinct from p_type then
    raise exception 'Тип аккаунта нельзя изменить после завершения анкеты' using errcode = '42501';
  end if;

  perform set_config('app.profile_system_change', 'on', true);
  update public.profiles set account_type = p_type where id = v_uid;
  perform set_config('app.profile_system_change', 'off', true);

  delete from public.user_roles
   where user_id = v_uid and role in ('developer', 'company') and role::text <> p_type::text;

  insert into public.user_roles (user_id, role)
  values (v_uid, p_type::text::public.app_role)
  on conflict (user_id, role) do nothing;

  if p_type = 'developer' then
    insert into public.developer_profiles (user_id) values (v_uid) on conflict (user_id) do nothing;
  else
    insert into public.company_profiles (user_id, name)
    values (v_uid, nullif(left(coalesce(v_profile.display_name, ''), 120), ''))
    on conflict (user_id) do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Список незаполненных обязательных полей
-- ---------------------------------------------------------------------------
create or replace function public.get_onboarding_missing_fields()
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  p public.profiles%rowtype;
  d public.developer_profiles%rowtype;
  c public.company_profiles%rowtype;
  missing text[] := '{}';
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;

  select * into p from public.profiles where id = v_uid;
  if p.account_type is null then
    return array['account_type'];
  end if;

  if p.account_type = 'developer' then
    select * into d from public.developer_profiles where user_id = v_uid;
    if coalesce(trim(p.first_name), '') = '' then missing := array_append(missing, 'first_name'); end if;
    if coalesce(trim(p.last_name), '') = '' then missing := array_append(missing, 'last_name'); end if;
    if coalesce(trim(p.display_name), '') = '' then missing := array_append(missing, 'display_name'); end if;
    if p.username is null then missing := array_append(missing, 'username'); end if;
    if coalesce(trim(p.country), '') = '' then missing := array_append(missing, 'country'); end if;
    if coalesce(trim(d.headline), '') = '' then missing := array_append(missing, 'headline'); end if;
    if coalesce(cardinality(d.specializations), 0) = 0 then missing := array_append(missing, 'specializations'); end if;
    if not exists (select 1 from public.developer_skills s where s.user_id = v_uid) then
      missing := array_append(missing, 'skills');
    end if;
    if coalesce(cardinality(d.work_statuses), 0) = 0 then missing := array_append(missing, 'work_statuses'); end if;
  else
    select * into c from public.company_profiles where user_id = v_uid;
    if coalesce(trim(c.name), '') = '' then missing := array_append(missing, 'name'); end if;
    if c.activity_type is null then missing := array_append(missing, 'activity_type'); end if;
    if p.username is null then missing := array_append(missing, 'username'); end if;
    if coalesce(trim(p.country), '') = '' then missing := array_append(missing, 'country'); end if;
  end if;

  return missing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Завершение анкеты: сервер сам проверяет обязательные поля
-- ---------------------------------------------------------------------------
create or replace function public.complete_onboarding()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_missing text[];
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;

  v_missing := public.get_onboarding_missing_fields();
  if cardinality(v_missing) > 0 then
    return jsonb_build_object('ok', false, 'missing', to_jsonb(v_missing));
  end if;

  perform set_config('app.profile_system_change', 'on', true);
  update public.profiles set onboarding_completed = true where id = v_uid;
  perform set_config('app.profile_system_change', 'off', true);

  return jsonb_build_object('ok', true, 'missing', '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Найти навык в справочнике или создать пользовательский
-- ---------------------------------------------------------------------------
create or replace function public.get_or_create_skill(p_name text, p_category text default 'other')
returns public.skills
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_slug text;
  v_cat  text := coalesce(nullif(p_category, ''), 'other');
  v_skill public.skills%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 50 or v_name !~ '^[[:alnum:] .+#/_\-]+$' then
    raise exception 'Название навыка: 1–50 символов, буквы, цифры и . + # / - _' using errcode = '22023';
  end if;
  if v_cat not in ('frontend','backend','database','mobile','devops','design','data','tools','other') then
    v_cat := 'other';
  end if;

  v_slug := lower(replace(v_name, ' ', '-'));

  select * into v_skill from public.skills where slug = v_slug;
  if found then
    return v_skill;
  end if;

  if (select count(*) from public.skills where created_by = v_uid) >= 100 then
    raise exception 'Достигнут лимит пользовательских навыков' using errcode = '54000';
  end if;

  insert into public.skills (name, slug, category, is_system, created_by)
  values (v_name, v_slug, v_cat, false, v_uid)
  on conflict (slug) do update set slug = excluded.slug
  returning * into v_skill;

  return v_skill;
end;
$$;

-- ---------------------------------------------------------------------------
-- Проверка доступности username
-- ---------------------------------------------------------------------------
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_username ~ '^[a-z0-9_]{3,30}$'
     and lower(p_username) not in ('admin','administrator','root','support','api','auth','dashboard',
                                   'settings','login','register','onboarding','u','c','null','undefined')
     and not exists (
       select 1 from public.profiles
       where username = lower(p_username) and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
     );
$$;

-- ---------------------------------------------------------------------------
-- Публичный профиль. Единственная точка чтения чужих профилей.
-- Каждый раздел проверяется отдельно: уровень профиля И уровень раздела.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p   public.profiles%rowtype;
  vis public.profile_visibility%rowtype;
  d   public.developer_profiles%rowtype;
  c   public.company_profiles%rowtype;
  v_is_owner boolean;
  v_defaults jsonb := '{"salary":"private","contacts":"registered"}'::jsonb;
  v_levels jsonb;
  result jsonb;

  -- раздел виден?
  can_about boolean; can_location boolean; can_contacts boolean; can_salary boolean;
  can_work boolean; can_skills boolean; can_education boolean; can_experience boolean;
  can_portfolio boolean; can_certificates boolean; can_achievements boolean;
  can_links boolean; can_social boolean;
begin
  select * into p from public.profiles where username = lower(p_username);
  if not found then
    return null;
  end if;

  v_is_owner := auth.uid() is not null and auth.uid() = p.id;

  if not p.onboarding_completed and not v_is_owner and not public.is_admin() then
    return null;
  end if;

  select * into vis from public.profile_visibility where user_id = p.id;
  if not found then
    vis.profile_level := 'private';
    vis.field_levels := '{}'::jsonb;
  end if;

  if not public.viewer_can_see(p.id, vis.profile_level) then
    if vis.profile_level = 'private' then
      return null;
    end if;
    -- Сообщаем только, что доступ ограничен, без каких-либо данных
    return jsonb_build_object('restricted', true, 'required_level', vis.profile_level);
  end if;

  v_levels := v_defaults || coalesce(vis.field_levels, '{}'::jsonb);

  can_about        := public.viewer_can_see(p.id, coalesce(v_levels->>'about', 'public')::public.visibility_level);
  can_location     := public.viewer_can_see(p.id, coalesce(v_levels->>'location', 'public')::public.visibility_level);
  can_contacts     := public.viewer_can_see(p.id, coalesce(v_levels->>'contacts', 'public')::public.visibility_level);
  can_salary       := public.viewer_can_see(p.id, coalesce(v_levels->>'salary', 'public')::public.visibility_level);
  can_work         := public.viewer_can_see(p.id, coalesce(v_levels->>'work_preferences', 'public')::public.visibility_level);
  can_skills       := public.viewer_can_see(p.id, coalesce(v_levels->>'skills', 'public')::public.visibility_level);
  can_education    := public.viewer_can_see(p.id, coalesce(v_levels->>'education', 'public')::public.visibility_level);
  can_experience   := public.viewer_can_see(p.id, coalesce(v_levels->>'experience', 'public')::public.visibility_level);
  can_portfolio    := public.viewer_can_see(p.id, coalesce(v_levels->>'portfolio', 'public')::public.visibility_level);
  can_certificates := public.viewer_can_see(p.id, coalesce(v_levels->>'certificates', 'public')::public.visibility_level);
  can_achievements := public.viewer_can_see(p.id, coalesce(v_levels->>'achievements', 'public')::public.visibility_level);
  can_links        := public.viewer_can_see(p.id, coalesce(v_levels->>'links', 'public')::public.visibility_level);
  can_social       := public.viewer_can_see(p.id, coalesce(v_levels->>'social_accounts', 'public')::public.visibility_level);

  result := jsonb_build_object(
    'restricted', false,
    'is_owner', v_is_owner,
    'profile', jsonb_build_object(
      'username', p.username,
      'display_name', p.display_name,
      'first_name', p.first_name,
      'last_name', p.last_name,
      'avatar_url', p.avatar_url,
      'account_type', p.account_type,
      'country', case when can_location then p.country end,
      'city', case when can_location then p.city end,
      'timezone', case when can_location then p.timezone end,
      'member_since', p.created_at
    )
  );

  if can_social then
    result := result || jsonb_build_object('social_accounts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'provider', s.provider,
        'username', s.username,
        'display_name', s.display_name,
        'profile_url', s.profile_url,
        'is_verified', s.is_verified,
        -- публичные репозитории GitHub (только для подтверждённого подключения)
        'repos', case when s.provider = 'github' and s.is_verified
                      then coalesce(s.data->'repos', '[]'::jsonb) else '[]'::jsonb end
      ) order by s.provider)
      from public.social_accounts s
      where s.user_id = p.id and s.show_on_profile
    ), '[]'::jsonb));
  end if;

  if p.account_type = 'developer' then
    select * into d from public.developer_profiles where user_id = p.id;

    result := result || jsonb_build_object('developer', jsonb_strip_nulls(jsonb_build_object(
      'headline', d.headline,
      'short_bio', d.short_bio,
      'about', case when can_about then d.about end,
      'languages', to_jsonb(d.languages),
      'specializations', to_jsonb(d.specializations),
      'other_specialization', d.other_specialization,
      'no_commercial_experience', d.no_commercial_experience,
      'work_statuses', case when can_work then to_jsonb(d.work_statuses) end,
      'desired_position', case when can_work then d.desired_position end,
      'work_formats', case when can_work then to_jsonb(d.work_formats) end,
      'open_to_relocation', case when can_work then d.open_to_relocation end,
      'available_from', case when can_work then d.available_from end,
      'salary_min', case when can_salary then d.salary_min end,
      'salary_max', case when can_salary then d.salary_max end,
      'salary_currency', case when can_salary then d.salary_currency end,
      'links', case when can_links then d.links end
    )));

    if can_skills then
      result := result || jsonb_build_object('skills', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', sk.name, 'category', sk.category, 'level', ds.level,
          'years_experience', ds.years_experience, 'wants_to_learn_more', ds.wants_to_learn_more
        ) order by ds.level desc, sk.name)
        from public.developer_skills ds join public.skills sk on sk.id = ds.skill_id
        where ds.user_id = p.id
      ), '[]'::jsonb));
    end if;

    if can_education then
      result := result || jsonb_build_object('education', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'kind', e.kind, 'institution', e.institution, 'specialization', e.specialization,
          'degree_level', e.degree_level, 'start_date', e.start_date, 'end_date', e.end_date,
          'status', e.status, 'description', e.description, 'verification_url', e.verification_url
        )) order by e.start_date desc nulls last)
        from public.education e where e.user_id = p.id
      ), '[]'::jsonb));
    end if;

    if can_experience then
      result := result || jsonb_build_object('experience', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'experience_type', w.experience_type, 'company', w.company, 'position', w.position,
          'description', w.description, 'technologies', to_jsonb(w.technologies),
          'start_date', w.start_date, 'end_date', w.end_date, 'is_current', w.is_current,
          'achievements', w.achievements
        )) order by w.is_current desc, w.start_date desc)
        from public.work_experience w where w.user_id = p.id
      ), '[]'::jsonb));
    end if;

    if can_portfolio then
      result := result || jsonb_build_object('portfolio', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', pp.id, 'title', pp.title, 'description', pp.description, 'category', pp.category,
          'screenshots', to_jsonb(pp.screenshots), 'video_url', pp.video_url, 'demo_url', pp.demo_url,
          'github_url', pp.github_url, 'figma_url', pp.figma_url, 'technologies', to_jsonb(pp.technologies),
          'role', pp.role, 'contribution', pp.contribution, 'created_on', pp.created_on,
          'status', pp.status, 'project_type', pp.project_type, 'ready_for_sale', pp.ready_for_sale
        )) order by pp.sort_order, pp.created_on desc nulls last)
        from public.portfolio_projects pp where pp.user_id = p.id
      ), '[]'::jsonb));
    end if;

    if can_certificates then
      result := result || jsonb_build_object('certificates', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'title', ce.title, 'issuer', ce.issuer, 'issue_date', ce.issue_date,
          'expiry_date', ce.expiry_date, 'credential_id', ce.credential_id,
          'credential_url', ce.credential_url, 'file_url', ce.file_url
        )) order by ce.issue_date desc nulls last)
        from public.certificates ce where ce.user_id = p.id
      ), '[]'::jsonb));
    end if;

    if can_achievements then
      result := result || jsonb_build_object('achievements', coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'achievement_type', a.achievement_type, 'title', a.title, 'description', a.description,
          'achieved_on', a.achieved_on, 'url', a.url
        )) order by a.achieved_on desc nulls last)
        from public.achievements a where a.user_id = p.id
      ), '[]'::jsonb));
    end if;

  elsif p.account_type = 'company' then
    select * into c from public.company_profiles where user_id = p.id;

    result := result || jsonb_build_object('company', jsonb_strip_nulls(jsonb_build_object(
      'name', c.name,
      'activity_type', c.activity_type,
      'short_description', case when can_about then c.short_description end,
      'website', c.website,
      'industry', c.industry,
      'company_size', c.company_size,
      'is_verified', c.is_verified,
      'contact_email', case when can_contacts then c.contact_email end,
      'phone', case when can_contacts then c.phone end,
      'telegram', case when can_contacts then c.telegram end,
      'contact_person_name', case when can_contacts then c.contact_person_name end,
      'contact_person_position', case when can_contacts then c.contact_person_position end
    )));
  end if;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Удаление собственного аккаунта (данные удаляются каскадно).
-- Файлы в Storage клиент удаляет перед вызовом через Storage API.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if public.has_role(v_uid, 'admin') then
    raise exception 'Аккаунт администратора нельзя удалить самостоятельно' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на выполнение функций
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_valid_url(text) to anon, authenticated;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_developer(uuid) to authenticated;
grant execute on function public.viewer_can_see(uuid, public.visibility_level) to anon, authenticated;
grant execute on function public.choose_account_type(public.account_type) to authenticated;
grant execute on function public.get_onboarding_missing_fields() to authenticated;
grant execute on function public.complete_onboarding() to authenticated;
grant execute on function public.get_or_create_skill(text, text) to authenticated;
grant execute on function public.is_username_available(text) to authenticated;
grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Триггерные функции вызываются системой; явные права не нужны.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
