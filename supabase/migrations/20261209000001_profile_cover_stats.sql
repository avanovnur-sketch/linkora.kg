-- =============================================================================
-- Профиль 2.0: своя обложка профиля и статистика из реальных данных платформы
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Обложка: путь к файлу в бакете avatars (папка владельца).
-- Меняется только через set_profile_cover — она проверяет, что файл свой и существует.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists cover_path text
  constraint profiles_cover_path_check check (cover_path is null or char_length(cover_path) <= 200);

create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_admin() or coalesce(current_setting('app.profile_system_change', true), '') = 'on' then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Нельзя изменить идентификатор профиля' using errcode = '42501';
  end if;
  if new.account_type is distinct from old.account_type then
    raise exception 'Тип аккаунта меняется только через выбор типа аккаунта' using errcode = '42501';
  end if;
  if new.onboarding_completed is distinct from old.onboarding_completed then
    raise exception 'Статус анкеты меняется только при её завершении' using errcode = '42501';
  end if;
  if new.cover_path is distinct from old.cover_path
     and coalesce(current_setting('app.profile_cover_change', true), '') <> 'on' then
    raise exception 'Обложка меняется только через загрузку обложки' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.set_profile_cover(p_path text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_path text := nullif(btrim(coalesce(p_path, '')), '');
  v_old  text;
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '42501';
  end if;

  select cover_path into v_old from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Профиль не найден' using errcode = 'P0002';
  end if;

  if v_path is not null and v_path is distinct from v_old then
    if v_path !~ ('^' || v_uid::text || '/[A-Za-z0-9._-]{1,120}$') then
      raise exception 'Некорректный файл обложки' using errcode = '22023';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = v_path) then
      raise exception 'Файл обложки не найден — загрузите его заново' using errcode = '22023';
    end if;
  end if;

  perform set_config('app.profile_cover_change', 'on', true);
  update public.profiles set cover_path = v_path where id = v_uid;
  perform set_config('app.profile_cover_change', '', true);

  -- Старый файл клиент удаляет сам (своя папка), поэтому возвращаем его путь
  return jsonb_build_object(
    'cover_path', v_path,
    'old_path', case when v_old is distinct from v_path then v_old end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Статистика профиля — только чтение, только реальные данные.
-- Те же правила доступа, что у get_public_profile: скрытый профиль — null.
-- Пройденные курсы показываются, только если зрителю открыт раздел «Сертификаты».
-- ---------------------------------------------------------------------------
create or replace function public.get_profile_stats(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  p        public.profiles%rowtype;
  vis      public.profile_visibility%rowtype;
  can_certificates boolean;
begin
  select * into p from public.profiles where username = lower(p_username);
  if not found then
    return null;
  end if;
  if not p.onboarding_completed and p.id is distinct from v_uid and not public.is_admin() then
    return null;
  end if;

  select * into vis from public.profile_visibility where user_id = p.id;
  if not found then
    vis.profile_level := 'private';
    vis.field_levels := '{}'::jsonb;
  end if;
  if not public.viewer_can_see(p.id, vis.profile_level) then
    return null;
  end if;

  can_certificates := public.viewer_can_see(
    p.id, coalesce(coalesce(vis.field_levels, '{}'::jsonb)->>'certificates', 'public')::public.visibility_level
  );

  return jsonb_build_object(
    'services', (select count(*) from public.service_offers s where s.seller_id = p.id and s.status = 'published'),
    'completed_orders', (select count(*) from public.service_orders o where o.seller_id = p.id and o.status = 'completed'),
    'clients', (select count(distinct o.buyer_id) from public.service_orders o where o.seller_id = p.id and o.status = 'completed'),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.service_reviews r where r.seller_id = p.id),
    'reviews', (select count(*) from public.service_reviews r where r.seller_id = p.id),
    'projects', (select count(*) from public.project_listings l where l.seller_id = p.id and l.status in ('published', 'sold')),
    'projects_sold', (select count(*) from public.project_listings l where l.seller_id = p.id and l.status = 'sold'),
    'courses_taught', (select count(*) from public.courses c where c.author_id = p.id and c.status = 'published'),
    'students', (
      select count(distinct e.student_id)
      from public.course_enrollments e join public.courses c on c.id = e.course_id
      where c.author_id = p.id and c.status = 'published' and e.status = 'active'
    ),
    'courses_completed', case when can_certificates then (
      select count(*) from public.course_enrollments e
      where e.student_id = p.id and e.status = 'active' and e.completed_at is not null
    ) end,
    'jobs_open', (select count(*) from public.jobs j where j.company_id = p.id and j.status = 'published'),
    'groups', (
      select count(*) from public.group_members gm join public.groups g on g.id = gm.group_id
      where gm.user_id = p.id and gm.status = 'active' and g.deleted_at is null and g.visibility = 'open'
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Публичный профиль: добавлена обложка (cover_path)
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
      'cover_path', p.cover_path,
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

revoke execute on function public.set_profile_cover(text) from public, anon, authenticated;
revoke execute on function public.get_profile_stats(text) from public, anon, authenticated;
grant execute on function public.set_profile_cover(text) to authenticated;
grant execute on function public.get_profile_stats(text) to anon, authenticated;
