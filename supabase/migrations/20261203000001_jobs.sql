-- =============================================================================
-- ЭТАП 4. Вакансии: публикация, поиск, отклики, избранное, статусы кандидатов
--
-- Принципы:
--  * Публиковать вакансии могут только компании с завершённой анкетой.
--  * Черновики видит только владелец. Опубликованные и закрытые — все.
--  * Отклики создаются и меняются только через RPC: сервер сам проверяет,
--    кто откликается, на что и какой статус можно поставить.
--  * Отклик видят только кандидат и компания-владелец вакансии.
--  * В отклике сохраняется «снимок» данных кандидата (имя, username, заголовок),
--    чтобы компания видела, кто откликнулся, даже если профиль скрыт.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Перечисления
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.job_status as enum ('draft', 'published', 'closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.employment_type as enum ('full_time', 'part_time', 'contract', 'internship', 'freelance');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.experience_level as enum ('no_experience', 'junior', 'middle', 'senior', 'lead');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.application_status as enum (
    'new', 'viewed', 'interview', 'offer', 'hired', 'rejected', 'withdrawn'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- jobs — вакансии
-- ---------------------------------------------------------------------------
create table if not exists public.jobs (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references auth.users (id) on delete cascade,
  title               text not null check (char_length(title) between 3 and 120),
  description         text not null check (char_length(description) between 30 and 10000),
  responsibilities    text check (char_length(responsibilities) <= 5000),
  requirements        text check (char_length(requirements) <= 5000),
  conditions          text check (char_length(conditions) <= 5000),
  specialization      text check (
    specialization in (
      'frontend','backend','fullstack','uiux','mobile','devops','qa',
      'data_science','ml','ai','cybersecurity','database','other'
    )
  ),
  employment_type     public.employment_type not null default 'full_time',
  experience_level    public.experience_level not null default 'junior',
  work_format         text not null default 'office' check (work_format in ('remote', 'office', 'hybrid')),
  country             text check (char_length(country) <= 80),
  city                text check (char_length(city) <= 80),
  salary_min          integer check (salary_min between 0 and 100000000),
  salary_max          integer check (salary_max between 0 and 100000000),
  salary_currency     text not null default 'KGS' check (salary_currency in ('USD','EUR','KGS','KZT','RUB','UZS')),
  skills              text[] not null default '{}' check (cardinality(skills) <= 30),
  status              public.job_status not null default 'draft',
  published_at        timestamptz,
  closed_at           timestamptz,
  applications_count  integer not null default 0 check (applications_count >= 0),
  search              tsvector,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint jobs_salary_range check (salary_min is null or salary_max is null or salary_max >= salary_min)
);

create index if not exists jobs_company_idx on public.jobs (company_id);
create index if not exists jobs_published_idx on public.jobs (published_at desc) where status = 'published';
create index if not exists jobs_search_idx on public.jobs using gin (search);
create index if not exists jobs_skills_idx on public.jobs using gin (skills);

-- ---------------------------------------------------------------------------
-- job_applications — отклики
-- ---------------------------------------------------------------------------
create table if not exists public.job_applications (
  id                    uuid primary key default gen_random_uuid(),
  job_id                uuid not null references public.jobs (id) on delete cascade,
  applicant_id          uuid not null references auth.users (id) on delete cascade,
  cover_letter          text check (char_length(cover_letter) <= 5000),
  contact               text check (char_length(contact) <= 200),
  applicant_name        text not null check (char_length(applicant_name) between 1 and 120),
  applicant_username    text check (char_length(applicant_username) <= 30),
  applicant_avatar_url  text check (public.is_valid_url(applicant_avatar_url)),
  applicant_headline    text check (char_length(applicant_headline) <= 120),
  status                public.application_status not null default 'new',
  employer_message      text check (char_length(employer_message) <= 2000),
  interview_at          timestamptz,
  interview_details     text check (char_length(interview_details) <= 1000),
  status_changed_at     timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (job_id, applicant_id)
);

create index if not exists job_applications_applicant_idx on public.job_applications (applicant_id, created_at desc);

-- ---------------------------------------------------------------------------
-- job_favorites — избранные вакансии
-- ---------------------------------------------------------------------------
create table if not exists public.job_favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  job_id      uuid not null references public.jobs (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, job_id)
);

