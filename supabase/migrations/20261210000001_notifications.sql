-- =============================================================================
-- Уведомления: колокольчик в шапке и страница «Уведомления».
-- Уведомления создаёт только база (триггеры на события), из браузера их не создать.
-- =============================================================================

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete set null,
  type       text not null check (type in (
    'job_application', 'application_status',
    'order_new', 'order_status', 'review_new',
    'inquiry_new',
    'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow',
    'group_request', 'group_accepted',
    'course_request', 'course_access', 'course_completed',
    'assignment_submitted', 'assignment_reviewed'
  )),
  entity_id  uuid,
  data       jsonb not null default '{}'::jsonb,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx   on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_actor_idx  on public.notifications (actor_id);

alter table public.notifications enable row level security;

-- Читать можно только свои. Создание, изменение и удаление — только через функции ниже.
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

-- Realtime: колокольчик обновляется сразу (RLS действует и здесь)
alter publication supabase_realtime add table public.notifications;

-- ---------------------------------------------------------------------------
-- Создание уведомления. Пропускает действия над собой и заблокированных.
-- p_dedupe: не создавать повторно такое же уведомление от того же автора (реакции, подписки).
-- ---------------------------------------------------------------------------
create or replace function public.notify(
  p_user uuid, p_actor uuid, p_type text, p_entity uuid, p_data jsonb, p_dedupe boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_user = p_actor then
    return;
  end if;
  if p_actor is not null and exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_user and b.blocked_id = p_actor)
       or (b.blocker_id = p_actor and b.blocked_id = p_user)
  ) then
    return;
  end if;
  if p_dedupe and exists (
    select 1 from public.notifications n
    where n.user_id = p_user and n.type = p_type
      and n.entity_id is not distinct from p_entity
      and n.actor_id is not distinct from p_actor
  ) then
    return;
  end if;

  insert into public.notifications (user_id, actor_id, type, entity_id, data)
  values (p_user, p_actor, p_type, p_entity, coalesce(p_data, '{}'::jsonb));

  -- Уборка: прочитанные старше 90 дней
  delete from public.notifications n
  where n.user_id = p_user and n.read_at is not null and n.created_at < now() - interval '90 days';
end;
$$;

revoke all on function public.notify(uuid, uuid, text, uuid, jsonb, boolean) from public, anon, authenticated;

-- Короткий фрагмент текста для подписи уведомления
create or replace function public.notify_excerpt(p_text text, p_len int default 80)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_text is null then null
              when char_length(p_text) <= p_len then p_text
              else left(p_text, p_len - 1) || '…' end
$$;

-- ---------------------------------------------------------------------------
-- Вакансии
-- ---------------------------------------------------------------------------
create or replace function public.notify_job_applications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  j record;
begin
  select id, title, company_id into j from public.jobs where id = new.job_id;
  if tg_op = 'INSERT' then
    perform public.notify(j.company_id, new.applicant_id, 'job_application', new.id,
      jsonb_build_object('job_id', j.id, 'title', j.title));
  elsif new.status is distinct from old.status then
    if new.status in ('interview', 'offer', 'hired', 'rejected') then
      perform public.notify(new.applicant_id, j.company_id, 'application_status', new.id,
        jsonb_build_object('job_id', j.id, 'title', j.title, 'status', new.status));
    elsif new.status = 'withdrawn' then
      perform public.notify(j.company_id, new.applicant_id, 'application_status', new.id,
        jsonb_build_object('job_id', j.id, 'title', j.title, 'status', new.status));
    end if;
  end if;
  return null;
end;
$$;

create trigger trg_job_applications_notify
  after insert or update of status on public.job_applications
  for each row execute function public.notify_job_applications();

-- ---------------------------------------------------------------------------
-- Услуги: заказы и отзывы
-- ---------------------------------------------------------------------------
create or replace function public.notify_service_orders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_to uuid;
  v_data jsonb;
begin
  v_data := jsonb_build_object('number', new.number, 'title', new.title, 'status', new.status);
  if tg_op = 'INSERT' then
    perform public.notify(new.seller_id, new.buyer_id, 'order_new', new.id, v_data);
    return null;
  end if;
  if new.status is not distinct from old.status then
    return null;
  end if;

  v_data := v_data || jsonb_build_object('prev', old.status);
  -- Кто сменил статус: отмена — cancelled_by; доработка (сдан → в работе) и завершение — покупатель;
  -- принятие в работу и сдача — исполнитель; иначе текущий пользователь.
  v_actor := case
    when new.status = 'cancelled' then coalesce(new.cancelled_by, auth.uid())
    when new.status = 'in_progress' and old.status = 'delivered' then new.buyer_id
    when new.status in ('in_progress', 'delivered') then new.seller_id
    when new.status = 'completed' then coalesce(auth.uid(), new.buyer_id)
    else auth.uid()
  end;
  v_to := case when v_actor = new.seller_id then new.buyer_id else new.seller_id end;
  perform public.notify(v_to, v_actor, 'order_status', new.id, v_data);
  return null;
