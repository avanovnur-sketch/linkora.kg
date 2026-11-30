-- =============================================================================
-- ЭТАП 1. Типы и таблицы
-- Все пользовательские данные связаны с auth.users через user_id / id.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Перечисления
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('user', 'developer', 'company', 'moderator', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_type as enum ('developer', 'company');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.visibility_level as enum ('public', 'registered', 'verified_companies', 'private');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.skill_level as enum ('beginner', 'intermediate', 'advanced', 'expert');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.education_kind as enum ('higher', 'college', 'school', 'online_course', 'it_school', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.education_status as enum ('studying', 'completed', 'paused', 'dropped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.experience_type as enum ('commercial', 'freelance', 'internship', 'educational', 'personal', 'open_source');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('idea', 'in_progress', 'completed', 'maintained', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_type as enum ('personal', 'educational', 'commercial', 'team', 'open_source');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.achievement_type as enum ('diploma', 'hackathon', 'competition', 'award', 'open_source', 'professional', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.company_activity as enum (
    'it_company', 'startup', 'cafe_restaurant', 'shop', 'online_shop', 'education',
    'medicine', 'manufacturing', 'entrepreneurship', 'private_client', 'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.company_size as enum ('solo', 's2_10', 's11_50', 's51_200', 's201_1000', 's1000_plus');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.social_provider as enum ('google', 'github', 'gitlab', 'telegram', 'figma', 'linkedin', 'behance', 'dribbble');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.theme_preference as enum ('light', 'dark', 'system');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Вспомогательная проверка URL (используется в CHECK)
-- ---------------------------------------------------------------------------
create or replace function public.is_valid_url(p_url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_url is null
      or (char_length(p_url) <= 500 and p_url ~* '^https?://[^\s/$.?#][^\s]*$');
$$;

-- ---------------------------------------------------------------------------
-- profiles — базовый профиль для любого пользователя
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  first_name            text check (char_length(first_name) <= 60),
  last_name             text check (char_length(last_name) <= 60),
  display_name          text check (char_length(display_name) <= 80),
  username              text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_url            text check (public.is_valid_url(avatar_url)),
  account_type          public.account_type,
  onboarding_completed  boolean not null default false,
  country               text check (char_length(country) <= 80),
  city                  text check (char_length(city) <= 80),
  timezone              text check (char_length(timezone) <= 64),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists profiles_account_type_idx on public.profiles (account_type);

-- ---------------------------------------------------------------------------
-- user_roles — роли. Пользователь не может писать сюда напрямую.
-- ---------------------------------------------------------------------------
create table if not exists public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        public.app_role not null,
  granted_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, role)
);

create index if not exists user_roles_user_id_idx on public.user_roles (user_id);

-- ---------------------------------------------------------------------------
-- developer_profiles
-- ---------------------------------------------------------------------------
create table if not exists public.developer_profiles (
  user_id                   uuid primary key references auth.users (id) on delete cascade,
  headline                  text check (char_length(headline) <= 120),
  short_bio                 text check (char_length(short_bio) <= 300),
  about                     text check (char_length(about) <= 5000),
  languages                 text[] not null default '{}' check (cardinality(languages) <= 20),
  specializations           text[] not null default '{}' check (
    specializations <@ array[
      'frontend','backend','fullstack','uiux','mobile','devops','qa',
      'data_science','ml','ai','cybersecurity','database','other'
    ]::text[]
  ),
  other_specialization      text check (char_length(other_specialization) <= 100),
  no_commercial_experience  boolean not null default false,
  work_statuses             text[] not null default '{}' check (
    work_statuses <@ array[
      'first_it_job','job_search','internship','remote_job','freelance_orders',
      'offer_services','sell_projects','team_search','open_to_offers','not_looking'
    ]::text[]
  ),
  desired_position          text check (char_length(desired_position) <= 120),
  salary_min                integer check (salary_min >= 0 and salary_min <= 100000000),
  salary_max                integer check (salary_max >= 0 and salary_max <= 100000000),
  salary_currency           text not null default 'USD' check (salary_currency in ('USD','EUR','KGS','KZT','RUB','UZS')),
  work_formats              text[] not null default '{}' check (work_formats <@ array['remote','office','hybrid']::text[]),
  open_to_relocation        boolean not null default false,
  available_from            date,
  links                     jsonb not null default '{}'::jsonb check (jsonb_typeof(links) = 'object'),
  current_step              smallint not null default 1 check (current_step between 1 and 10),
  completed_steps           smallint[] not null default '{}',
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint developer_salary_range check (salary_min is null or salary_max is null or salary_max >= salary_min)
);

create index if not exists developer_profiles_specializations_idx on public.developer_profiles using gin (specializations);
create index if not exists developer_profiles_work_statuses_idx on public.developer_profiles using gin (work_statuses);

-- ---------------------------------------------------------------------------
-- company_profiles (компания или частный клиент)
-- ---------------------------------------------------------------------------
create table if not exists public.company_profiles (
  user_id                  uuid primary key references auth.users (id) on delete cascade,
  name                     text check (char_length(name) between 1 and 120),
  activity_type            public.company_activity,
  short_description        text check (char_length(short_description) <= 1000),
  website                  text check (public.is_valid_url(website)),
  contact_email            text check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone                    text check (phone is null or phone ~ '^\+?[0-9 ()\-]{6,20}$'),
  telegram                 text check (telegram is null or telegram ~ '^@?[A-Za-z0-9_]{5,32}$'),
  contact_person_name      text check (char_length(contact_person_name) <= 120),
  contact_person_position  text check (char_length(contact_person_position) <= 120),
  company_size             public.company_size,
  industry                 text check (char_length(industry) <= 120),
  is_verified              boolean not null default false,
  verified_at              timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index if not exists company_profiles_activity_idx on public.company_profiles (activity_type);
create index if not exists company_profiles_verified_idx on public.company_profiles (is_verified) where is_verified;

-- ---------------------------------------------------------------------------
-- skills — общий справочник навыков
-- ---------------------------------------------------------------------------
create table if not exists public.skills (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 50),
  slug        text not null unique check (char_length(slug) between 1 and 60),
  category    text not null default 'other' check (category in ('frontend','backend','database','mobile','devops','design','data','tools','other')),
  is_system   boolean not null default false,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists skills_category_idx on public.skills (category);
create index if not exists skills_created_by_idx on public.skills (created_by);

-- ---------------------------------------------------------------------------
-- developer_skills
-- ---------------------------------------------------------------------------
create table if not exists public.developer_skills (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  skill_id             uuid not null references public.skills (id) on delete cascade,
  level                public.skill_level not null default 'intermediate',
  years_experience     numeric(3,1) check (years_experience >= 0 and years_experience <= 50),
  wants_to_learn_more  boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (user_id, skill_id)
);

create index if not exists developer_skills_user_idx on public.developer_skills (user_id);
create index if not exists developer_skills_skill_idx on public.developer_skills (skill_id);

-- ---------------------------------------------------------------------------
-- education (вузы, колледжи, курсы, IT-школы)
-- ---------------------------------------------------------------------------
create table if not exists public.education (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  kind              public.education_kind not null default 'higher',
  institution       text not null check (char_length(institution) between 1 and 200),
  specialization    text check (char_length(specialization) <= 200),
  degree_level      text check (char_length(degree_level) <= 100),
  start_date        date,
  end_date          date,
  status            public.education_status not null default 'completed',
  description       text check (char_length(description) <= 2000),
  verification_url  text check (public.is_valid_url(verification_url)),
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint education_dates check (start_date is null or end_date is null or end_date >= start_date)
);

create index if not exists education_user_idx on public.education (user_id);

-- ---------------------------------------------------------------------------
-- work_experience
-- ---------------------------------------------------------------------------
create table if not exists public.work_experience (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  experience_type  public.experience_type not null default 'commercial',
  company          text check (char_length(company) <= 200),
  position         text not null check (char_length(position) between 1 and 150),
  description      text check (char_length(description) <= 3000),
  technologies     text[] not null default '{}' check (cardinality(technologies) <= 40),
  start_date       date not null,
  end_date         date,
  is_current       boolean not null default false,
  achievements     text check (char_length(achievements) <= 3000),
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint work_experience_dates check (end_date is null or end_date >= start_date),
  constraint work_experience_current check (not (is_current and end_date is not null))
);

create index if not exists work_experience_user_idx on public.work_experience (user_id);

-- ---------------------------------------------------------------------------
-- portfolio_projects
-- ---------------------------------------------------------------------------
create table if not exists public.portfolio_projects (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 150),
  description    text check (char_length(description) <= 5000),
  category       text check (char_length(category) <= 80),
  screenshots    text[] not null default '{}' check (cardinality(screenshots) <= 10),
  video_url      text check (public.is_valid_url(video_url)),
  demo_url       text check (public.is_valid_url(demo_url)),
  github_url     text check (public.is_valid_url(github_url)),
  figma_url      text check (public.is_valid_url(figma_url)),
  technologies   text[] not null default '{}' check (cardinality(technologies) <= 40),
  role           text check (char_length(role) <= 120),
  contribution   text check (char_length(contribution) <= 3000),
  created_on     date,
  status         public.project_status not null default 'completed',
  project_type   public.project_type not null default 'personal',
  ready_for_sale boolean not null default false, -- флаг на будущее; продажа не реализована
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists portfolio_projects_user_idx on public.portfolio_projects (user_id);

-- ---------------------------------------------------------------------------
-- certificates
-- ---------------------------------------------------------------------------
create table if not exists public.certificates (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 200),
  issuer          text check (char_length(issuer) <= 200),
  issue_date      date,
  expiry_date     date,
  credential_id   text check (char_length(credential_id) <= 200),
  credential_url  text check (public.is_valid_url(credential_url)),
  file_url        text check (public.is_valid_url(file_url)),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint certificates_dates check (issue_date is null or expiry_date is null or expiry_date >= issue_date)
);

create index if not exists certificates_user_idx on public.certificates (user_id);

-- ---------------------------------------------------------------------------
-- achievements (дипломы, хакатоны, конкурсы, награды, open source)
-- ---------------------------------------------------------------------------
create table if not exists public.achievements (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  achievement_type  public.achievement_type not null default 'other',
  title             text not null check (char_length(title) between 1 and 200),
  description       text check (char_length(description) <= 2000),
  achieved_on       date,
  url               text check (public.is_valid_url(url)),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists achievements_user_idx on public.achievements (user_id);

-- ---------------------------------------------------------------------------
-- social_accounts — сервисы, подключённые к профилю
-- connection_type = 'oauth'  — подтверждено через OAuth-идентичность Supabase
-- connection_type = 'manual' — пользователь указал ссылку/username вручную
-- ---------------------------------------------------------------------------
create table if not exists public.social_accounts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  provider         public.social_provider not null,
  connection_type  text not null default 'manual' check (connection_type in ('oauth', 'manual')),
  external_id      text check (char_length(external_id) <= 100),
  username         text check (char_length(username) <= 100),
  display_name     text check (char_length(display_name) <= 120),
  profile_url      text check (public.is_valid_url(profile_url)),
  avatar_url       text check (public.is_valid_url(avatar_url)),
  scopes           text[] not null default '{}',
  data             jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536),
  is_verified      boolean not null default false,
  show_on_profile  boolean not null default true,
  last_synced_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists social_accounts_user_idx on public.social_accounts (user_id);

-- ---------------------------------------------------------------------------
-- profile_visibility — общий уровень видимости + уровни отдельных разделов
-- ---------------------------------------------------------------------------
create table if not exists public.profile_visibility (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  profile_level  public.visibility_level not null default 'public',
  field_levels   jsonb not null default '{"salary":"private","contacts":"registered"}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- user_preferences — настройки аккаунта
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  theme                public.theme_preference not null default 'system',
  locale               text not null default 'ru' check (locale in ('ru', 'ky', 'en')),
  email_notifications  boolean not null default true,
  marketing_emails     boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
