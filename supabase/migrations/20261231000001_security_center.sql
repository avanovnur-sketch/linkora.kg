-- Центр безопасности: журнал входов, оповещения о новом устройстве и о 2FA,
-- и обязательный второй фактор на уровне базы для тех, кто включил 2FA.

-- 1. Журнал событий безопасности. Пишут только триггеры; пользователь видит только свои записи.
create table public.security_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('sign_in', 'mfa_enabled', 'mfa_disabled')),
  ip         inet,
  user_agent text,
  created_at timestamptz not null default now()
);
create index security_events_user_idx on public.security_events (user_id, created_at desc);

alter table public.security_events enable row level security;
create policy security_events_select_own on public.security_events
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.security_events from anon, authenticated;
grant select on public.security_events to authenticated;

-- 2. Новый тип уведомления
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow',
  'group_request', 'group_accepted', 'course_request', 'course_access', 'course_completed',
  'assignment_submitted', 'assignment_reviewed', 'job_alert', 'job_expiring', 'job_expired',
  'skill_endorsed', 'recommendation_new', 'recommendation_published', 'company_review_new', 'company_review_reply',
  'verification_request', 'verification_approved', 'verification_rejected',
  'billing_order_new', 'billing_order_paid', 'billing_order_rejected',
  'security_alert'
]));

-- 3. Каждый вход (новая сессия) попадает в журнал. Вход с устройства, которого раньше не было, — уведомление.
-- Любая ошибка здесь не должна мешать входу, поэтому она глушится.
create or replace function public.log_session_start()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ua text := left(new.user_agent, 400);
  v_had_any boolean;
  v_known boolean;
begin
  begin
    select exists (select 1 from public.security_events e where e.user_id = new.user_id and e.kind = 'sign_in'),
           exists (select 1 from public.security_events e where e.user_id = new.user_id and e.kind = 'sign_in'
                     and e.user_agent is not distinct from v_ua)
      into v_had_any, v_known;

    insert into public.security_events (user_id, kind, ip, user_agent) values (new.user_id, 'sign_in', new.ip, v_ua);

    if v_had_any and not v_known then
      perform public.notify(new.user_id, null, 'security_alert', null,
        jsonb_build_object('kind', 'new_device', 'excerpt', left(v_ua, 120)));
    end if;

    delete from public.security_events e where e.user_id = new.user_id and e.created_at < now() - interval '180 days';
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke all on function public.log_session_start() from public, anon, authenticated;

create trigger on_auth_session_created
  after insert on auth.sessions
  for each row execute function public.log_session_start();

-- 4. Включение и отключение 2FA — в журнал и уведомлением (на случай, если это сделал не владелец).
create or replace function public.log_mfa_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_user uuid;
begin
  begin
    if tg_op = 'DELETE' and old.status = 'verified' then
      v_kind := 'mfa_disabled'; v_user := old.user_id;
    elsif tg_op = 'UPDATE' and new.status = 'verified' and old.status is distinct from 'verified' then
      v_kind := 'mfa_enabled'; v_user := new.user_id;
    end if;
    if v_kind is not null then
      insert into public.security_events (user_id, kind) values (v_user, v_kind);
      perform public.notify(v_user, null, 'security_alert', null, jsonb_build_object('kind', v_kind));
    end if;
  exception when others then
    null;
  end;
  return null;
end;
$$;
revoke all on function public.log_mfa_change() from public, anon, authenticated;

create trigger on_auth_mfa_factor_changed
  after update or delete on auth.mfa_factors
  for each row execute function public.log_mfa_change();

-- 5. Второй фактор обязателен на уровне базы. Если у пользователя включена 2FA, а сессия
-- открыта только паролем (aal1), никакие данные через API ему не доступны — ни чтение, ни запись.
-- Иначе 2FA защищала бы только интерфейс, а не данные. Пользователи без 2FA ничего не заметят.
create or replace function public.mfa_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
      )
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- Ограничивающая политика на каждой таблице public с RLS и на файлах.
-- Новые таблицы должны получать такую же политику в своих миграциях.
do $$
declare r record;
begin
  for r in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
  loop
    execute format(
      'create policy require_mfa on public.%I as restrictive for all to authenticated
         using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', r.relname);
  end loop;
end
$$;

create policy require_mfa on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));