create index if not exists job_favorites_job_idx on public.job_favorites (job_id);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
drop trigger if exists trg_jobs_updated_at on public.jobs;
create trigger trg_jobs_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_job_applications_updated_at on public.job_applications;
create trigger trg_job_applications_updated_at before update on public.job_applications
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Вспомогательные проверки для политик
-- ---------------------------------------------------------------------------

-- Компания с завершённой анкетой
create or replace function public.is_company(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.account_type = 'company' and p.onboarding_completed
  );
$$;

-- Вакансия принадлежит текущему пользователю (security definer — без рекурсии RLS)
create or replace function public.owns_job(p_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.jobs j where j.id = p_job_id and j.company_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Триггер вакансий: служебные поля, нормализация навыков, поисковый индекс
-- ---------------------------------------------------------------------------
create or replace function public.jobs_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_skill  text;
  v_skills text[] := '{}';
  v_system boolean := coalesce(current_setting('app.jobs_system_change', true), '') = 'on';
begin
  if tg_op = 'INSERT' then
    new.applications_count := 0;
    if (select count(*) from public.jobs j
         where j.company_id = new.company_id and j.created_at > now() - interval '1 day') >= 30 then
      raise exception 'Слишком много вакансий за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
  else
    if new.company_id is distinct from old.company_id then
      raise exception 'Нельзя передать вакансию другой компании' using errcode = '42501';
    end if;
    if not v_system then
      new.applications_count := old.applications_count;
    end if;
    if old.status <> 'draft' and new.status = 'draft' then
      raise exception 'Опубликованную вакансию нельзя вернуть в черновики — её можно закрыть' using errcode = '22023';
    end if;
  end if;

  -- Навыки: без лишних пробелов, без повторов (без учёта регистра), 1–50 символов
  foreach v_skill in array coalesce(new.skills, '{}') loop
    v_skill := btrim(regexp_replace(v_skill, '\s+', ' ', 'g'));
    if char_length(v_skill) not between 1 and 50 then
      raise exception 'Название навыка должно быть от 1 до 50 символов' using errcode = '22023';
    end if;
    if not exists (select 1 from unnest(v_skills) s where lower(s) = lower(v_skill)) then
      v_skills := v_skills || v_skill;
    end if;
  end loop;
  new.skills := v_skills;

  new.title := btrim(new.title);
  new.city := nullif(btrim(new.city), '');
  new.country := nullif(btrim(new.country), '');

  -- Даты публикации и закрытия выставляет только сервер
  if tg_op = 'INSERT' then
    new.published_at := null;
    new.closed_at := null;
  else
    new.published_at := old.published_at;
    new.closed_at := old.closed_at;
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
    new.closed_at := null;
  elsif new.status = 'closed' and (tg_op = 'INSERT' or old.status <> 'closed') then
    new.closed_at := now();
  end if;

  new.search :=
    setweight(to_tsvector('russian', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('russian', coalesce(array_to_string(new.skills, ' '), '')), 'B') ||
    setweight(to_tsvector('russian',
      coalesce(new.description, '') || ' ' || coalesce(new.responsibilities, '') || ' ' || coalesce(new.requirements, '')
    ), 'C');

  return new;
end;
$$;

drop trigger if exists trg_jobs_before_write on public.jobs;
create trigger trg_jobs_before_write
  before insert or update on public.jobs
  for each row execute function public.jobs_before_write();

-- Счётчик откликов у вакансии
create or replace function public.job_applications_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.jobs_system_change', 'on', true);
  if tg_op = 'INSERT' then
    update public.jobs set applications_count = applications_count + 1 where id = new.job_id;
  elsif tg_op = 'DELETE' then
    update public.jobs set applications_count = greatest(applications_count - 1, 0) where id = old.job_id;
  end if;
  perform set_config('app.jobs_system_change', 'off', true);
  return null;
end;
$$;

drop trigger if exists trg_job_applications_count on public.job_applications;
create trigger trg_job_applications_count
  after insert or delete on public.job_applications
  for each row execute function public.job_applications_count();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.jobs             enable row level security;
alter table public.job_applications enable row level security;
alter table public.job_favorites    enable row level security;

-- jobs: черновики — только владельцу; опубликованные и закрытые — всем
drop policy if exists jobs_select on public.jobs;
create policy jobs_select on public.jobs
  for select to anon, authenticated
  using (status <> 'draft' or company_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists jobs_insert_own on public.jobs;
create policy jobs_insert_own on public.jobs
  for insert to authenticated
  with check (company_id = (select auth.uid()) and (select public.is_company(auth.uid())));

drop policy if exists jobs_update_own on public.jobs;
create policy jobs_update_own on public.jobs
  for update to authenticated
  using (company_id = (select auth.uid()))
  with check (company_id = (select auth.uid()));

-- Удалить можно только вакансию без откликов, иначе — закрыть
drop policy if exists jobs_delete_own on public.jobs;
create policy jobs_delete_own on public.jobs
  for delete to authenticated
  using (company_id = (select auth.uid()) and applications_count = 0);

-- job_applications: читают кандидат и компания-владелец вакансии. Запись — только через RPC.
drop policy if exists job_applications_select on public.job_applications;
create policy job_applications_select on public.job_applications
  for select to authenticated
  using (
    applicant_id = (select auth.uid())
    or (select public.owns_job(job_id))
    or (select public.is_admin())
  );

-- job_favorites: только свои
drop policy if exists job_favorites_select_own on public.job_favorites;
create policy job_favorites_select_own on public.job_favorites
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists job_favorites_insert_own on public.job_favorites;
create policy job_favorites_insert_own on public.job_favorites
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists job_favorites_delete_own on public.job_favorites;
create policy job_favorites_delete_own on public.job_favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete, truncate on public.jobs, public.job_applications, public.job_favorites from anon;
revoke insert, update, delete, truncate on public.job_applications from authenticated;
revoke update, truncate on public.job_favorites from authenticated;
revoke truncate on public.jobs from authenticated;

-- ---------------------------------------------------------------------------
-- JSON-представления (внутренние, вызываются только из RPC ниже)
-- ---------------------------------------------------------------------------

-- Карточка компании: только то, что компания и так показывает, публикуя вакансию
create or replace function public.company_card(p_company_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', coalesce(nullif(c.name, ''), p.display_name, 'Компания'),
    'username', p.username,
    'avatar_url', p.avatar_url,
    'is_verified', coalesce(c.is_verified, false),
    'activity_type', c.activity_type
  )
  from public.profiles p
  left join public.company_profiles c on c.user_id = p.id
  where p.id = p_company_id;
$$;

-- Карточка вакансии для списков (+ отметки текущего пользователя)
create or replace function public.job_card(p_job public.jobs, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_job.id,
    'title', p_job.title,
    'specialization', p_job.specialization,
    'employment_type', p_job.employment_type,
    'experience_level', p_job.experience_level,
    'work_format', p_job.work_format,
    'country', p_job.country,
    'city', p_job.city,
    'salary_min', p_job.salary_min,
    'salary_max', p_job.salary_max,
    'salary_currency', p_job.salary_currency,
    'skills', to_jsonb(p_job.skills),
    'status', p_job.status,
    'published_at', p_job.published_at,
    'closed_at', p_job.closed_at,
    'company', public.company_card(p_job.company_id),
    'is_favorite', p_viewer is not null and exists (
      select 1 from public.job_favorites f where f.job_id = p_job.id and f.user_id = p_viewer
    ),
    'my_application_status', (
      select a.status from public.job_applications a where a.job_id = p_job.id and a.applicant_id = p_viewer
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC: поиск вакансий
-- ---------------------------------------------------------------------------
create or replace function public.search_jobs(
  p_query            text default null,
  p_specializations  text[] default null,
  p_employment       public.employment_type[] default null,
  p_experience       public.experience_level[] default null,
  p_formats          text[] default null,
  p_city             text default null,
  p_salary_from      integer default null,
  p_currency         text default null,
  p_skills           text[] default null,
  p_company_username text default null,
  p_favorites_only   boolean default false,
  p_sort             text default 'new',
  p_limit            integer default 20,
  p_offset           integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_q       text := nullif(btrim(left(coalesce(p_query, ''), 100)), '');
  v_city    text := nullif(btrim(coalesce(p_city, '')), '');
  v_like    text;
  v_tsq     tsquery;
  v_company uuid;
  v_limit   integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset  integer := greatest(coalesce(p_offset, 0), 0);
  v_items   jsonb;
  v_total   bigint;
begin
  if coalesce(p_favorites_only, false) and v_uid is null then
    return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
  end if;

  if p_company_username is not null then
    select p.id into v_company from public.profiles p where p.username = lower(p_company_username);
    if v_company is null then
      return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
    end if;
  end if;

  if v_q is not null then
    v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    v_tsq := websearch_to_tsquery('russian', v_q);
  end if;

  select coalesce(jsonb_agg(t.card order by t.rn), '[]'::jsonb), coalesce(max(t.total), 0)
    into v_items, v_total
  from (
    select
      public.job_card(j, v_uid) as card,
      row_number() over (
        order by
          case when p_sort = 'salary' then coalesce(j.salary_max, j.salary_min) end desc nulls last,
          j.published_at desc nulls last,
          j.created_at desc
      ) as rn,
      count(*) over () as total
    from public.jobs j
    where (j.status = 'published' or (coalesce(p_favorites_only, false) and j.status = 'closed'))
      and (not coalesce(p_favorites_only, false) or exists (
        select 1 from public.job_favorites f where f.job_id = j.id and f.user_id = v_uid
      ))
      and (v_company is null or j.company_id = v_company)
      and (v_q is null or j.search @@ v_tsq or j.title ilike v_like)
      and (coalesce(cardinality(p_specializations), 0) = 0 or j.specialization = any (p_specializations))
      and (coalesce(cardinality(p_employment), 0) = 0 or j.employment_type = any (p_employment))
      and (coalesce(cardinality(p_experience), 0) = 0 or j.experience_level = any (p_experience))
      and (coalesce(cardinality(p_formats), 0) = 0 or j.work_format = any (p_formats))
      and (v_city is null or lower(j.city) = lower(v_city))
      and (p_salary_from is null or (
        j.salary_currency = coalesce(p_currency, j.salary_currency)
        and coalesce(j.salary_max, j.salary_min) >= p_salary_from
      ))
      and (coalesce(cardinality(p_skills), 0) = 0 or exists (
        select 1 from unnest(j.skills) s join unnest(p_skills) q on lower(s) = lower(btrim(q))
      ))
    order by
      case when p_sort = 'salary' then coalesce(j.salary_max, j.salary_min) end desc nulls last,
      j.published_at desc nulls last,
      j.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: вакансия целиком + данные для текущего пользователя
-- ---------------------------------------------------------------------------
create or replace function public.get_job(p_job_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  j           public.jobs%rowtype;
  v_viewer    public.profiles%rowtype;
  v_app       public.job_applications%rowtype;
  v_is_owner  boolean;
  v_about     text;
  v_website   text;
  v_size      public.company_size;
  vis         public.profile_visibility%rowtype;
begin
  select * into j from public.jobs where id = p_job_id;
  if not found then
    return null;
  end if;

  v_is_owner := v_uid is not null and v_uid = j.company_id;
  if j.status = 'draft' and not v_is_owner and not public.is_admin() then
    return null;
  end if;

  -- Описание компании — с учётом её настроек приватности
  select * into vis from public.profile_visibility where user_id = j.company_id;
  if found
     and public.viewer_can_see(j.company_id, vis.profile_level)
     and public.viewer_can_see(j.company_id, coalesce(vis.field_levels->>'about', 'public')::public.visibility_level) then
    select c.short_description, c.website, c.company_size into v_about, v_website, v_size
      from public.company_profiles c where c.user_id = j.company_id;
  end if;

  if v_uid is not null then
    select * into v_viewer from public.profiles where id = v_uid;
    select * into v_app from public.job_applications a where a.job_id = j.id and a.applicant_id = v_uid;
  end if;

  return public.job_card(j, v_uid) || jsonb_build_object(
    'description', j.description,
    'responsibilities', j.responsibilities,
    'requirements', j.requirements,
    'conditions', j.conditions,
    'applications_count', case when v_is_owner then j.applications_count end,
    'company_about', jsonb_build_object(
      'short_description', v_about,
      'website', v_website,
      'company_size', v_size
    ),
    'is_owner', v_is_owner,
    'can_apply', coalesce(
      v_uid is not null
      and not v_is_owner
      and j.status = 'published'
      and v_viewer.account_type = 'developer'
      and v_viewer.onboarding_completed
      and (v_app.id is null or v_app.status = 'withdrawn'),
      false
    ),
    'my_application', case when v_app.id is null then null else jsonb_build_object(
      'id', v_app.id,
      'status', v_app.status,
      'created_at', v_app.created_at,
      'status_changed_at', v_app.status_changed_at,
      'employer_message', v_app.employer_message,
      'interview_at', v_app.interview_at,
      'interview_details', v_app.interview_details
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: откликнуться на вакансию (или повторно — после отзыва)
-- ---------------------------------------------------------------------------
create or replace function public.apply_to_job(p_job_id uuid, p_cover_letter text default null, p_contact text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_profile   public.profiles%rowtype;
  v_job       public.jobs%rowtype;
  v_existing  public.job_applications%rowtype;
  v_headline  text;
  v_name      text;
  v_letter    text := nullif(btrim(coalesce(p_cover_letter, '')), '');
  v_contact   text := nullif(btrim(coalesce(p_contact, '')), '');
  v_id        uuid;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.account_type is distinct from 'developer' or not coalesce(v_profile.onboarding_completed, false) then
    raise exception 'Откликаться могут специалисты с заполненной анкетой' using errcode = '42501';
  end if;

  select * into v_job from public.jobs where id = p_job_id;
  if not found or v_job.status <> 'published' then
    raise exception 'Вакансия не найдена или уже закрыта' using errcode = 'P0002';
  end if;

  if char_length(v_letter) > 5000 then
    raise exception 'Сопроводительное письмо — не более 5000 символов' using errcode = '22023';
  end if;
  if char_length(v_contact) > 200 then
    raise exception 'Контакт — не более 200 символов' using errcode = '22023';
  end if;

  if (select count(*) from public.job_applications a
       where a.applicant_id = v_uid and a.created_at > now() - interval '1 day') >= 50 then
    raise exception 'Слишком много откликов за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  select d.headline into v_headline from public.developer_profiles d where d.user_id = v_uid;
  v_name := left(coalesce(
    nullif(btrim(v_profile.display_name), ''),
    nullif(btrim(concat_ws(' ', v_profile.first_name, v_profile.last_name)), ''),
    'Специалист'
  ), 120);

  select * into v_existing from public.job_applications a
   where a.job_id = p_job_id and a.applicant_id = v_uid
   for update;

  if found then
    if v_existing.status <> 'withdrawn' then
      raise exception 'Вы уже откликнулись на эту вакансию' using errcode = '23505';
    end if;
    update public.job_applications set
      cover_letter = v_letter,
      contact = v_contact,
      applicant_name = v_name,
      applicant_username = v_profile.username,
      applicant_avatar_url = v_profile.avatar_url,
      applicant_headline = left(v_headline, 120),
      status = 'new',
      employer_message = null,
      interview_at = null,
      interview_details = null,
      status_changed_at = now()
    where id = v_existing.id
    returning id into v_id;
  else
    insert into public.job_applications (
      job_id, applicant_id, cover_letter, contact,
      applicant_name, applicant_username, applicant_avatar_url, applicant_headline
    ) values (
      p_job_id, v_uid, v_letter, v_contact,
      v_name, v_profile.username, v_profile.avatar_url, left(v_headline, 120)
    )
    returning id into v_id;
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: кандидат отзывает отклик
-- ---------------------------------------------------------------------------
create or replace function public.withdraw_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.job_applications%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  select * into v_app from public.job_applications where id = p_application_id for update;
  if not found or v_app.applicant_id <> auth.uid() then
    raise exception 'Отклик не найден' using errcode = 'P0002';
  end if;
  if v_app.status in ('withdrawn', 'hired') then
    raise exception 'Этот отклик нельзя отозвать' using errcode = '22023';
  end if;
  update public.job_applications
     set status = 'withdrawn', status_changed_at = now()
   where id = p_application_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: компания меняет статус кандидата / приглашает на собеседование
-- ---------------------------------------------------------------------------
create or replace function public.set_application_status(
  p_application_id    uuid,
  p_status            public.application_status,
  p_message           text default null,
  p_interview_at      timestamptz default null,
  p_interview_details text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app     public.job_applications%rowtype;
  v_owner   uuid;
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_details text := nullif(btrim(coalesce(p_interview_details, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;

  select * into v_app from public.job_applications where id = p_application_id for update;
  if not found then
    raise exception 'Отклик не найден' using errcode = 'P0002';
  end if;
  select j.company_id into v_owner from public.jobs j where j.id = v_app.job_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'Недостаточно прав для этого действия' using errcode = '42501';
  end if;

  if p_status in ('new', 'withdrawn') then
    raise exception 'Этот статус ставит только система или кандидат' using errcode = '22023';
  end if;
  if v_app.status = 'withdrawn' then
    raise exception 'Кандидат отозвал отклик' using errcode = '22023';
  end if;
  if p_status = 'interview' and p_interview_at is null then
    raise exception 'Укажите дату и время собеседования' using errcode = '22023';
  end if;
  if char_length(v_message) > 2000 then
    raise exception 'Сообщение кандидату — не более 2000 символов' using errcode = '22023';
  end if;
  if char_length(v_details) > 1000 then
    raise exception 'Детали собеседования — не более 1000 символов' using errcode = '22023';
  end if;

  update public.job_applications set
    status = p_status,
    status_changed_at = case when p_status <> v_app.status then now() else v_app.status_changed_at end,
    employer_message = coalesce(v_message, case when p_status = v_app.status or p_status = 'viewed' then v_app.employer_message end),
    interview_at = case when p_status = 'interview' then p_interview_at else v_app.interview_at end,
    interview_details = case when p_status = 'interview' then v_details else v_app.interview_details end
  where id = p_application_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: мои отклики (для кандидата) — с карточкой вакансии и компании
-- ---------------------------------------------------------------------------
create or replace function public.get_my_applications()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', a.id,
      'status', a.status,
      'cover_letter', a.cover_letter,
      'contact', a.contact,
      'employer_message', a.employer_message,
      'interview_at', a.interview_at,
      'interview_details', a.interview_details,
      'status_changed_at', a.status_changed_at,
      'created_at', a.created_at,
      'job', public.job_card(j, auth.uid())
    ) order by a.created_at desc
  ), '[]'::jsonb)
  from public.job_applications a
  join public.jobs j on j.id = a.job_id
  where a.applicant_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Права на выполнение функций
-- ---------------------------------------------------------------------------
revoke execute on function public.is_company(uuid) from public, anon, authenticated;
revoke execute on function public.owns_job(uuid) from public, anon, authenticated;
revoke execute on function public.company_card(uuid) from public, anon, authenticated;
revoke execute on function public.job_card(public.jobs, uuid) from public, anon, authenticated;
revoke execute on function public.jobs_before_write() from public, anon, authenticated;
revoke execute on function public.job_applications_count() from public, anon, authenticated;
revoke execute on function public.search_jobs(text, text[], public.employment_type[], public.experience_level[], text[], text, integer, text, text[], text, boolean, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.get_job(uuid) from public, anon, authenticated;
revoke execute on function public.apply_to_job(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.withdraw_application(uuid) from public, anon, authenticated;
revoke execute on function public.set_application_status(uuid, public.application_status, text, timestamptz, text) from public, anon, authenticated;
revoke execute on function public.get_my_applications() from public, anon, authenticated;

-- Используются в политиках RLS — нужны роли, от имени которой идёт запрос
grant execute on function public.is_company(uuid) to authenticated;
grant execute on function public.owns_job(uuid) to authenticated;

grant execute on function public.search_jobs(text, text[], public.employment_type[], public.experience_level[], text[], text, integer, text, text[], text, boolean, text, integer, integer) to anon, authenticated;
grant execute on function public.get_job(uuid) to anon, authenticated;
grant execute on function public.apply_to_job(uuid, text, text) to authenticated;
grant execute on function public.withdraw_application(uuid) to authenticated;
grant execute on function public.set_application_status(uuid, public.application_status, text, timestamptz, text) to authenticated;
grant execute on function public.get_my_applications() to authenticated;
