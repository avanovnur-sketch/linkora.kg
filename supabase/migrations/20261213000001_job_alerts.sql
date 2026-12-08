-- Подписки на вакансии (сохранённый поиск + уведомление о новых вакансиях).
-- Новая таблица job_alerts и триггер на публикацию вакансии. Существующие таблицы и данные не меняются.
--
-- Как работает:
--  * пользователь сохраняет фильтры каталога вакансий как подписку (до 10 штук);
--  * когда компания публикует вакансию, подходящим подписчикам приходит уведомление
--    в колокольчик (тип job_alert) — одно на вакансию, даже если подошло несколько подписок;
--  * компания не получает уведомлений о своих вакансиях; блокировки учитываются (через notify).

-- Новый тип уведомления job_alert (список разрешённых типов расширяется, старые типы остаются)
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow', 'group_request',
  'group_accepted', 'course_request', 'course_access', 'course_completed', 'assignment_submitted',
  'assignment_reviewed',
  'job_alert'
]));

create table public.job_alerts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  title            text not null,
  filters          jsonb not null default '{}'::jsonb,
  is_active        boolean not null default true,
  last_notified_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint job_alerts_title_len check (char_length(btrim(title)) between 1 and 80),
  constraint job_alerts_filters_object check (jsonb_typeof(filters) = 'object')
);

create index job_alerts_user_idx on public.job_alerts (user_id);
create index job_alerts_active_idx on public.job_alerts (is_active) where is_active;

alter table public.job_alerts enable row level security;

create policy job_alerts_select_own on public.job_alerts
  for select to authenticated using (user_id = (select auth.uid()));
create policy job_alerts_insert_own on public.job_alerts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy job_alerts_update_own on public.job_alerts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy job_alerts_delete_own on public.job_alerts
  for delete to authenticated using (user_id = (select auth.uid()));

-- Гостям таблица не нужна вовсе; пользователям — только через политики выше
revoke all on public.job_alerts from anon;
grant select, insert, update, delete on public.job_alerts to authenticated;

-- Проверка и нормализация: лимит 10 подписок, только известные ключи фильтров, служебные поля не трогаются
create or replace function public.job_alerts_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  f        jsonb := coalesce(new.filters, '{}'::jsonb);
  v_out    jsonb := '{}'::jsonb;
  k        text;
  v_salary integer;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.job_alerts a where a.user_id = new.user_id) >= 10 then
      raise exception 'Можно сохранить не больше 10 подписок' using errcode = 'P0001';
    end if;
    new.last_notified_at := null;
    new.created_at := now();
  else
    if new.user_id is distinct from old.user_id then
      raise exception 'Нельзя передать подписку другому пользователю' using errcode = '42501';
    end if;
    -- Время последнего уведомления меняет только система
    if coalesce(current_setting('app.job_alerts_system', true), '') <> 'on' then
      new.last_notified_at := old.last_notified_at;
    end if;
    new.created_at := old.created_at;
  end if;

  new.title := btrim(regexp_replace(new.title, '\s+', ' ', 'g'));

  if jsonb_typeof(f) <> 'object' then
    raise exception 'Неверный формат фильтров' using errcode = '22023';
  end if;

  -- Текст и город — строки с ограничением длины
  if nullif(btrim(f->>'query'), '') is not null then
    v_out := v_out || jsonb_build_object('query', left(btrim(f->>'query'), 100));
  end if;
  if nullif(btrim(f->>'city'), '') is not null then
    v_out := v_out || jsonb_build_object('city', left(btrim(f->>'city'), 80));
  end if;

  -- Списки строк: не больше 20 элементов по 60 символов
  foreach k in array array['specializations', 'employment', 'experience', 'formats', 'skills'] loop
    if jsonb_typeof(f->k) = 'array' and jsonb_array_length(f->k) > 0 then
      v_out := v_out || jsonb_build_object(k, (
        select coalesce(jsonb_agg(x), '[]'::jsonb) from (
          -- повторы без учёта регистра («React» и «react») схлопываются в одно значение
          select min(left(btrim(e), 60)) as x
          from jsonb_array_elements_text(f->k) e
          where btrim(e) <> ''
          group by lower(left(btrim(e), 60))
          limit 20
        ) s
      ));
    end if;
  end loop;

  -- Зарплата от: целое 0..100 000 000, валюта — 3 буквы
  if f ? 'salary_from' and jsonb_typeof(f->'salary_from') = 'number' then
    v_salary := least(greatest((f->>'salary_from')::numeric, 0), 100000000)::integer;
    if v_salary > 0 then
      v_out := v_out || jsonb_build_object('salary_from', v_salary,
        'currency', coalesce(nullif(upper(left(btrim(f->>'currency'), 3)), ''), 'KGS'));
    end if;
  end if;

  -- Значения перечислений проверяем, чтобы подписка не ломала поиск
  if v_out ? 'employment' and exists (
    select 1 from jsonb_array_elements_text(v_out->'employment') e
    where e not in (select unnest(enum_range(null::public.employment_type))::text)
  ) then
    raise exception 'Неизвестный тип занятости в подписке' using errcode = '22023';
  end if;
  if v_out ? 'experience' and exists (
    select 1 from jsonb_array_elements_text(v_out->'experience') e
    where e not in (select unnest(enum_range(null::public.experience_level))::text)
  ) then
    raise exception 'Неизвестный уровень опыта в подписке' using errcode = '22023';
  end if;

  new.filters := v_out;
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_job_alerts_before_write
  before insert or update on public.job_alerts
  for each row execute function public.job_alerts_before_write();

