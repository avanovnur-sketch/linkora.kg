-- Срок жизни вакансии (30 дней), продление и поднятие в списке.
-- Добавляет 3 колонки в jobs, обновляет триггер jobs_before_write и сортировку search_jobs,
-- новые функции extend_job / bump_job / expire_jobs и почасовую задачу pg_cron.
-- Данные не удаляются: истёкшие вакансии закрываются (статус closed), их можно снова опубликовать.

-- Новые типы уведомлений для компании: срок скоро истечёт / вакансия закрыта по сроку
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow', 'group_request',
  'group_accepted', 'course_request', 'course_access', 'course_completed', 'assignment_submitted',
  'assignment_reviewed',
  'job_alert', 'job_expiring', 'job_expired'
]));

alter table public.jobs
  add column expires_at       timestamptz,
  add column bumped_at        timestamptz,
  add column expiry_warned_at timestamptz;

-- Уже опубликованным вакансиям даём полные 30 дней с момента миграции
select set_config('app.jobs_system_change', 'on', true);
update public.jobs set expires_at = now() + interval '30 days' where status = 'published';
select set_config('app.jobs_system_change', 'off', true);

create index jobs_expires_idx on public.jobs (expires_at) where status = 'published';

-- Триггер: тот же, что был, плюс срок жизни. Служебные поля меняет только система.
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

  if tg_op = 'INSERT' then
    new.published_at := null;
    new.closed_at := null;
    new.expires_at := null;
    new.bumped_at := null;
    new.expiry_warned_at := null;
  else
    new.published_at := old.published_at;
    new.closed_at := old.closed_at;
    if not v_system then
      new.expires_at := old.expires_at;
      new.bumped_at := old.bumped_at;
      new.expiry_warned_at := old.expiry_warned_at;
    end if;
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
    new.closed_at := null;
    new.expires_at := now() + interval '30 days';
    new.bumped_at := null;
    new.expiry_warned_at := null;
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

-- Продлить опубликованную вакансию на 30 дней от текущего момента (бесплатно, владельцу)
create or replace function public.extend_job(p_job_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_job public.jobs;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null or v_job.company_id is distinct from v_uid then
    raise exception 'Вакансия не найдена' using errcode = '42501';
  end if;
  if v_job.status <> 'published' then
    raise exception 'Продлить можно только опубликованную вакансию. Закрытую — опубликуйте снова.' using errcode = '22023';
  end if;
  if v_job.expires_at > now() + interval '25 days' then
    raise exception 'Вакансия и так активна ещё больше 25 дней' using errcode = '22023';
  end if;

  perform set_config('app.jobs_system_change', 'on', true);
  update public.jobs
     set expires_at = now() + interval '30 days', expiry_warned_at = null
   where id = p_job_id;
  perform set_config('app.jobs_system_change', 'off', true);

  return now() + interval '30 days';
end;
$$;

-- Поднять вакансию наверх списка: не чаще раза в сутки
create or replace function public.bump_job(p_job_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_job  public.jobs;
  v_last timestamptz;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null or v_job.company_id is distinct from v_uid then
    raise exception 'Вакансия не найдена' using errcode = '42501';
  end if;
  if v_job.status <> 'published' or v_job.expires_at <= now() then
    raise exception 'Поднять можно только активную опубликованную вакансию' using errcode = '22023';
  end if;
  v_last := greatest(v_job.published_at, v_job.bumped_at);
  if v_last > now() - interval '1 day' then
    raise exception 'Поднимать можно раз в сутки. Следующий раз — после %',
      to_char(v_last + interval '1 day', 'DD.MM HH24:MI') using errcode = 'P0001';
  end if;

  perform set_config('app.jobs_system_change', 'on', true);
  update public.jobs set bumped_at = now() where id = p_job_id;
  perform set_config('app.jobs_system_change', 'off', true);

  return now();
end;
$$;

-- Плановая задача: предупредить за 3 дня и закрыть истёкшие
create or replace function public.expire_jobs()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r       record;
  v_count integer := 0;
begin
  perform set_config('app.jobs_system_change', 'on', true);

  for r in
    select j.id, j.company_id, j.title, j.expires_at from public.jobs j
    where j.status = 'published' and j.expiry_warned_at is null
      and j.expires_at <= now() + interval '3 days' and j.expires_at > now()
  loop
    perform public.notify(r.company_id, null, 'job_expiring', r.id,
      jsonb_build_object('title', r.title, 'expires_at', r.expires_at), false);
    update public.jobs set expiry_warned_at = now() where id = r.id;
  end loop;

  for r in
    select j.id, j.company_id, j.title from public.jobs j
    where j.status = 'published' and j.expires_at <= now()
  loop
    update public.jobs set status = 'closed' where id = r.id;
    perform public.notify(r.company_id, null, 'job_expired', r.id, jsonb_build_object('title', r.title), false);
    v_count := v_count + 1;
  end loop;

  perform set_config('app.jobs_system_change', 'off', true);
  return v_count;
end;
$$;

revoke all on function public.extend_job(uuid) from public, anon, authenticated;
revoke all on function public.bump_job(uuid) from public, anon, authenticated;
revoke all on function public.expire_jobs() from public, anon, authenticated;
grant execute on function public.extend_job(uuid) to authenticated;
grant execute on function public.bump_job(uuid) to authenticated;

-- Каталог: истёкшие не показываем сразу (до закрытия задачей), поднятые — выше
create or replace function public.search_jobs(
  p_query text default null, p_specializations text[] default null,
  p_employment public.employment_type[] default null, p_experience public.experience_level[] default null,
  p_formats text[] default null, p_city text default null, p_salary_from integer default null,
  p_currency text default null, p_skills text[] default null, p_company_username text default null,
  p_favorites_only boolean default false, p_sort text default 'new', p_limit integer default 20, p_offset integer default 0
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
          greatest(j.published_at, j.bumped_at) desc nulls last,
          j.created_at desc
      ) as rn,
      count(*) over () as total
    from public.jobs j
    where ((j.status = 'published' and (j.expires_at is null or j.expires_at > now()))
           or (coalesce(p_favorites_only, false) and j.status in ('published', 'closed')))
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
      greatest(j.published_at, j.bumped_at) desc nulls last,
      j.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- Плановая задача раз в час (pg_cron)
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('linkora-expire-jobs', '7 * * * *', $cron$select public.expire_jobs()$cron$);
