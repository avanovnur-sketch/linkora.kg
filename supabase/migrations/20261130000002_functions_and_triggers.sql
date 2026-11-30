-- =============================================================================
-- ЭТАП 1. Функции, триггеры, серверная валидация
-- =============================================================================

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','user_roles','developer_profiles','company_profiles','skills','developer_skills',
    'education','work_experience','portfolio_projects','certificates','achievements',
    'social_accounts','profile_visibility','user_preferences'
  ] loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$I', t);
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Роли
-- ---------------------------------------------------------------------------
create or replace function public.has_role(p_user_id uuid, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = p_user_id and ur.role = p_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and public.has_role(auth.uid(), 'admin');
$$;

-- ---------------------------------------------------------------------------
-- Автоматическое создание профиля после регистрации (email или OAuth)
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta        jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full      text  := nullif(trim(coalesce(meta->>'full_name', meta->>'name', '')), '');
  v_first     text  := nullif(trim(coalesce(meta->>'first_name', '')), '');
  v_last      text  := nullif(trim(coalesce(meta->>'last_name', '')), '');
  v_avatar    text  := nullif(coalesce(meta->>'avatar_url', meta->>'picture', ''), '');
begin
  if v_first is null and v_full is not null then
    v_first := split_part(v_full, ' ', 1);
    v_last  := coalesce(v_last, nullif(trim(substr(v_full, char_length(split_part(v_full, ' ', 1)) + 1)), ''));
  end if;

  if v_avatar is not null and not public.is_valid_url(v_avatar) then
    v_avatar := null;
  end if;

  insert into public.profiles (id, first_name, last_name, display_name, avatar_url)
  values (
    new.id,
    left(v_first, 60),
    left(v_last, 60),
    left(coalesce(v_full, nullif(trim(concat_ws(' ', v_first, v_last)), '')), 80),
    v_avatar
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'user')
  on conflict (user_id, role) do nothing;

  insert into public.profile_visibility (user_id) values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_preferences (user_id) values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Защита служебных полей профиля: account_type и onboarding_completed
-- меняются только через RPC choose_account_type / complete_onboarding.
-- ---------------------------------------------------------------------------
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
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect on public.profiles;
create trigger trg_profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Верификация компании — только администратор
-- ---------------------------------------------------------------------------
create or replace function public.protect_company_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_admin() then
    if new.is_verified and (tg_op = 'INSERT' or not old.is_verified) then
      new.verified_at := now();
    elsif not new.is_verified then
      new.verified_at := null;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.verified_at := null;
  else
    new.is_verified := old.is_verified;
    new.verified_at := old.verified_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_company_profiles_verification on public.company_profiles;
create trigger trg_company_profiles_verification
  before insert or update on public.company_profiles
  for each row execute function public.protect_company_verification();

-- ---------------------------------------------------------------------------
-- Валидация профессиональных ссылок разработчика (jsonb links)
-- ---------------------------------------------------------------------------
create or replace function public.validate_developer_links()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
  v jsonb;
  allowed text[] := array[
    'github','gitlab','linkedin','figma','behance','dribbble','stackoverflow',
    'codepen','huggingface','kaggle','youtube','website','telegram'
  ];
begin
  for k, v in select * from jsonb_each(new.links) loop
    if not (k = any(allowed)) then
      raise exception 'Недопустимая ссылка: %', k using errcode = '22023';
    end if;
    if jsonb_typeof(v) <> 'string' then
      raise exception 'Ссылка % должна быть строкой', k using errcode = '22023';
    end if;
    if k = 'telegram' then
      if (v #>> '{}') !~ '^@?[A-Za-z0-9_]{5,32}$' then
        raise exception 'Некорректный username Telegram' using errcode = '22023';
      end if;
    elsif not public.is_valid_url(v #>> '{}') then
      raise exception 'Некорректный URL для %', k using errcode = '22023';
    end if;
  end loop;

  -- completed_steps: только шаги 1..10 без повторов
  if exists (select 1 from unnest(new.completed_steps) s where s < 1 or s > 10) then
    raise exception 'Некорректный номер шага' using errcode = '22023';
  end if;
  new.completed_steps := array(select distinct s from unnest(new.completed_steps) s order by s);

  -- тексты в массивах
  if exists (select 1 from unnest(new.languages) l where char_length(l) not between 1 and 40) then
    raise exception 'Некорректный язык' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_developer_profiles_validate on public.developer_profiles;
create trigger trg_developer_profiles_validate
  before insert or update on public.developer_profiles
  for each row execute function public.validate_developer_links();

-- Технологии в опыте и портфолио
create or replace function public.validate_text_array_items()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from unnest(new.technologies) t where char_length(t) not between 1 and 50) then
    raise exception 'Название технологии должно быть от 1 до 50 символов' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_work_experience_validate on public.work_experience;
create trigger trg_work_experience_validate
  before insert or update on public.work_experience
  for each row execute function public.validate_text_array_items();

drop trigger if exists trg_portfolio_projects_validate on public.portfolio_projects;
create trigger trg_portfolio_projects_validate
  before insert or update on public.portfolio_projects
  for each row execute function public.validate_text_array_items();

-- Скриншоты портфолио — только из нашего Storage и только из папки владельца
create or replace function public.validate_portfolio_screenshots()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  s text;
begin
  foreach s in array new.screenshots loop
    if s !~ ('/storage/v1/object/public/portfolio/' || new.user_id::text || '/') then
      raise exception 'Скриншот должен быть загружен через платформу' using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_portfolio_projects_screens on public.portfolio_projects;
create trigger trg_portfolio_projects_screens
  before insert or update on public.portfolio_projects
  for each row execute function public.validate_portfolio_screenshots();

-- ---------------------------------------------------------------------------
-- Валидация настроек видимости
-- ---------------------------------------------------------------------------
create or replace function public.validate_profile_visibility()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
  v jsonb;
  allowed text[] := array[
    'about','location','contacts','salary','work_preferences','skills','education',
    'experience','portfolio','certificates','achievements','links','social_accounts'
  ];
begin
  if jsonb_typeof(new.field_levels) <> 'object' then
    raise exception 'field_levels должен быть объектом' using errcode = '22023';
  end if;
  for k, v in select * from jsonb_each(new.field_levels) loop
    if not (k = any(allowed)) then
      raise exception 'Неизвестный раздел видимости: %', k using errcode = '22023';
    end if;
    if jsonb_typeof(v) <> 'string'
       or (v #>> '{}') not in ('public','registered','verified_companies','private') then
      raise exception 'Некорректный уровень видимости для %', k using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_profile_visibility_validate on public.profile_visibility;
create trigger trg_profile_visibility_validate
  before insert or update on public.profile_visibility
  for each row execute function public.validate_profile_visibility();

-- ---------------------------------------------------------------------------
-- social_accounts: статус «подтверждено» выставляет только сервер —
-- по наличию реальной OAuth-идентичности в auth.identities.
-- ---------------------------------------------------------------------------
create or replace function public.verify_social_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth_provider text;
  v_identity record;
begin
  v_auth_provider := case new.provider
    when 'google'   then 'google'
    when 'github'   then 'github'
    when 'gitlab'   then 'gitlab'
    when 'figma'    then 'figma'
    when 'linkedin' then 'linkedin_oidc'
    else null
  end;

  new.is_verified := false;

  if new.connection_type = 'oauth' then
    if v_auth_provider is null then
      raise exception 'Сервис % не поддерживает OAuth-подключение', new.provider using errcode = '22023';
    end if;

    select i.provider_id, i.identity_data
      into v_identity
      from auth.identities i
     where i.user_id = new.user_id and i.provider = v_auth_provider
     limit 1;

    if not found then
      raise exception 'Аккаунт % не привязан через OAuth', new.provider using errcode = '42501';
    end if;

    new.external_id := v_identity.provider_id;
    new.is_verified := true;
  end if;

  if new.provider = 'telegram' and new.username is not null and new.username !~ '^@?[A-Za-z0-9_]{5,32}$' then
    raise exception 'Некорректный username Telegram' using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_social_accounts_verify on public.social_accounts;
create trigger trg_social_accounts_verify
  before insert or update on public.social_accounts
  for each row execute function public.verify_social_account();