-- Подходит ли вакансия под фильтры подписки (те же правила, что в search_jobs)
create or replace function public.job_matches_alert(p_job public.jobs, f jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    (nullif(f->>'query', '') is null
      or p_job.search @@ websearch_to_tsquery('russian', f->>'query')
      or p_job.title ilike '%' || replace(replace(replace(f->>'query', '\', '\\'), '%', '\%'), '_', '\_') || '%')
    and (coalesce(jsonb_array_length(f->'specializations'), 0) = 0
      or p_job.specialization in (select jsonb_array_elements_text(f->'specializations')))
    and (coalesce(jsonb_array_length(f->'employment'), 0) = 0
      or p_job.employment_type::text in (select jsonb_array_elements_text(f->'employment')))
    and (coalesce(jsonb_array_length(f->'experience'), 0) = 0
      or p_job.experience_level::text in (select jsonb_array_elements_text(f->'experience')))
    and (coalesce(jsonb_array_length(f->'formats'), 0) = 0
      or p_job.work_format in (select jsonb_array_elements_text(f->'formats')))
    and (nullif(f->>'city', '') is null or lower(p_job.city) = lower(f->>'city'))
    and (f->'salary_from' is null or (
      p_job.salary_currency = coalesce(f->>'currency', p_job.salary_currency)
      and coalesce(p_job.salary_max, p_job.salary_min) >= (f->>'salary_from')::integer
    ))
    and (coalesce(jsonb_array_length(f->'skills'), 0) = 0 or exists (
      select 1 from unnest(p_job.skills) s
      join jsonb_array_elements_text(f->'skills') q on lower(s) = lower(btrim(q))
    ));
$$;

revoke all on function public.job_matches_alert(public.jobs, jsonb) from public, anon, authenticated;

-- После публикации вакансии — уведомить подписчиков
create or replace function public.notify_job_alerts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if new.status <> 'published' or (tg_op = 'UPDATE' and old.status = 'published') then
    return null;
  end if;

  perform set_config('app.job_alerts_system', 'on', true);

  for r in
    select distinct on (a.user_id) a.id, a.user_id, a.title
    from public.job_alerts a
    where a.is_active
      and a.user_id <> new.company_id
      and public.job_matches_alert(new, a.filters)
    order by a.user_id, a.created_at
  loop
    -- dedupe: при повторной публикации той же вакансии второе уведомление не придёт
    perform public.notify(
      r.user_id, new.company_id, 'job_alert', new.id,
      jsonb_build_object('title', new.title, 'alert', r.title),
      true
    );
    update public.job_alerts set last_notified_at = now() where id = r.id;
  end loop;

  perform set_config('app.job_alerts_system', 'off', true);
  return null;
end;
$$;

revoke all on function public.notify_job_alerts() from public, anon, authenticated;
revoke all on function public.job_alerts_before_write() from public, anon, authenticated;

create trigger trg_jobs_notify_alerts
  after insert or update of status on public.jobs
  for each row execute function public.notify_job_alerts();