end;
$$;

create trigger trg_service_orders_notify
  after insert or update of status on public.service_orders
  for each row execute function public.notify_service_orders();

create or replace function public.notify_service_reviews()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number bigint;
  v_title text;
begin
  select number, title into v_number, v_title from public.service_orders where id = new.order_id;
  perform public.notify(new.seller_id, new.buyer_id, 'review_new', new.order_id,
    jsonb_build_object('number', v_number, 'title', v_title, 'rating', new.rating));
  return null;
end;
$$;

create trigger trg_service_reviews_notify
  after insert on public.service_reviews
  for each row execute function public.notify_service_reviews();

-- ---------------------------------------------------------------------------
-- Проекты на продажу: новая заявка
-- ---------------------------------------------------------------------------
create or replace function public.notify_project_inquiries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  select title into v_title from public.project_listings where id = new.listing_id;
  perform public.notify(new.seller_id, new.buyer_id, 'inquiry_new', new.id,
    jsonb_build_object('listing_id', new.listing_id, 'title', v_title));
  return null;
end;
$$;

create trigger trg_project_inquiries_notify
  after insert on public.project_inquiries
  for each row execute function public.notify_project_inquiries();

-- ---------------------------------------------------------------------------
-- Сообщество
-- ---------------------------------------------------------------------------
create or replace function public.post_label(p public.posts)
returns text
language sql
stable
set search_path = ''
as $$
  select public.notify_excerpt(coalesce(nullif(p.title, ''), nullif(p.body, ''), 'публикация'), 80)
$$;

create or replace function public.notify_post_comments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.posts;
  v_parent_author uuid;
  v_data jsonb;
begin
  select * into p from public.posts where id = new.post_id and deleted_at is null;
  if not found then
    return null;
  end if;
  v_data := jsonb_build_object('post_id', p.id, 'title', public.post_label(p),
    'excerpt', public.notify_excerpt(new.body, 120), 'kind', p.kind);

  if new.parent_id is not null then
    select author_id into v_parent_author from public.post_comments
    where id = new.parent_id and deleted_at is null;
  end if;

  -- Автору поста (если ответ — не ему же)
  perform public.notify(p.author_id, new.author_id, 'post_comment', new.id, v_data);
  -- Автору комментария, на который ответили (если это не автор поста — тот уже получил)
  if v_parent_author is not null and v_parent_author <> p.author_id then
    perform public.notify(v_parent_author, new.author_id, 'comment_reply', new.id, v_data);
  end if;
  return null;
end;
$$;

create trigger trg_post_comments_notify
  after insert on public.post_comments
  for each row execute function public.notify_post_comments();

create or replace function public.notify_post_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.posts;
begin
  select * into p from public.posts where id = new.post_id and deleted_at is null;
  if found then
    perform public.notify(p.author_id, new.user_id, 'post_reaction', p.id,
      jsonb_build_object('post_id', p.id, 'title', public.post_label(p), 'reaction', new.reaction), true);
  end if;
  return null;
end;
$$;

create trigger trg_post_reactions_notify
  after insert on public.post_reactions
  for each row execute function public.notify_post_reactions();

create or replace function public.notify_answer_accepted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  if new.accepted_comment_id is null or new.accepted_comment_id is not distinct from old.accepted_comment_id then
    return null;
  end if;
  select author_id into v_author from public.post_comments where id = new.accepted_comment_id;
  perform public.notify(v_author, new.author_id, 'answer_accepted', new.accepted_comment_id,
    jsonb_build_object('post_id', new.id, 'title', public.post_label(new)), true);
  return null;
end;
$$;

create trigger trg_posts_answer_notify
  after update of accepted_comment_id on public.posts
  for each row execute function public.notify_answer_accepted();

create or replace function public.notify_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify(new.followee_id, new.follower_id, 'follow', null, '{}'::jsonb, true);
  return null;
end;
$$;

create trigger trg_follows_notify
  after insert on public.follows
  for each row execute function public.notify_follows();

-- ---------------------------------------------------------------------------
-- Группы: заявка на вступление и одобрение
-- ---------------------------------------------------------------------------
create or replace function public.notify_group_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g record;
  m record;
  v_data jsonb;
begin
  select id, slug, name into g from public.groups where id = new.group_id and deleted_at is null;
  if not found then
    return null;
  end if;
  v_data := jsonb_build_object('slug', g.slug, 'title', g.name);

  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    for m in
      select user_id from public.group_members
      where group_id = g.id and status = 'active' and role in ('owner', 'admin')
    loop
      perform public.notify(m.user_id, new.user_id, 'group_request', g.id, v_data);
    end loop;
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    perform public.notify(new.user_id, auth.uid(), 'group_accepted', g.id, v_data);
  end if;
  return null;
end;
$$;

create trigger trg_group_members_notify
  after insert or update of status on public.group_members
  for each row execute function public.notify_group_members();

