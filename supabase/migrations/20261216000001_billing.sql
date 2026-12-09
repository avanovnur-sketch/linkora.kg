-- Монетизация, этап 3: платное закрепление вакансий с ручным подтверждением оплаты.
--  1) вакансиям — поле featured_until («закреплена до»); менять его может только подтверждённая оплата;
--  2) каталог: закреплённые вакансии первыми, в карточке признак is_featured;
--  3) услуги с ценами и текст с реквизитами — задаёт администратор; пока не заданы, заказать нельзя;
--  4) заявки на оплату: компания создаёт → платит сама и сообщает, как оплатила → администратор подтверждает или отклоняет;
--  5) уведомления: новая заявка (администраторам), оплата подтверждена, заявка отклонена; обзор панели — счётчик заявок.
-- Настоящей платёжной системы нет. Существующие данные не удаляются.

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow', 'group_request',
  'group_accepted', 'course_request', 'course_access', 'course_completed', 'assignment_submitted',
  'assignment_reviewed', 'job_alert', 'job_expiring', 'job_expired',
  'skill_endorsed', 'recommendation_new', 'recommendation_published',
  'company_review_new', 'company_review_reply',
  'verification_request', 'verification_approved', 'verification_rejected',
  'billing_order_new', 'billing_order_paid', 'billing_order_rejected'
]));

-- ---------------------------------------------------------------------------
-- Вакансии: «закреплена до»
-- ---------------------------------------------------------------------------

alter table public.jobs add column featured_until timestamptz;
create index jobs_featured_idx on public.jobs (featured_until) where featured_until is not null;

-- Тот же триггер, что раньше, плюс защита featured_until: менять может только системная функция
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
    new.featured_until := null;
  else
    new.published_at := old.published_at;
    new.closed_at := old.closed_at;
    if not v_system then
      new.expires_at := old.expires_at;
      new.bumped_at := old.bumped_at;
      new.expiry_warned_at := old.expiry_warned_at;
      new.featured_until := old.featured_until;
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

-- Карточка вакансии: добавлен is_featured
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
    'is_featured', coalesce(p_job.status = 'published' and p_job.featured_until > now(), false),
    'company', public.company_card(p_job.company_id),
    'is_favorite', p_viewer is not null and exists (
      select 1 from public.job_favorites f where f.job_id = p_job.id and f.user_id = p_viewer
    ),
    'my_application_status', (
      select a.status from public.job_applications a where a.job_id = p_job.id and a.applicant_id = p_viewer
    )
  );
$$;

