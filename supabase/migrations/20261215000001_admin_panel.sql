-- Админ-панель.
--  1) журнал действий администраторов и модераторов;
--  2) заявки компаний на отметку «Подтверждённая компания»;
--  3) функции панели: обзор, жалобы (со скрытием и возвратом содержимого),
--     пользователи и роли, проверка компаний, отзывы о работодателях, журнал;
--  4) уведомления: заявка на проверку (администраторам), компания подтверждена, заявка отклонена;
--  5) права администратора аккаунту @xstkgx.
-- Модератор: обзор, жалобы, отзывы. Администратор: всё.
-- Новые таблицы закрыты для прямого доступа: всё идёт через функции с проверками.
-- Существующие данные не удаляются; «скрыть» = пометка, её можно снять.

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow', 'group_request',
  'group_accepted', 'course_request', 'course_access', 'course_completed', 'assignment_submitted',
  'assignment_reviewed', 'job_alert', 'job_expiring', 'job_expired',
  'skill_endorsed', 'recommendation_new', 'recommendation_published',
  'company_review_new', 'company_review_reply',
  'verification_request', 'verification_approved', 'verification_rejected'
]));

-- ---------------------------------------------------------------------------
-- Таблицы
-- ---------------------------------------------------------------------------

create table public.admin_actions (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid references public.profiles (id) on delete set null,
  action      text not null check (char_length(action) between 1 and 60),
  target_type text not null check (char_length(target_type) between 1 and 40),
  target_id   uuid,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index admin_actions_created_idx on public.admin_actions (created_at desc);
alter table public.admin_actions enable row level security;
revoke all on public.admin_actions from anon, authenticated;

create table public.company_verification_requests (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.profiles (id) on delete cascade,
  message     text not null check (char_length(message) between 20 and 2000),
  links       text[] not null default '{}' check (cardinality(links) <= 5),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note  text check (char_length(admin_note) <= 1000),
  decided_by  uuid references public.profiles (id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index company_verification_one_pending on public.company_verification_requests (company_id) where status = 'pending';
create index company_verification_company_idx on public.company_verification_requests (company_id, created_at desc);
create index company_verification_status_idx on public.company_verification_requests (status, created_at);
alter table public.company_verification_requests enable row level security;
revoke all on public.company_verification_requests from anon, authenticated;

create index if not exists content_reports_status_idx on public.content_reports (status, created_at desc);
create index if not exists content_reports_target_idx on public.content_reports (target_type, target_id);

-- ---------------------------------------------------------------------------
-- Внутренние помощники (не вызываются клиентом)
-- ---------------------------------------------------------------------------

-- Проверка прав: модератор или администратор; p_admin_only — только администратор
create or replace function public.require_staff(p_admin_only boolean default false)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if p_admin_only and not public.has_role(v_uid, 'admin') then
    raise exception 'Только для администратора' using errcode = '42501';
  end if;
  if not p_admin_only and not public.is_moderator(v_uid) then
    raise exception 'Недостаточно прав' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public.log_admin_action(p_action text, p_target_type text, p_target_id uuid, p_details jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_actions (admin_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Состояние содержимого, на которое пожаловались: active / hidden / missing
create or replace function public.report_target_state(p_type text, p_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_state text;
begin
  if p_type = 'post' then
    select case when deleted_at is null then 'active' else 'hidden' end into v_state from public.posts where id = p_id;
  elsif p_type = 'comment' then
    select case when deleted_at is null then 'active' else 'hidden' end into v_state from public.post_comments where id = p_id;
  elsif p_type = 'group' then
    select case when deleted_at is null then 'active' else 'hidden' end into v_state from public.groups where id = p_id;
  elsif p_type = 'company_review' then
    select case when status = 'published' then 'active' else 'hidden' end into v_state from public.company_reviews where id = p_id;
  elsif p_type = 'recommendation' then
    select case when status = 'hidden' then 'hidden' else 'active' end into v_state from public.profile_recommendations where id = p_id;
  elsif p_type = 'message' then
    select 'active' into v_state from public.messages where id = p_id;
  elsif p_type = 'user' then
    select 'active' into v_state from public.profiles where id = p_id;
  elsif p_type = 'chat' then
    select 'active' into v_state from public.chats where id = p_id;
  end if;
  return coalesce(v_state, 'missing');
end;
$$;

-- Скрыть (p_hide) или вернуть содержимое. Поддерживаются: публикация, комментарий, группа, отзыв, рекомендация.
create or replace function public.set_content_hidden(p_type text, p_id uuid, p_hide boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_type = 'post' then
    update public.posts set deleted_at = case when p_hide then coalesce(deleted_at, now()) else null end where id = p_id;
  elsif p_type = 'comment' then
    update public.post_comments set deleted_at = case when p_hide then coalesce(deleted_at, now()) else null end where id = p_id;
  elsif p_type = 'group' then
    update public.groups set deleted_at = case when p_hide then coalesce(deleted_at, now()) else null end where id = p_id;
  elsif p_type = 'company_review' then
    update public.company_reviews
       set status = case when p_hide then 'hidden' else 'published' end, moderated_at = now(), moderated_by = auth.uid()
     where id = p_id;
  elsif p_type = 'recommendation' then
    -- Возврат — снова на решение владельца профиля, а не сразу в публикацию
    update public.profile_recommendations
       set status = case when p_hide then 'hidden' else 'pending' end, decided_at = now()
     where id = p_id;
  else
    return false;
  end if;
  return found;
end;
$$;

revoke all on function public.require_staff(boolean) from public, anon, authenticated;
revoke all on function public.log_admin_action(text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.report_target_state(text, uuid) from public, anon, authenticated;
revoke all on function public.set_content_hidden(text, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Обзор
-- ---------------------------------------------------------------------------

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_staff(false);
begin
  return jsonb_build_object(
    'is_admin', public.has_role(v_uid, 'admin'),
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
    'posts_7d', (select count(*) from public.posts where deleted_at is null and created_at > now() - interval '7 days')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Жалобы
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_reports(p_status text default 'open', p_limit integer default 30, p_offset integer default 0)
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
  perform public.require_staff(false);
  if p_status is not null and p_status not in ('open', 'resolved', 'dismissed') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.content_reports r where p_status is null or r.status = p_status),
    'items', coalesce((
      select jsonb_agg(x.item order by x.created_at desc)
      from (
        select r.created_at,
          jsonb_build_object(
            'id', r.id,
            'target_type', r.target_type,
            'target_id', r.target_id,
            'reason', r.reason,
            'details', r.details,
            'snapshot', r.snapshot,
            'status', r.status,
            'created_at', r.created_at,
            'resolved_at', r.resolved_at,
            'reporter', public.user_card(r.reporter_id),
            'resolved_by', case when r.resolved_by is not null then public.user_card(r.resolved_by) end,
            -- автор содержимого, на которое пожаловались
            'author', case
              when r.target_type = 'user' then public.user_card(r.target_id)
              when coalesce(r.snapshot->>'author_id', r.snapshot->>'sender_id', r.snapshot->>'owner_id') is not null
                then public.user_card(coalesce(r.snapshot->>'author_id', r.snapshot->>'sender_id', r.snapshot->>'owner_id')::uuid)
            end,
            'target_state', public.report_target_state(r.target_type, r.target_id),
            'can_hide', r.target_type in ('post', 'comment', 'group', 'company_review', 'recommendation'),
            'same_target_open', (select count(*) from public.content_reports o
                                  where o.target_type = r.target_type and o.target_id = r.target_id and o.status = 'open'),
            -- куда вести ссылку
            'link', case r.target_type
              when 'post' then jsonb_build_object('post_id', r.target_id)
              when 'comment' then jsonb_build_object('post_id', r.snapshot->>'post_id')
              when 'group' then jsonb_build_object('group_slug', r.snapshot->>'slug')
              when 'user' then jsonb_build_object('username', (select username from public.profiles where id = r.target_id))
              when 'company_review' then jsonb_build_object('username', (select username from public.profiles where id = (r.snapshot->>'company_id')::uuid), 'tab', 'employer-reviews')
              when 'recommendation' then jsonb_build_object('username', (select username from public.profiles where id = (r.snapshot->>'recipient_id')::uuid), 'tab', 'recommendations')
              else '{}'::jsonb
            end
          ) as item
        from public.content_reports r
        where p_status is null or r.status = p_status
        order by r.created_at desc
        limit v_limit offset v_offset
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Решение по жалобе. Закрываются сразу все открытые жалобы на то же содержимое.
create or replace function public.admin_resolve_report(p_id uuid, p_status text, p_hide boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_staff(false);
  r     public.content_reports%rowtype;
  v_n   integer;
begin
  if p_status not in ('resolved', 'dismissed') then
    raise exception 'Недопустимое решение' using errcode = '22023';
  end if;
  select * into r from public.content_reports where id = p_id;
  if not found then
    raise exception 'Жалоба не найдена' using errcode = 'P0002';
  end if;
  if r.status <> 'open' then
    raise exception 'Жалоба уже рассмотрена' using errcode = 'P0001';
  end if;
  if p_hide then
    if p_status <> 'resolved' then
      raise exception 'Скрыть можно только при принятой жалобе' using errcode = '22023';
    end if;
    if not public.set_content_hidden(r.target_type, r.target_id, true) then
      raise exception 'Это содержимое нельзя скрыть из панели' using errcode = '22023';
    end if;
  end if;
  update public.content_reports
     set status = p_status, resolved_by = v_uid, resolved_at = now()
   where target_type = r.target_type and target_id = r.target_id and status = 'open';
  get diagnostics v_n = row_count;
  perform public.log_admin_action(
    case when p_hide then 'report_resolved_hidden' else 'report_' || p_status end,
    r.target_type, r.target_id,
    jsonb_build_object('report_id', r.id, 'reason', r.reason, 'closed', v_n));
  return v_n;
end;
$$;

-- Вернуть скрытое содержимое (публикация, комментарий, группа, отзыв, рекомендация)
create or replace function public.admin_restore_content(p_type text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_staff(false);
  if not public.set_content_hidden(p_type, p_id, false) then
    raise exception 'Не найдено или нельзя вернуть' using errcode = 'P0002';
  end if;
  perform public.log_admin_action('content_restored', p_type, p_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Пользователи и роли (только администратор)
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_users(p_search text default null, p_type text default null, p_limit integer default 30, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_q      text := nullif(lower(btrim(coalesce(p_search, ''))), '');
begin
  perform public.require_staff(true);
  if p_type is not null and p_type not in ('developer', 'company', 'none') then
    raise exception 'Недопустимый тип' using errcode = '22023';
  end if;
  return (
    with base as (
      select p.*, u.email, u.last_sign_in_at
      from public.profiles p
      join auth.users u on u.id = p.id
      where (p_type is null
             or (p_type = 'none' and p.account_type is null)
             or p.account_type::text = p_type)
        and (v_q is null
             or p.username ilike '%' || v_q || '%'
             or lower(coalesce(p.display_name, '')) like '%' || v_q || '%'
             or lower(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')) like '%' || v_q || '%'
             or lower(u.email) like '%' || v_q || '%')
    )
    select jsonb_build_object(
      'count', (select count(*) from base),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id,
          'username', b.username,
          'name', coalesce(nullif(b.display_name, ''), nullif(btrim(coalesce(b.first_name, '') || ' ' || coalesce(b.last_name, '')), ''), b.username),
          'avatar_url', b.avatar_url,
          'account_type', b.account_type,
          'onboarding_completed', b.onboarding_completed,
          'email', b.email,
          'created_at', b.created_at,
          'last_sign_in_at', b.last_sign_in_at,
          'roles', coalesce((select jsonb_agg(ur.role order by ur.role) from public.user_roles ur where ur.user_id = b.id and ur.role in ('moderator', 'admin')), '[]'::jsonb),
          'is_verified', (select cp.is_verified from public.company_profiles cp where cp.user_id = b.id)
        ) order by b.created_at desc)
        from (select * from base order by created_at desc limit v_limit offset v_offset) b
      ), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.admin_set_role(p_user_id uuid, p_role text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_staff(true);
begin
  if p_role not in ('moderator', 'admin') then
    raise exception 'Можно выдавать только роли модератора и администратора' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Пользователь не найден' using errcode = 'P0002';
  end if;
  if p_user_id = v_uid and p_role = 'admin' and not p_on then
    raise exception 'Нельзя снять роль администратора с себя' using errcode = '22023';
  end if;
  if p_on then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user_id, p_role::public.app_role, v_uid)
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles where user_id = p_user_id and role = p_role::public.app_role;
  end if;
  perform public.log_admin_action(case when p_on then 'role_granted' else 'role_revoked' end, 'user', p_user_id,
    jsonb_build_object('role', p_role));
end;
$$;

-- ---------------------------------------------------------------------------
-- Проверка компаний
-- ---------------------------------------------------------------------------

-- Компания отправляет заявку
create or replace function public.request_company_verification(p_message text, p_links text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_msg   text := btrim(coalesce(p_message, ''));
  v_links text[];
  v_id    uuid;
  v_name  text;
  a       record;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and account_type = 'company' and onboarding_completed) then
    raise exception 'Заявку может отправить только компания с заполненным профилем' using errcode = '42501';
  end if;
  if exists (select 1 from public.company_profiles where user_id = v_uid and is_verified) then
    raise exception 'Компания уже подтверждена' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.company_verification_requests where company_id = v_uid and status = 'pending') then
    raise exception 'Заявка уже на проверке' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.company_verification_requests where company_id = v_uid and created_at > now() - interval '1 day') then
    raise exception 'Новую заявку можно отправить через сутки после прошлой' using errcode = 'P0001';
  end if;
  if char_length(v_msg) < 20 or char_length(v_msg) > 2000 then
    raise exception 'Опишите компанию: от 20 до 2000 символов' using errcode = '22023';
  end if;
  select coalesce(array_agg(btrim(l)), '{}') into v_links
  from unnest(coalesce(p_links, '{}')) l
  where btrim(l) <> '';
  if cardinality(v_links) > 5 then
    raise exception 'Не больше 5 ссылок' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_links) l where l !~* '^https?://' or char_length(l) > 300) then
    raise exception 'Ссылки должны начинаться с http:// или https:// и быть не длиннее 300 символов' using errcode = '22023';
  end if;

  insert into public.company_verification_requests (company_id, message, links)
  values (v_uid, v_msg, v_links)
  returning id into v_id;

  select coalesce(cp.name, p.display_name, p.username) into v_name
  from public.profiles p left join public.company_profiles cp on cp.user_id = p.id
  where p.id = v_uid;
  for a in select ur.user_id from public.user_roles ur where ur.role = 'admin' loop
    perform public.notify(a.user_id, v_uid, 'verification_request', v_id, jsonb_build_object('title', v_name), true);
  end loop;
  return v_id;
end;
$$;

-- Последняя заявка своей компании
create or replace function public.get_my_verification_request()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'is_verified', coalesce((select cp.is_verified from public.company_profiles cp where cp.user_id = auth.uid()), false),
    'request', (
      select jsonb_build_object(
        'id', r.id, 'status', r.status, 'message', r.message, 'links', r.links,
        'admin_note', r.admin_note, 'created_at', r.created_at, 'decided_at', r.decided_at,
        'can_resubmit', r.status <> 'pending' and r.created_at <= now() - interval '1 day'
      )
      from public.company_verification_requests r
      where r.company_id = auth.uid()
      order by r.created_at desc
      limit 1
    )
  );
$$;

create or replace function public.admin_list_verifications(p_status text default 'pending', p_limit integer default 30, p_offset integer default 0)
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
  if p_status is not null and p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.company_verification_requests r where p_status is null or r.status = p_status),
    'items', coalesce((
      select jsonb_agg(x.item order by x.created_at)
      from (
        select r.created_at,
          jsonb_build_object(
            'id', r.id,
            'status', r.status,
            'message', r.message,
            'links', r.links,
            'admin_note', r.admin_note,
            'created_at', r.created_at,
            'decided_at', r.decided_at,
            'decided_by', case when r.decided_by is not null then public.user_card(r.decided_by) end,
            'company', public.user_card(r.company_id),
            'profile', (select jsonb_build_object(
                'name', cp.name, 'website', cp.website, 'industry', cp.industry, 'company_size', cp.company_size,
                'activity_type', cp.activity_type, 'contact_email', cp.contact_email, 'phone', cp.phone,
                'telegram', cp.telegram, 'contact_person_name', cp.contact_person_name,
                'contact_person_position', cp.contact_person_position, 'is_verified', cp.is_verified)
              from public.company_profiles cp where cp.user_id = r.company_id),
            'member_since', (select p.created_at from public.profiles p where p.id = r.company_id),
            'jobs_count', (select count(*) from public.jobs j where j.company_id = r.company_id)
          ) as item
        from public.company_verification_requests r
        where p_status is null or r.status = p_status
        order by r.created_at
        limit v_limit offset v_offset
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_decide_verification(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.require_staff(true);
  r      public.company_verification_requests%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into r from public.company_verification_requests where id = p_id for update;
  if not found then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if r.status <> 'pending' then
    raise exception 'Заявка уже рассмотрена' using errcode = 'P0001';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'Комментарий — не длиннее 1000 символов' using errcode = '22023';
  end if;
  if not p_approve and v_note is null then
    raise exception 'Напишите причину отказа — компания её увидит' using errcode = '22023';
  end if;

  update public.company_verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_note = v_note, decided_by = v_uid, decided_at = now()
   where id = p_id;

  if p_approve then
    -- Триггер protect_company_verification пропускает изменение только от администратора
    update public.company_profiles set is_verified = true where user_id = r.company_id;
  end if;

  perform public.notify(r.company_id, null,
    case when p_approve then 'verification_approved' else 'verification_rejected' end,
    r.id, jsonb_build_object('excerpt', v_note), false);
  perform public.log_admin_action(case when p_approve then 'verification_approved' else 'verification_rejected' end,
    'company', r.company_id, jsonb_build_object('request_id', r.id, 'note', v_note));
end;
$$;

-- Снять или поставить отметку вручную (например, если компания перестала соответствовать)
create or replace function public.admin_set_company_verified(p_company_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_staff(true);
  update public.company_profiles set is_verified = p_on where user_id = p_company_id;
  if not found then
    raise exception 'Компания не найдена' using errcode = 'P0002';
  end if;
  perform public.log_admin_action(case when p_on then 'company_verified' else 'company_unverified' end, 'company', p_company_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Отзывы о работодателях
-- ---------------------------------------------------------------------------

-- Теперь скрывать может и модератор; действие пишется в журнал
create or replace function public.moderate_company_review(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_staff(false);
  if p_status not in ('published', 'hidden') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  update public.company_reviews
     set status = p_status, moderated_at = now(), moderated_by = auth.uid()
   where id = p_id;
  if not found then
    raise exception 'Отзыв не найден' using errcode = 'P0002';
  end if;
  perform public.log_admin_action(case when p_status = 'hidden' then 'review_hidden' else 'review_published' end, 'company_review', p_id);
end;
$$;

create or replace function public.admin_list_company_reviews(p_status text default null, p_limit integer default 30, p_offset integer default 0)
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
  perform public.require_staff(false);
  if p_status is not null and p_status not in ('published', 'hidden') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.company_reviews cr where p_status is null or cr.status = p_status),
    'items', coalesce((
      select jsonb_agg(x.item order by x.created_at desc)
      from (
        select cr.created_at,
          jsonb_build_object(
            'id', cr.id, 'status', cr.status, 'rating', cr.rating, 'title', cr.title,
            'pros', cr.pros, 'cons', cr.cons, 'relation', cr.relation, 'position', cr.position,
            'is_anonymous', cr.is_anonymous, 'company_reply', cr.company_reply,
            'created_at', cr.created_at, 'moderated_at', cr.moderated_at,
            'company', public.user_card(cr.company_id),
            -- модератор видит автора даже у анонимного отзыва — чтобы разбирать жалобы
            'author', public.user_card(cr.author_id),
            'reports_open', (select count(*) from public.content_reports r
                              where r.target_type = 'company_review' and r.target_id = cr.id and r.status = 'open')
          ) as item
        from public.company_reviews cr
        where p_status is null or cr.status = p_status
        order by cr.created_at desc
        limit v_limit offset v_offset
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Журнал действий (только администратор)
-- ---------------------------------------------------------------------------

create or replace function public.admin_list_actions(p_limit integer default 50, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_staff(true);
  return jsonb_build_object(
    'count', (select count(*) from public.admin_actions),
    'items', coalesce((
      select jsonb_agg(x.item order by x.created_at desc)
      from (
        select a.created_at,
          jsonb_build_object(
            'id', a.id, 'action', a.action, 'target_type', a.target_type, 'target_id', a.target_id,
            'details', a.details, 'created_at', a.created_at,
            'admin', case when a.admin_id is not null then public.user_card(a.admin_id) end,
            'target', case when a.target_type in ('user', 'company') then public.user_card(a.target_id) end
          ) as item
        from public.admin_actions a
        order by a.created_at desc
        limit v_limit offset v_offset
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на функции
-- ---------------------------------------------------------------------------

revoke all on function public.admin_overview() from public, anon, authenticated;
revoke all on function public.admin_list_reports(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_resolve_report(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_restore_content(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_list_users(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_set_role(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.request_company_verification(text, text[]) from public, anon, authenticated;
revoke all on function public.get_my_verification_request() from public, anon, authenticated;
revoke all on function public.admin_list_verifications(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_decide_verification(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.admin_set_company_verified(uuid, boolean) from public, anon, authenticated;
revoke all on function public.moderate_company_review(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_list_company_reviews(text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_list_actions(integer, integer) from public, anon, authenticated;

grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_list_reports(text, integer, integer) to authenticated;
grant execute on function public.admin_resolve_report(uuid, text, boolean) to authenticated;
grant execute on function public.admin_restore_content(text, uuid) to authenticated;
grant execute on function public.admin_list_users(text, text, integer, integer) to authenticated;
grant execute on function public.admin_set_role(uuid, text, boolean) to authenticated;
grant execute on function public.request_company_verification(text, text[]) to authenticated;
grant execute on function public.get_my_verification_request() to authenticated;
grant execute on function public.admin_list_verifications(text, integer, integer) to authenticated;
grant execute on function public.admin_decide_verification(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_company_verified(uuid, boolean) to authenticated;
grant execute on function public.moderate_company_review(uuid, text) to authenticated;
grant execute on function public.admin_list_company_reviews(text, integer, integer) to authenticated;
grant execute on function public.admin_list_actions(integer, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Первый администратор (по решению владельца проекта)
-- ---------------------------------------------------------------------------

insert into public.user_roles (user_id, role)
select p.id, 'admin'::public.app_role from public.profiles p where p.username = 'xstkgx'
on conflict (user_id, role) do nothing;