-- ---------------------------------------------------------------------------
-- Курсы: заявки, доступ, завершение, задания
-- ---------------------------------------------------------------------------
create or replace function public.notify_course_enrollments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  v_data jsonb;
begin
  select id, title, author_id into c from public.courses where id = new.course_id;
  v_data := jsonb_build_object('course_id', c.id, 'title', c.title, 'status', new.status);

  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.notify(c.author_id, new.student_id, 'course_request', new.id, v_data);
    end if;
    return null;
  end if;

  -- Повторная заявка после отказа
  if new.status = 'pending' and old.status is distinct from 'pending' then
    perform public.notify(c.author_id, new.student_id, 'course_request', new.id, v_data);
  end if;
  if old.status = 'pending' and new.status in ('active', 'rejected') then
    perform public.notify(new.student_id, c.author_id, 'course_access', new.id, v_data);
  end if;
  if old.completed_at is null and new.completed_at is not null then
    perform public.notify(new.student_id, null, 'course_completed', new.id,
      v_data || jsonb_build_object('certificate', new.certificate_number));
  end if;
  return null;
end;
$$;

create trigger trg_course_enrollments_notify
  after insert or update of status, completed_at on public.course_enrollments
  for each row execute function public.notify_course_enrollments();

create or replace function public.notify_assignment_submissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  v_lesson text;
  v_data jsonb;
begin
  select id, title, author_id into c from public.courses where id = new.course_id;
  select title into v_lesson from public.course_lessons where id = new.lesson_id;
  v_data := jsonb_build_object('course_id', c.id, 'lesson_id', new.lesson_id,
    'title', c.title, 'lesson', v_lesson, 'status', new.status);

  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    perform public.notify(c.author_id, new.student_id, 'assignment_submitted', new.id, v_data);
  elsif tg_op = 'UPDATE' and new.status in ('accepted', 'needs_work') and new.status is distinct from old.status then
    perform public.notify(new.student_id, c.author_id, 'assignment_reviewed', new.id, v_data);
  end if;
  return null;
end;
$$;

create trigger trg_assignment_submissions_notify
  after insert or update of status on public.assignment_submissions
  for each row execute function public.notify_assignment_submissions();

revoke all on function public.notify_excerpt(text, int)          from public, anon, authenticated;
revoke all on function public.post_label(public.posts)          from public, anon, authenticated;
revoke all on function public.notify_job_applications()       from public, anon, authenticated;
revoke all on function public.notify_service_orders()         from public, anon, authenticated;
revoke all on function public.notify_service_reviews()        from public, anon, authenticated;
revoke all on function public.notify_project_inquiries()      from public, anon, authenticated;
revoke all on function public.notify_post_comments()          from public, anon, authenticated;
revoke all on function public.notify_post_reactions()         from public, anon, authenticated;
revoke all on function public.notify_answer_accepted()        from public, anon, authenticated;
revoke all on function public.notify_follows()                from public, anon, authenticated;
revoke all on function public.notify_group_members()          from public, anon, authenticated;
revoke all on function public.notify_course_enrollments()     from public, anon, authenticated;
revoke all on function public.notify_assignment_submissions() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- API для приложения
-- ---------------------------------------------------------------------------

-- Список своих уведомлений (новые сверху) с актуальными именем и аватаром автора
create or replace function public.list_notifications(
  p_before timestamptz default null, p_limit int default 20, p_unread_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_limit int := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc)
    from (
      select n.id, n.type, n.entity_id, n.data, n.read_at, n.created_at,
        case when a.id is null then null else jsonb_build_object(
          'id', a.id, 'username', a.username, 'display_name', a.display_name, 'avatar_url', a.avatar_url
        ) end as actor
      from public.notifications n
      left join public.profiles a on a.id = n.actor_id
      where n.user_id = v_uid
        and (p_before is null or n.created_at < p_before)
        and (not coalesce(p_unread_only, false) or n.read_at is null)
      order by n.created_at desc
      limit v_limit
    ) t
  ), '[]'::jsonb);
end;
$$;

-- Число непрочитанных
create or replace function public.unread_notifications_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.notifications
  where user_id = auth.uid() and read_at is null
$$;

-- Отметить прочитанными: конкретные (p_ids) или все (p_ids = null). Возвращает сколько отмечено.
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '42501';
  end if;
  if p_ids is not null and cardinality(p_ids) > 200 then
    raise exception 'Слишком много уведомлений за раз' using errcode = '22023';
  end if;
  update public.notifications
  set read_at = now()
  where user_id = v_uid and read_at is null
    and (p_ids is null or id = any(p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.list_notifications(timestamptz, int, boolean) from public, anon, authenticated;
revoke all on function public.unread_notifications_count()                   from public, anon, authenticated;
revoke all on function public.mark_notifications_read(uuid[])                from public, anon, authenticated;
grant execute on function public.list_notifications(timestamptz, int, boolean) to authenticated;
grant execute on function public.unread_notifications_count()                   to authenticated;
grant execute on function public.mark_notifications_read(uuid[])                to authenticated;