-- Поиск вакансий: при сортировке «новые» закреплённые идут первыми
create or replace function public.search_jobs(
  p_query text default null,
  p_specializations text[] default null,
  p_employment public.employment_type[] default null,
  p_experience public.experience_level[] default null,
  p_formats text[] default null,
  p_city text default null,
  p_salary_from integer default null,
  p_currency text default null,
  p_skills text[] default null,
  p_company_username text default null,
  p_favorites_only boolean default false,
  p_sort text default 'new',
  p_limit integer default 20,
  p_offset integer default 0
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
          case when coalesce(p_sort, 'new') <> 'salary' and j.featured_until > now() then 0 else 1 end,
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
      case when coalesce(p_sort, 'new') <> 'salary' and j.featured_until > now() then 0 else 1 end,
      greatest(j.published_at, j.bumped_at) desc nulls last,
      j.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- Услуги, настройки, заявки на оплату
-- ---------------------------------------------------------------------------

create table public.billing_products (
  code          text primary key check (code ~ '^[a-z0-9_]{2,40}$'),
  kind          text not null check (kind in ('job_featured')),
  title         text not null check (char_length(title) between 2 and 80),
  description   text check (char_length(description) <= 500),
  duration_days integer not null check (duration_days between 1 and 365),
  -- Цену задаёт администратор; без цены услугу нельзя включить
  price_kgs     integer check (price_kgs is null or price_kgs between 1 and 10000000),
  is_active     boolean not null default false,
  sort          integer not null default 0,
  updated_at    timestamptz not null default now(),
  check (not is_active or price_kgs is not null)
);
alter table public.billing_products enable row level security;
revoke all on public.billing_products from anon, authenticated;

-- Две услуги без цен и выключены — администратор включит их сам
insert into public.billing_products (code, kind, title, description, duration_days, sort) values
  ('job_featured_7', 'job_featured', 'Закрепление на 7 дней', 'Вакансия стоит первой в каталоге с меткой «Закреплено».', 7, 1),
  ('job_featured_30', 'job_featured', 'Закрепление на 30 дней', 'Вакансия стоит первой в каталоге с меткой «Закреплено».', 30, 2)
on conflict (code) do nothing;

create table public.billing_settings (
  id                   boolean primary key default true check (id),
  -- Реквизиты и порядок оплаты: видят компании при оформлении заявки
  payment_instructions text check (char_length(payment_instructions) <= 2000),
  updated_at           timestamptz not null default now(),
  updated_by           uuid references public.profiles (id) on delete set null
);
alter table public.billing_settings enable row level security;
revoke all on public.billing_settings from anon, authenticated;
insert into public.billing_settings (id) values (true) on conflict (id) do nothing;

create table public.billing_orders (
  id            uuid primary key default gen_random_uuid(),
  number        bigint generated always as identity unique,
  company_id    uuid not null references public.profiles (id) on delete cascade,
  product_code  text not null references public.billing_products (code),
  job_id        uuid references public.jobs (id) on delete set null,
  -- Снимок на момент заказа: цена и срок не меняются, если администратор поменяет услугу
  title         text not null,
  job_title     text,
  duration_days integer not null,
  amount_kgs    integer not null check (amount_kgs > 0),
  status        text not null default 'awaiting_payment'
                check (status in ('awaiting_payment', 'pending_review', 'paid', 'rejected', 'cancelled')),
  payer_note    text check (char_length(payer_note) <= 500),
  admin_note    text check (char_length(admin_note) <= 1000),
  created_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  decided_at    timestamptz,
  decided_by    uuid references public.profiles (id) on delete set null,
  active_from   timestamptz,
  active_until  timestamptz
);
create index billing_orders_company_idx on public.billing_orders (company_id, created_at desc);
create index billing_orders_status_idx on public.billing_orders (status, created_at);
create unique index billing_orders_one_open_per_job on public.billing_orders (job_id)
  where status in ('awaiting_payment', 'pending_review');
alter table public.billing_orders enable row level security;
revoke all on public.billing_orders from anon, authenticated;

-- Карточка заявки (для компании и администратора)
create or replace function public.billing_order_json(o public.billing_orders)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'product_code', o.product_code, 'title', o.title,
    'job_id', o.job_id, 'job_title', coalesce((select j.title from public.jobs j where j.id = o.job_id), o.job_title),
    'job_exists', o.job_id is not null,
    'duration_days', o.duration_days, 'amount_kgs', o.amount_kgs, 'status', o.status,
    'payer_note', o.payer_note, 'admin_note', o.admin_note,
    'created_at', o.created_at, 'submitted_at', o.submitted_at, 'decided_at', o.decided_at,
    'active_from', o.active_from, 'active_until', o.active_until
  );
$$;
revoke all on function public.billing_order_json(public.billing_orders) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Публичное: что можно купить
-- ---------------------------------------------------------------------------

create or replace function public.get_billing_catalog()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'payments_enabled', coalesce((select nullif(btrim(s.payment_instructions), '') is not null from public.billing_settings s), false),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
          'code', p.code, 'kind', p.kind, 'title', p.title, 'description', p.description,
          'duration_days', p.duration_days, 'price_kgs', p.price_kgs) order by p.sort, p.code)
      from public.billing_products p
      where p.is_active and p.price_kgs is not null
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------
-- Сторона компании
-- ---------------------------------------------------------------------------

create or replace function public.create_billing_order(p_product_code text, p_job_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_p   public.billing_products%rowtype;
  v_job public.jobs%rowtype;
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_type = 'company' and onboarding_completed) then
    raise exception 'Продвигать вакансии может только компания' using errcode = '42501';
  end if;
  if not exists (select 1 from public.billing_settings s where nullif(btrim(s.payment_instructions), '') is not null) then
    raise exception 'Оплата пока не настроена' using errcode = 'P0001';
  end if;
  select * into v_p from public.billing_products where code = p_product_code;
  if not found or not v_p.is_active or v_p.price_kgs is null then
    raise exception 'Услуга недоступна' using errcode = 'P0002';
  end if;
  select * into v_job from public.jobs where id = p_job_id;
  if not found or v_job.company_id <> v_uid then
    raise exception 'Вакансия не найдена' using errcode = 'P0002';
  end if;
  if v_job.status <> 'published' or (v_job.expires_at is not null and v_job.expires_at <= now()) then
    raise exception 'Продвигать можно только опубликованную активную вакансию' using errcode = '22023';
  end if;
  if exists (select 1 from public.billing_orders o where o.job_id = p_job_id and o.status in ('awaiting_payment', 'pending_review')) then
    raise exception 'По этой вакансии уже есть неоплаченная заявка' using errcode = 'P0001';
  end if;
  if (select count(*) from public.billing_orders o where o.company_id = v_uid and o.status in ('awaiting_payment', 'pending_review')) >= 5 then
    raise exception 'Не больше 5 открытых заявок. Оплатите или отмените старые.' using errcode = 'P0001';
  end if;

  insert into public.billing_orders (company_id, product_code, job_id, title, job_title, duration_days, amount_kgs)
  values (v_uid, v_p.code, v_job.id, v_p.title, v_job.title, v_p.duration_days, v_p.price_kgs)
  returning id into v_id;
  return v_id;
end;
$$;

-- Компания сообщает, что оплатила (как и куда, номер перевода)
create or replace function public.submit_billing_payment(p_order_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_note text := btrim(coalesce(p_note, ''));
  o      public.billing_orders%rowtype;
  a      record;
begin
  select * into o from public.billing_orders where id = p_order_id for update;
  if not found or o.company_id is distinct from v_uid then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if o.status <> 'awaiting_payment' then
    raise exception 'Заявка уже отправлена на проверку или закрыта' using errcode = 'P0001';
  end if;
  if char_length(v_note) < 3 or char_length(v_note) > 500 then
    raise exception 'Укажите, как вы оплатили: способ, дата, номер перевода (до 500 символов)' using errcode = '22023';
  end if;
  update public.billing_orders set status = 'pending_review', payer_note = v_note, submitted_at = now() where id = o.id;
  for a in select ur.user_id from public.user_roles ur where ur.role = 'admin' loop
    perform public.notify(a.user_id, v_uid, 'billing_order_new', o.id,
      jsonb_build_object('title', o.title, 'number', o.number, 'excerpt', o.job_title), true);
  end loop;
end;
$$;

create or replace function public.cancel_billing_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.billing_orders%rowtype;
begin
  select * into o from public.billing_orders where id = p_order_id for update;
  if not found or o.company_id is distinct from auth.uid() then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if o.status not in ('awaiting_payment', 'pending_review') then
    raise exception 'Эту заявку уже нельзя отменить' using errcode = 'P0001';
  end if;
  update public.billing_orders set status = 'cancelled', decided_at = now() where id = o.id;
end;
$$;

create or replace function public.get_my_billing_orders()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'payment_instructions', (select nullif(btrim(s.payment_instructions), '') from public.billing_settings s),
    'items', coalesce((
      select jsonb_agg(public.billing_order_json(o) order by o.created_at desc)
      from public.billing_orders o where o.company_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------
-- Администратор
-- ---------------------------------------------------------------------------

create or replace function public.admin_get_billing_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_staff(true);
  return jsonb_build_object(
    'payment_instructions', (select s.payment_instructions from public.billing_settings s),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
          'code', p.code, 'kind', p.kind, 'title', p.title, 'description', p.description,
          'duration_days', p.duration_days, 'price_kgs', p.price_kgs, 'is_active', p.is_active) order by p.sort, p.code)
      from public.billing_products p
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_update_billing_product(p_code text, p_price integer, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_staff(true);
  if p_price is not null and (p_price < 1 or p_price > 10000000) then
    raise exception 'Цена — от 1 до 10 000 000 сом' using errcode = '22023';
  end if;
  if p_active and p_price is null then
    raise exception 'Чтобы включить услугу, укажите цену' using errcode = '22023';
  end if;
  update public.billing_products set price_kgs = p_price, is_active = p_active, updated_at = now() where code = p_code;
  if not found then
    raise exception 'Услуга не найдена' using errcode = 'P0002';
  end if;
  perform public.log_admin_action('billing_product_updated', 'billing_product', null,
    jsonb_build_object('code', p_code, 'price_kgs', p_price, 'is_active', p_active));
end;
$$;

create or replace function public.admin_set_billing_instructions(p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
begin
  perform public.require_staff(true);
  if char_length(v_text) > 2000 then
    raise exception 'Не длиннее 2000 символов' using errcode = '22023';
  end if;
  update public.billing_settings set payment_instructions = v_text, updated_at = now(), updated_by = auth.uid() where id;
  perform public.log_admin_action('billing_instructions_updated', 'billing_settings', null,
    jsonb_build_object('empty', v_text is null));
end;
$$;

create or replace function public.admin_list_billing_orders(p_status text default 'pending_review', p_limit integer default 30, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_staff(true);
  if p_status is not null and p_status not in ('awaiting_payment', 'pending_review', 'paid', 'rejected', 'cancelled') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.billing_orders o where p_status is null or o.status = p_status),
    'items', coalesce((
      select jsonb_agg(x.item order by x.created_at desc)
      from (
        select o.created_at,
          public.billing_order_json(o) || jsonb_build_object(
            'company', public.user_card(o.company_id),
            'decided_by', case when o.decided_by is not null then public.user_card(o.decided_by) end
          ) as item
        from public.billing_orders o
        where p_status is null or o.status = p_status
        order by o.created_at desc
        limit v_limit offset v_offset
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Подтвердить оплату: закрепление включается сразу (или продлевается, если уже идёт)
create or replace function public.admin_confirm_billing_order(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.require_staff(true);
  o       public.billing_orders%rowtype;
  v_from  timestamptz;
  v_until timestamptz;
begin
  select * into o from public.billing_orders where id = p_id for update;
  if not found then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if o.status not in ('awaiting_payment', 'pending_review') then
    raise exception 'Заявка уже закрыта' using errcode = 'P0001';
  end if;
  if o.job_id is null then
    raise exception 'Вакансия удалена — отклоните заявку и верните оплату' using errcode = 'P0001';
  end if;

  select greatest(coalesce(j.featured_until, now()), now()) into v_from from public.jobs j where j.id = o.job_id for update;
  v_until := v_from + make_interval(days => o.duration_days);

  perform set_config('app.jobs_system_change', 'on', true);
  update public.jobs set featured_until = v_until where id = o.job_id;
  perform set_config('app.jobs_system_change', 'off', true);

  update public.billing_orders
     set status = 'paid', decided_at = now(), decided_by = v_uid, active_from = v_from, active_until = v_until
   where id = o.id;

  perform public.notify(o.company_id, null, 'billing_order_paid', o.id,
    jsonb_build_object('title', o.title, 'number', o.number, 'excerpt', o.job_title, 'job_id', o.job_id, 'expires_at', v_until), false);
  perform public.log_admin_action('billing_order_paid', 'company', o.company_id,
    jsonb_build_object('order', o.number, 'amount_kgs', o.amount_kgs, 'job_id', o.job_id, 'until', v_until));
  return v_until;
end;
$$;

create or replace function public.admin_reject_billing_order(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.require_staff(true);
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  o      public.billing_orders%rowtype;
begin
  select * into o from public.billing_orders where id = p_id for update;
  if not found then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if o.status not in ('awaiting_payment', 'pending_review') then
    raise exception 'Заявка уже закрыта' using errcode = 'P0001';
  end if;
  if v_note is null or char_length(v_note) > 1000 then
    raise exception 'Напишите причину (до 1000 символов) — компания её увидит' using errcode = '22023';
  end if;
  update public.billing_orders
     set status = 'rejected', admin_note = v_note, decided_at = now(), decided_by = v_uid
   where id = o.id;
  perform public.notify(o.company_id, null, 'billing_order_rejected', o.id,
    jsonb_build_object('title', o.title, 'number', o.number, 'excerpt', v_note), false);
  perform public.log_admin_action('billing_order_rejected', 'company', o.company_id,
    jsonb_build_object('order', o.number, 'note', v_note));
end;
$$;

-- Обзор панели: добавлены заявки на оплату и сумма подтверждённых за 30 дней
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.require_staff(false);
  v_admin boolean := public.has_role(v_uid, 'admin');
begin
  return jsonb_build_object(
    'is_admin', v_admin,
    'users_total', (select count(*) from public.profiles),
    'users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'developers', (select count(*) from public.profiles where account_type = 'developer'),
    'companies', (select count(*) from public.profiles where account_type = 'company'),
    'not_onboarded', (select count(*) from public.profiles where not onboarding_completed),
    'reports_open', (select count(*) from public.content_reports where status = 'open'),
    'verifications_pending', (select count(*) from public.company_verification_requests where status = 'pending'),
    'companies_verified', (select count(*) from public.company_profiles where is_verified),
    'jobs_open', (select count(*) from public.jobs where status::text = 'published' and (expires_at is null or expires_at > now())),
    'reviews_hidden', (select count(*) from public.company_reviews where status = 'hidden'),
    'posts_7d', (select count(*) from public.posts where deleted_at is null and created_at > now() - interval '7 days'),
    -- Деньги видит только администратор
    'billing_pending', case when v_admin then (select count(*) from public.billing_orders where status = 'pending_review') end,
    'billing_paid_30d', case when v_admin then (select coalesce(sum(amount_kgs), 0) from public.billing_orders
                                                 where status = 'paid' and decided_at > now() - interval '30 days') end,
    'jobs_featured', (select count(*) from public.jobs where status::text = 'published' and featured_until > now())
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Права
-- ---------------------------------------------------------------------------

revoke all on function public.get_billing_catalog() from public;
revoke all on function public.create_billing_order(text, uuid) from public, anon, authenticated;
revoke all on function public.submit_billing_payment(uuid, text) from public, anon, authenticated;
revoke all on function public.cancel_billing_order(uuid) from public, anon, authenticated;
revoke all on function public.get_my_billing_orders() from public, anon, authenticated;
revoke all on function public.admin_get_billing_settings() from public, anon, authenticated;
revoke all on function public.admin_update_billing_product(text, integer, boolean) from public, anon, authenticated;
revoke all on function public.admin_set_billing_instructions(text) from public, anon, authenticated;
revoke all on function public.admin_list_billing_orders(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_confirm_billing_order(uuid) from public, anon, authenticated;
revoke all on function public.admin_reject_billing_order(uuid, text) from public, anon, authenticated;

grant execute on function public.get_billing_catalog() to anon, authenticated;
grant execute on function public.create_billing_order(text, uuid) to authenticated;
grant execute on function public.submit_billing_payment(uuid, text) to authenticated;
grant execute on function public.cancel_billing_order(uuid) to authenticated;
grant execute on function public.get_my_billing_orders() to authenticated;
grant execute on function public.admin_get_billing_settings() to authenticated;
grant execute on function public.admin_update_billing_product(text, integer, boolean) to authenticated;
grant execute on function public.admin_set_billing_instructions(text) to authenticated;
grant execute on function public.admin_list_billing_orders(text, integer, integer) to authenticated;
grant execute on function public.admin_confirm_billing_order(uuid) to authenticated;
grant execute on function public.admin_reject_billing_order(uuid, text) to authenticated;
