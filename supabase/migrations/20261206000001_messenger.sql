-- =============================================================================
-- ЭТАП 8. Мессенджер: личные и групповые чаты, файлы и голосовые сообщения,
-- ответы, реакции, редактирование, закрепление, статусы прочтения,
-- чёрный список и жалобы.
--
-- Принципы:
--  * Переписку видят только участники чата — проверка в RLS и в каждом RPC.
--  * Все изменения (отправка, правка, удаление, реакции, участники) — только
--    через RPC с проверками; прямой записи в таблицы у клиентов нет.
--  * Сообщения не удаляются физически: «удалено» = пустое тело и флаг.
--    Поэтому в Realtime не уходят события DELETE с ключами чужих записей.
--  * Файлы лежат в приватном бакете chat-files по пути <chat_id>/<user_id>/<uuid>.
--    Скачать файл может только участник чата (по временной подписанной ссылке).
--    Тип и размер файла берутся из Storage, а не из браузера.
--  * Если один из собеседников заблокировал другого, личная переписка закрыта.
--  * Ограничения от спама: не больше 30 сообщений в минуту, 30 новых
--    личных чатов и 10 групп в сутки, 20 жалоб в сутки.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- chats — чаты
-- ---------------------------------------------------------------------------
create table if not exists public.chats (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('direct','group')),
  title            text check (title is null or char_length(btrim(title)) between 1 and 80),
  description      text check (char_length(description) <= 500),
  -- для личного чата: "<меньший uuid>:<больший uuid>" — один чат на пару
  direct_key       text unique,
  created_by       uuid references auth.users (id) on delete set null,
  last_message_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint chats_direct_key_chk check ((kind = 'direct') = (direct_key is not null)),
  constraint chats_title_chk check (kind = 'group' or (title is null and description is null)),
  constraint chats_group_title_chk check (kind = 'direct' or title is not null)
);

-- ---------------------------------------------------------------------------
-- chat_members — участники и личные настройки чата
-- ---------------------------------------------------------------------------
create table if not exists public.chat_members (
  chat_id       uuid not null references public.chats (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner','admin','member')),
  joined_at     timestamptz not null default now(),
  -- вышел или исключён (строка не удаляется — см. принципы)
  left_at       timestamptz,
  last_read_at  timestamptz not null default now(),
  is_muted      boolean not null default false,
  is_pinned     boolean not null default false,
  is_archived   boolean not null default false,
  primary key (chat_id, user_id)
);
create index if not exists chat_members_user_idx on public.chat_members (user_id) where left_at is null;

-- ---------------------------------------------------------------------------
-- messages — сообщения
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  chat_id      uuid not null references public.chats (id) on delete cascade,
  sender_id    uuid references auth.users (id) on delete set null,
  kind         text not null default 'text' check (kind in ('text','image','file','voice','system')),
  body         text check (char_length(body) <= 4000),
  reply_to_id  uuid references public.messages (id) on delete set null,
  -- {path, name, size, mime, duration_ms}
  attachment   jsonb check (attachment is null or jsonb_typeof(attachment) = 'object'),
  -- {"👍": ["<user_id>", ...], ...}
  reactions    jsonb not null default '{}'::jsonb check (jsonb_typeof(reactions) = 'object'),
  is_pinned    boolean not null default false,
  edited_at    timestamptz,
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists messages_chat_idx on public.messages (chat_id, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);
create index if not exists messages_pinned_idx on public.messages (chat_id) where is_pinned;
create index if not exists messages_reply_idx on public.messages (reply_to_id) where reply_to_id is not null;
create unique index if not exists messages_attachment_path_uidx on public.messages ((attachment->>'path')) where attachment is not null;

-- ---------------------------------------------------------------------------
-- user_blocks — чёрный список
-- ---------------------------------------------------------------------------
create table if not exists public.user_blocks (
  blocker_id  uuid not null references auth.users (id) on delete cascade,
  blocked_id  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- ---------------------------------------------------------------------------
-- content_reports — жалобы (разбирает администратор, этап 12)
-- ---------------------------------------------------------------------------
create table if not exists public.content_reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references auth.users (id) on delete cascade,
  target_type  text not null check (target_type in ('message','user','chat')),
  target_id    uuid not null,
  reason       text not null check (reason in ('spam','abuse','fraud','inappropriate','other')),
  details      text check (char_length(details) <= 1000),
  -- снимок содержимого на момент жалобы (сообщение может быть удалено)
  snapshot     jsonb,
  status       text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolved_by  uuid references auth.users (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index if not exists content_reports_status_idx on public.content_reports (status, created_at desc);

drop trigger if exists chats_set_updated_at on public.chats;
create trigger chats_set_updated_at before update on public.chats
  for each row execute function public.set_updated_at();
drop trigger if exists messages_set_updated_at on public.messages;
create trigger messages_set_updated_at before update on public.messages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Вспомогательные функции
-- ---------------------------------------------------------------------------

-- Текущий пользователь — активный участник чата (используется в RLS и Realtime)
create or replace function public.is_chat_member(p_chat_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_members cm
    where cm.chat_id = p_chat_id and cm.user_id = auth.uid() and cm.left_at is null
  );
$$;

-- Папка в бакете chat-files принадлежит чату, где пользователь участник
create or replace function public.can_access_chat_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_folder ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_chat_member(p_folder::uuid)
    else false
  end;
$$;

create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

create or replace function public.chat_role(p_chat_id uuid, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select cm.role from public.chat_members cm
  where cm.chat_id = p_chat_id and cm.user_id = p_user_id and cm.left_at is null;
$$;

create or replace function public.message_json(m public.messages)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', m.id,
    'chat_id', m.chat_id,
    'sender_id', m.sender_id,
    'kind', m.kind,
    'body', m.body,
    'attachment', m.attachment,
    'reactions', m.reactions,
    'is_pinned', m.is_pinned,
    'edited_at', m.edited_at,
    'deleted_at', m.deleted_at,
    'created_at', m.created_at,
    'reply_to', case when m.reply_to_id is not null then (
      select jsonb_build_object(
        'id', r.id,
        'sender_id', r.sender_id,
        'kind', r.kind,
        'body', case when r.deleted_at is null then left(r.body, 200) end,
        'attachment_name', case when r.deleted_at is null then r.attachment->>'name' end,
        'deleted', r.deleted_at is not null
      )
      from public.messages r where r.id = m.reply_to_id
    ) end
  );
$$;

-- Служебное сообщение («создал группу», «добавил участника» …)
create or replace function public.post_system_message(p_chat_id uuid, p_actor uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_at timestamptz := clock_timestamp();
begin
  insert into public.messages (chat_id, sender_id, kind, body, created_at)
  values (p_chat_id, p_actor, 'system', left(p_body, 4000), v_at);
  update public.chats set last_message_at = v_at where id = p_chat_id;
end;
$$;

-- Имя пользователя для служебных сообщений
create or replace function public.user_display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.user_card(p_user_id)->>'name', 'Пользователь');
$$;

-- Добавляет участников в группу. Возвращает имена добавленных.
create or replace function public.add_members_internal(p_chat_id uuid, p_actor uuid, p_usernames text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid;
  v_name   text;
  v_added  text[] := '{}';
  v_count  integer;
begin
  if cardinality(coalesce(p_usernames, '{}')) > 50 then
    raise exception 'За один раз можно добавить не больше 50 участников' using errcode = '22023';
  end if;

  for v_name in select distinct lower(btrim(u)) from unnest(coalesce(p_usernames, '{}')) u where btrim(u) <> '' loop
    select p.id into v_user from public.profiles p
    where p.username = ltrim(v_name, '@') and p.onboarding_completed;
    if v_user is null then
      raise exception 'Пользователь @% не найден', ltrim(v_name, '@') using errcode = 'P0002';
    end if;
    if v_user = p_actor then
      continue;
    end if;
    if public.is_blocked_between(p_actor, v_user) then
      raise exception 'Нельзя добавить @%: пользователь в чёрном списке', ltrim(v_name, '@') using errcode = '42501';
    end if;
    if exists (select 1 from public.chat_members cm where cm.chat_id = p_chat_id and cm.user_id = v_user and cm.left_at is null) then
      continue;
    end if;

    insert into public.chat_members (chat_id, user_id, role, joined_at, last_read_at)
    values (p_chat_id, v_user, 'member', now(), now())
    on conflict (chat_id, user_id) do update
      set left_at = null, role = 'member', joined_at = now(), last_read_at = now(),
          is_muted = false, is_pinned = false, is_archived = false;
    v_added := v_added || public.user_display_name(v_user);
  end loop;

  select count(*) into v_count from public.chat_members cm where cm.chat_id = p_chat_id and cm.left_at is null;
  if v_count > 200 then
    raise exception 'В группе может быть не больше 200 участников' using errcode = '22023';
  end if;
  return v_added;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS: читать можно только чаты, где вы участник. Запись — только через RPC.
-- ---------------------------------------------------------------------------
alter table public.chats           enable row level security;
alter table public.chat_members    enable row level security;
alter table public.messages        enable row level security;
alter table public.user_blocks     enable row level security;
alter table public.content_reports enable row level security;

drop policy if exists chats_select on public.chats;
create policy chats_select on public.chats
  for select to authenticated using (public.is_chat_member(id));

drop policy if exists chat_members_select on public.chat_members;
create policy chat_members_select on public.chat_members
  for select to authenticated using (public.is_chat_member(chat_id));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages
  for select to authenticated using (public.is_chat_member(chat_id));

drop policy if exists user_blocks_select on public.user_blocks;
create policy user_blocks_select on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists content_reports_select on public.content_reports;
create policy content_reports_select on public.content_reports
  for select to authenticated using (reporter_id = (select auth.uid()) or public.is_admin());

revoke insert, update, delete, truncate on
  public.chats, public.chat_members, public.messages, public.user_blocks, public.content_reports
from anon, authenticated;
revoke select on
  public.chats, public.chat_members, public.messages, public.user_blocks, public.content_reports
from anon;

-- ---------------------------------------------------------------------------
-- RPC: чаты
-- ---------------------------------------------------------------------------

-- Открыть (или создать) личный чат с пользователем
create or replace function public.get_or_create_direct_chat(p_username text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_peer  uuid;
  v_key   text;
  v_chat  uuid;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Сначала заполните анкету профиля' using errcode = '42501';
  end if;

  select p.id into v_peer from public.profiles p
  where p.username = lower(ltrim(btrim(coalesce(p_username, '')), '@')) and p.onboarding_completed;
  if v_peer is null then
    raise exception 'Пользователь не найден' using errcode = 'P0002';
  end if;
  if v_peer = v_uid then
    raise exception 'Нельзя написать самому себе' using errcode = '22023';
  end if;

  v_key := least(v_uid::text, v_peer::text) || ':' || greatest(v_uid::text, v_peer::text);
  select c.id into v_chat from public.chats c where c.direct_key = v_key;

  if v_chat is not null then
    -- чат уже есть: вернуть его из архива
    update public.chat_members set is_archived = false
    where chat_id = v_chat and user_id = v_uid and is_archived;
    return v_chat;
  end if;

  if public.is_blocked_between(v_uid, v_peer) then
    raise exception 'Нельзя написать этому пользователю' using errcode = '42501';
  end if;
  if (select count(*) from public.chats c
       where c.created_by = v_uid and c.kind = 'direct' and c.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Слишком много новых чатов за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  insert into public.chats (kind, direct_key, created_by)
  values ('direct', v_key, v_uid)
  on conflict (direct_key) do nothing
  returning id into v_chat;

  if v_chat is null then
    -- параллельный запрос успел создать чат
    select c.id into v_chat from public.chats c where c.direct_key = v_key;
    return v_chat;
  end if;

  insert into public.chat_members (chat_id, user_id, role) values
    (v_chat, v_uid, 'member'),
    (v_chat, v_peer, 'member');
  return v_chat;
end;
$$;

create or replace function public.create_group_chat(p_title text, p_usernames text[] default '{}', p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_title  text := nullif(btrim(coalesce(p_title, '')), '');
  v_desc   text := nullif(btrim(coalesce(p_description, '')), '');
  v_chat   uuid;
  v_added  text[];
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Сначала заполните анкету профиля' using errcode = '42501';
  end if;
  if v_title is null or char_length(v_title) > 80 then
    raise exception 'Название группы — от 1 до 80 символов' using errcode = '22023';
  end if;
  if char_length(v_desc) > 500 then
    raise exception 'Описание — не длиннее 500 символов' using errcode = '22023';
  end if;
  if (select count(*) from public.chats c
       where c.created_by = v_uid and c.kind = 'group' and c.created_at > now() - interval '1 day') >= 10 then
    raise exception 'Слишком много новых групп за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  insert into public.chats (kind, title, description, created_by)
  values ('group', v_title, v_desc, v_uid)
  returning id into v_chat;
  insert into public.chat_members (chat_id, user_id, role) values (v_chat, v_uid, 'owner');

  perform public.post_system_message(v_chat, v_uid, 'создал(а) группу «' || v_title || '»');
  v_added := public.add_members_internal(v_chat, v_uid, p_usernames);
  if cardinality(v_added) > 0 then
    perform public.post_system_message(v_chat, v_uid, 'добавил(а): ' || array_to_string(v_added, ', '));
  end if;
  update public.chat_members set last_read_at = clock_timestamp() where chat_id = v_chat and user_id = v_uid;
  return v_chat;
end;
$$;

-- Список моих чатов с последним сообщением и числом непрочитанных
create or replace function public.get_my_chats()
returns jsonb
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

  return coalesce((
    select jsonb_agg(x.j order by x.is_pinned desc, x.sort_at desc)
    from (
      select
        cm.is_pinned,
        coalesce(c.last_message_at, c.created_at) as sort_at,
        jsonb_build_object(
          'id', c.id,
          'kind', c.kind,
          'title', c.title,
          'is_muted', cm.is_muted,
          'is_pinned', cm.is_pinned,
          'is_archived', cm.is_archived,
          'last_message_at', c.last_message_at,
          'created_at', c.created_at,
          'members_count', case when c.kind = 'group' then (
            select count(*) from public.chat_members o where o.chat_id = c.id and o.left_at is null
          ) end,
          'peer', case when c.kind = 'direct' then (
            select public.user_card(o.user_id) from public.chat_members o
            where o.chat_id = c.id and o.user_id <> v_uid limit 1
          ) end,
          'last_message', (
            select jsonb_build_object(
              'id', m.id,
              'kind', m.kind,
              'sender_id', m.sender_id,
              'body', case when m.deleted_at is null then left(m.body, 140) end,
              'attachment_name', case when m.deleted_at is null then m.attachment->>'name' end,
              'deleted', m.deleted_at is not null,
              'created_at', m.created_at
            )
            from public.messages m where m.chat_id = c.id
            order by m.created_at desc limit 1
          ),
          'unread', (
            select count(*) from public.messages m
            where m.chat_id = c.id and m.created_at > cm.last_read_at
              and m.sender_id is distinct from v_uid and m.deleted_at is null and m.kind <> 'system'
          )
        ) as j
      from public.chat_members cm
      join public.chats c on c.id = cm.chat_id
      where cm.user_id = v_uid and cm.left_at is null
        and (c.kind = 'group' or c.last_message_at is not null or c.created_by = v_uid)
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.get_chat(p_chat_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  c       public.chats%rowtype;
  me      public.chat_members%rowtype;
  v_peer  uuid;
  v_i_blocked boolean := false;
  v_blocked_me boolean := false;
begin
  select * into me from public.chat_members cm
  where cm.chat_id = p_chat_id and cm.user_id = v_uid and cm.left_at is null;
  if v_uid is null or not found then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  select * into c from public.chats where id = p_chat_id;

  if c.kind = 'direct' then
    select cm.user_id into v_peer from public.chat_members cm where cm.chat_id = c.id and cm.user_id <> v_uid;
    if v_peer is not null then
      v_i_blocked  := exists (select 1 from public.user_blocks b where b.blocker_id = v_uid and b.blocked_id = v_peer);
      v_blocked_me := exists (select 1 from public.user_blocks b where b.blocker_id = v_peer and b.blocked_id = v_uid);
    end if;
  end if;

  return jsonb_build_object(
    'id', c.id,
    'kind', c.kind,
    'title', c.title,
    'description', c.description,
    'created_at', c.created_at,
    'my_role', me.role,
    'is_muted', me.is_muted,
    'is_pinned', me.is_pinned,
    'is_archived', me.is_archived,
    'last_read_at', me.last_read_at,
    'peer_id', v_peer,
    'i_blocked', v_i_blocked,
    'blocked_me', v_blocked_me,
    'can_send', case when c.kind = 'direct' then v_peer is not null and not v_i_blocked and not v_blocked_me else true end,
    'members', coalesce((
      select jsonb_agg(
        public.user_card(cm.user_id) || jsonb_build_object(
          'role', cm.role, 'last_read_at', cm.last_read_at, 'active', cm.left_at is null
        )
        order by cm.left_at nulls first,
                 case cm.role when 'owner' then 0 when 'admin' then 1 else 2 end,
                 cm.joined_at
      )
      from public.chat_members cm
      join public.profiles p on p.id = cm.user_id
      where cm.chat_id = c.id
    ), '[]'::jsonb),
    'pinned', coalesce((
      select jsonb_agg(public.message_json(m) order by m.created_at desc)
      from public.messages m
      where m.chat_id = c.id and m.is_pinned and m.deleted_at is null
    ), '[]'::jsonb)
  );
end;
$$;

-- Сообщения чата, от новых к старым; p_before — курсор для подгрузки истории
create or replace function public.get_messages(p_chat_id uuid, p_before timestamptz default null, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if auth.uid() is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  return coalesce((
    select jsonb_agg(public.message_json(m) order by m.created_at desc, m.id desc)
    from public.messages m
    join (
      select mm.id from public.messages mm
      where mm.chat_id = p_chat_id and (p_before is null or mm.created_at < p_before)
      order by mm.created_at desc, mm.id desc
      limit v_limit
    ) page on page.id = m.id
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: сообщения
-- ---------------------------------------------------------------------------
create or replace function public.send_message(
  p_chat_id    uuid,
  p_body       text default null,
  p_reply_to   uuid default null,
  p_attachment jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  c       public.chats%rowtype;
  v_body  text := nullif(btrim(coalesce(p_body, '')), '');
  v_peer  uuid;
  v_att   jsonb;
  v_kind  text := 'text';
  v_path  text;
  o       storage.objects%rowtype;
  v_mime  text;
  v_name  text;
  v_dur   integer;
  m       public.messages%rowtype;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into c from public.chats where id = p_chat_id;
  if not found or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;

  if c.kind = 'direct' then
    select cm.user_id into v_peer from public.chat_members cm where cm.chat_id = c.id and cm.user_id <> v_uid;
    if v_peer is null then
      raise exception 'Собеседник удалил аккаунт' using errcode = 'P0002';
    end if;
    if public.is_blocked_between(v_uid, v_peer) then
      raise exception 'Нельзя отправить сообщение: переписка ограничена' using errcode = '42501';
    end if;
  end if;

  if char_length(v_body) > 4000 then
    raise exception 'Сообщение — не длиннее 4000 символов' using errcode = '22023';
  end if;
  if (select count(*) from public.messages mm
       where mm.sender_id = v_uid and mm.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Слишком много сообщений подряд. Подождите минуту.' using errcode = 'P0001';
  end if;
  if p_reply_to is not null and not exists (
    select 1 from public.messages r where r.id = p_reply_to and r.chat_id = c.id
  ) then
    raise exception 'Сообщение для ответа не найдено' using errcode = 'P0002';
  end if;

  if p_attachment is not null and jsonb_typeof(p_attachment) = 'object' then
    v_path := p_attachment->>'path';
    if v_path is null
       or split_part(v_path, '/', 1) <> c.id::text
       or split_part(v_path, '/', 2) <> v_uid::text
       or split_part(v_path, '/', 4) <> ''
       or position('..' in v_path) > 0 then
      raise exception 'Некорректный файл' using errcode = '22023';
    end if;
    select * into o from storage.objects so where so.bucket_id = 'chat-files' and so.name = v_path;
    if not found or o.owner_id is distinct from v_uid::text then
      raise exception 'Файл не найден — загрузите его заново' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.messages mm where mm.attachment->>'path' = v_path) then
      raise exception 'Этот файл уже отправлен' using errcode = '23505';
    end if;

    v_mime := lower(coalesce(o.metadata->>'mimetype', 'application/octet-stream'));
    v_name := left(coalesce(nullif(btrim(p_attachment->>'name'), ''), 'Файл'), 200);
    v_kind := case
      when v_mime like 'image/%' then 'image'
      when v_mime like 'audio/%' then 'voice'
      else 'file'
    end;
    if v_kind = 'voice' and coalesce(p_attachment->>'duration_ms', '') ~ '^\d{1,7}$' then
      v_dur := least((p_attachment->>'duration_ms')::integer, 600000);
    end if;
    v_att := jsonb_strip_nulls(jsonb_build_object(
      'path', v_path,
      'name', v_name,
      'size', (o.metadata->>'size')::bigint,
      'mime', v_mime,
      'duration_ms', v_dur
    ));
  end if;

  if v_body is null and v_att is null then
    raise exception 'Пустое сообщение' using errcode = '22023';
  end if;

  insert into public.messages (chat_id, sender_id, kind, body, reply_to_id, attachment, created_at)
  values (c.id, v_uid, v_kind, v_body, p_reply_to, v_att, clock_timestamp())
  returning * into m;

  update public.chats set last_message_at = m.created_at where id = c.id;
  update public.chat_members
    set last_read_at = greatest(last_read_at, m.created_at), is_archived = false
  where chat_id = c.id and user_id = v_uid;
  -- новое сообщение возвращает чат из архива у собеседников (кроме тех, кто отключил уведомления)
  update public.chat_members set is_archived = false
  where chat_id = c.id and left_at is null and is_archived and not is_muted and user_id <> v_uid;

  return public.message_json(m);
end;
$$;

create or replace function public.edit_message(p_message_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  m      public.messages%rowtype;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  select * into m from public.messages where id = p_message_id for update;
  if v_uid is null or not found or not public.is_chat_member(m.chat_id) then
    raise exception 'Сообщение не найдено' using errcode = 'P0002';
  end if;
  if m.sender_id is distinct from v_uid then
    raise exception 'Изменить можно только своё сообщение' using errcode = '42501';
  end if;
  if m.deleted_at is not null or m.kind in ('system', 'voice') then
    raise exception 'Это сообщение нельзя изменить' using errcode = '22023';
  end if;
  if m.created_at < now() - interval '48 hours' then
    raise exception 'Сообщение можно изменить в течение 48 часов' using errcode = '22023';
  end if;
  if v_body is null and m.attachment is null then
    raise exception 'Текст не может быть пустым' using errcode = '22023';
  end if;
  if char_length(v_body) > 4000 then
    raise exception 'Сообщение — не длиннее 4000 символов' using errcode = '22023';
  end if;
  if v_body is not distinct from m.body then
    return public.message_json(m);
  end if;

  update public.messages set body = v_body, edited_at = now()
  where id = m.id returning * into m;
  return public.message_json(m);
end;
$$;

-- Удаление для всех. Возвращает путь файла, если удалял автор (клиент удалит файл из Storage).
create or replace function public.delete_message(p_message_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  m       public.messages%rowtype;
  v_role  text;
  v_path  text;
begin
  select * into m from public.messages where id = p_message_id for update;
  if v_uid is null or not found or not public.is_chat_member(m.chat_id) then
    raise exception 'Сообщение не найдено' using errcode = 'P0002';
  end if;
  if m.deleted_at is not null then
    return null;
  end if;
  if m.kind = 'system' then
    raise exception 'Служебное сообщение нельзя удалить' using errcode = '22023';
  end if;
  v_role := public.chat_role(m.chat_id, v_uid);
  if m.sender_id is distinct from v_uid and not (
    v_role in ('owner', 'admin') and (select c.kind from public.chats c where c.id = m.chat_id) = 'group'
  ) then
    raise exception 'Удалить можно только своё сообщение' using errcode = '42501';
  end if;

  v_path := case when m.sender_id = v_uid then m.attachment->>'path' end;
  update public.messages
    set deleted_at = now(), body = null, attachment = null, reactions = '{}'::jsonb, is_pinned = false
  where id = m.id;
  return v_path;
end;
$$;

create or replace function public.toggle_reaction(p_message_id uuid, p_emoji text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  m       public.messages%rowtype;
  v_me    jsonb := to_jsonb(auth.uid()::text);
  v_list  jsonb;
  v_new   jsonb;
begin
  if p_emoji is null or not (p_emoji = any (array['👍','❤️','😂','😮','😢','🔥','👏','🎉','✅','🙏'])) then
    raise exception 'Недопустимая реакция' using errcode = '22023';
  end if;
  select * into m from public.messages where id = p_message_id for update;
  if v_uid is null or not found or not public.is_chat_member(m.chat_id) then
    raise exception 'Сообщение не найдено' using errcode = 'P0002';
  end if;
  if m.deleted_at is not null or m.kind = 'system' then
    raise exception 'На это сообщение нельзя реагировать' using errcode = '22023';
  end if;

  v_list := coalesce(m.reactions->p_emoji, '[]'::jsonb);
  if v_list @> jsonb_build_array(v_me) then
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_list
    from jsonb_array_elements(v_list) e where e <> v_me;
  else
    v_list := v_list || jsonb_build_array(v_me);
  end if;

  v_new := case when jsonb_array_length(v_list) = 0
    then m.reactions - p_emoji
    else jsonb_set(m.reactions, array[p_emoji], v_list, true) end;

  update public.messages set reactions = v_new where id = m.id;
  return v_new;
end;
$$;

create or replace function public.pin_message(p_message_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  m      public.messages%rowtype;
  v_kind text;
begin
  select * into m from public.messages where id = p_message_id for update;
  if v_uid is null or not found or not public.is_chat_member(m.chat_id) then
    raise exception 'Сообщение не найдено' using errcode = 'P0002';
  end if;
  select c.kind into v_kind from public.chats c where c.id = m.chat_id;
  if v_kind = 'group' and public.chat_role(m.chat_id, v_uid) not in ('owner', 'admin') then
    raise exception 'Закреплять сообщения в группе могут только администраторы' using errcode = '42501';
  end if;
  if m.deleted_at is not null or m.kind = 'system' then
    raise exception 'Это сообщение нельзя закрепить' using errcode = '22023';
  end if;
  if coalesce(p_pinned, false) and not m.is_pinned and (
    select count(*) from public.messages mm where mm.chat_id = m.chat_id and mm.is_pinned
  ) >= 10 then
    raise exception 'Можно закрепить не больше 10 сообщений' using errcode = '22023';
  end if;
  update public.messages set is_pinned = coalesce(p_pinned, false) where id = m.id;
end;
$$;

create or replace function public.mark_chat_read(p_chat_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_last timestamptz;
begin
  if auth.uid() is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  select max(m.created_at) into v_last from public.messages m where m.chat_id = p_chat_id;
  if v_last is null then
    return;
  end if;
  -- обновляем, только если есть что отмечать: меньше лишних событий Realtime
  update public.chat_members set last_read_at = v_last
  where chat_id = p_chat_id and user_id = auth.uid() and last_read_at < v_last;
end;
$$;

create or replace function public.get_unread_total()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(count(*), 0)::integer
  from public.chat_members cm
  join public.messages m on m.chat_id = cm.chat_id
  where cm.user_id = auth.uid() and cm.left_at is null and not cm.is_muted
    and m.created_at > cm.last_read_at
    and m.sender_id is distinct from auth.uid()
    and m.deleted_at is null and m.kind <> 'system';
$$;

-- ---------------------------------------------------------------------------
-- RPC: настройки чата и управление группой
-- ---------------------------------------------------------------------------
create or replace function public.update_chat_settings(
  p_chat_id  uuid,
  p_muted    boolean default null,
  p_pinned   boolean default null,
  p_archived boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if coalesce(p_pinned, false) and (
    select count(*) from public.chat_members cm
    where cm.user_id = v_uid and cm.left_at is null and cm.is_pinned and cm.chat_id <> p_chat_id
  ) >= 10 then
    raise exception 'Можно закрепить не больше 10 чатов' using errcode = '22023';
  end if;
  update public.chat_members
    set is_muted    = coalesce(p_muted, is_muted),
        is_pinned   = coalesce(p_pinned, is_pinned),
        is_archived = coalesce(p_archived, is_archived)
  where chat_id = p_chat_id and user_id = v_uid;
end;
$$;

create or replace function public.update_group_chat(p_chat_id uuid, p_title text, p_description text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  c       public.chats%rowtype;
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_desc  text := nullif(btrim(coalesce(p_description, '')), '');
begin
  select * into c from public.chats where id = p_chat_id for update;
  if v_uid is null or not found or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if c.kind <> 'group' then
    raise exception 'Это не группа' using errcode = '22023';
  end if;
  if public.chat_role(c.id, v_uid) not in ('owner', 'admin') then
    raise exception 'Изменять группу могут только администраторы' using errcode = '42501';
  end if;
  if v_title is null or char_length(v_title) > 80 then
    raise exception 'Название группы — от 1 до 80 символов' using errcode = '22023';
  end if;
  if char_length(v_desc) > 500 then
    raise exception 'Описание — не длиннее 500 символов' using errcode = '22023';
  end if;

  update public.chats set title = v_title, description = v_desc where id = c.id;
  if v_title is distinct from c.title then
    perform public.post_system_message(c.id, v_uid, 'переименовал(а) группу в «' || v_title || '»');
  end if;
end;
$$;

create or replace function public.add_chat_members(p_chat_id uuid, p_usernames text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_kind  text;
  v_added text[];
begin
  select c.kind into v_kind from public.chats c where c.id = p_chat_id for update;
  if v_uid is null or v_kind is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if v_kind <> 'group' then
    raise exception 'Добавлять участников можно только в группу' using errcode = '22023';
  end if;
  if public.chat_role(p_chat_id, v_uid) not in ('owner', 'admin') then
    raise exception 'Добавлять участников могут только администраторы' using errcode = '42501';
  end if;

  v_added := public.add_members_internal(p_chat_id, v_uid, p_usernames);
  if cardinality(v_added) > 0 then
    perform public.post_system_message(p_chat_id, v_uid, 'добавил(а): ' || array_to_string(v_added, ', '));
  end if;
  return cardinality(v_added);
end;
$$;

create or replace function public.remove_chat_member(p_chat_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_kind    text;
  v_my_role text;
  v_role    text;
begin
  select c.kind into v_kind from public.chats c where c.id = p_chat_id for update;
  if v_uid is null or v_kind is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if v_kind <> 'group' then
    raise exception 'Это не группа' using errcode = '22023';
  end if;
  if p_user_id = v_uid then
    raise exception 'Чтобы выйти из группы, используйте «Покинуть группу»' using errcode = '22023';
  end if;
  v_my_role := public.chat_role(p_chat_id, v_uid);
  v_role := public.chat_role(p_chat_id, p_user_id);
  if v_role is null then
    raise exception 'Участник не найден' using errcode = 'P0002';
  end if;
  if v_my_role not in ('owner', 'admin') or v_role = 'owner' or (v_role = 'admin' and v_my_role <> 'owner') then
    raise exception 'Недостаточно прав, чтобы исключить этого участника' using errcode = '42501';
  end if;

  update public.chat_members set left_at = now(), role = 'member', is_pinned = false
  where chat_id = p_chat_id and user_id = p_user_id;
  perform public.post_system_message(p_chat_id, v_uid, 'исключил(а) ' || public.user_display_name(p_user_id));
end;
$$;

create or replace function public.leave_chat(p_chat_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_kind  text;
  v_role  text;
  v_next  uuid;
begin
  select c.kind into v_kind from public.chats c where c.id = p_chat_id for update;
  if v_uid is null or v_kind is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if v_kind <> 'group' then
    raise exception 'Из личного чата нельзя выйти — его можно архивировать' using errcode = '22023';
  end if;

  v_role := public.chat_role(p_chat_id, v_uid);
  perform public.post_system_message(p_chat_id, v_uid, 'покинул(а) группу');
  update public.chat_members set left_at = now(), role = 'member', is_pinned = false
  where chat_id = p_chat_id and user_id = v_uid;

  if v_role = 'owner' then
    -- владельцем становится самый «старый» администратор, иначе самый «старый» участник
    select cm.user_id into v_next from public.chat_members cm
    where cm.chat_id = p_chat_id and cm.left_at is null
    order by case cm.role when 'admin' then 0 else 1 end, cm.joined_at
    limit 1;
    if v_next is not null then
      update public.chat_members set role = 'owner' where chat_id = p_chat_id and user_id = v_next;
    end if;
  end if;
end;
$$;

create or replace function public.set_member_role(p_chat_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_chat_member(p_chat_id) then
    raise exception 'Чат не найден' using errcode = 'P0002';
  end if;
  if public.chat_role(p_chat_id, v_uid) is distinct from 'owner' then
    raise exception 'Назначать администраторов может только владелец группы' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member') then
    raise exception 'Недопустимая роль' using errcode = '22023';
  end if;
  if p_user_id = v_uid or public.chat_role(p_chat_id, p_user_id) is null then
    raise exception 'Участник не найден' using errcode = 'P0002';
  end if;
  update public.chat_members set role = p_role where chat_id = p_chat_id and user_id = p_user_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: чёрный список и жалобы
-- ---------------------------------------------------------------------------
create or replace function public.block_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = v_uid or not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'Пользователь не найден' using errcode = 'P0002';
  end if;
  if (select count(*) from public.user_blocks b where b.blocker_id = v_uid) >= 1000 then
    raise exception 'Чёрный список переполнен' using errcode = '22023';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (v_uid, p_user_id)
  on conflict do nothing;
end;
$$;

create or replace function public.unblock_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user_id;
end;
$$;

create or replace function public.get_my_blocks()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    public.user_card(b.blocked_id) || jsonb_build_object('blocked_at', b.created_at)
    order by b.created_at desc
  ), '[]'::jsonb)
  from public.user_blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid();
$$;

create or replace function public.report_content(
  p_target_type text,
  p_target_id   uuid,
  p_reason      text,
  p_details     text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_details  text := nullif(btrim(coalesce(p_details, '')), '');
  v_snapshot jsonb;
  m          public.messages%rowtype;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if p_reason not in ('spam', 'abuse', 'fraud', 'inappropriate', 'other') then
    raise exception 'Укажите причину жалобы' using errcode = '22023';
  end if;
  if char_length(v_details) > 1000 then
    raise exception 'Комментарий — не длиннее 1000 символов' using errcode = '22023';
  end if;
  if (select count(*) from public.content_reports r
       where r.reporter_id = v_uid and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Слишком много жалоб за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  if p_target_type = 'message' then
    select * into m from public.messages where id = p_target_id;
    if not found or not public.is_chat_member(m.chat_id) or m.kind = 'system' then
      raise exception 'Сообщение не найдено' using errcode = 'P0002';
    end if;
    if m.sender_id = v_uid then
      raise exception 'Нельзя пожаловаться на своё сообщение' using errcode = '22023';
    end if;
    v_snapshot := jsonb_build_object('chat_id', m.chat_id, 'sender_id', m.sender_id, 'kind', m.kind,
                                     'body', m.body, 'attachment', m.attachment, 'created_at', m.created_at);
  elsif p_target_type = 'user' then
    if p_target_id = v_uid or not exists (select 1 from public.profiles p where p.id = p_target_id) then
      raise exception 'Пользователь не найден' using errcode = 'P0002';
    end if;
    v_snapshot := public.user_card(p_target_id);
  elsif p_target_type = 'chat' then
    if not public.is_chat_member(p_target_id) then
      raise exception 'Чат не найден' using errcode = 'P0002';
    end if;
    v_snapshot := (select jsonb_build_object('kind', c.kind, 'title', c.title, 'description', c.description)
                   from public.chats c where c.id = p_target_id);
  else
    raise exception 'Недопустимый тип жалобы' using errcode = '22023';
  end if;

  begin
    insert into public.content_reports (reporter_id, target_type, target_id, reason, details, snapshot)
    values (v_uid, p_target_type, p_target_id, p_reason, v_details, v_snapshot);
  exception when unique_violation then
    raise exception 'Вы уже отправили жалобу на это' using errcode = '23505';
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: приватный бакет для файлов переписки
-- Путь: chat-files/<chat_id>/<user_id>/<uuid>.<ext>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-files', 'chat-files', false, 20971520,
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'application/pdf','text/plain','text/csv',
    'application/zip','application/x-zip-compressed',
    'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat_files_select_member" on storage.objects;
create policy "chat_files_select_member" on storage.objects
  for select to authenticated
  using (bucket_id = 'chat-files' and public.can_access_chat_folder((storage.foldername(name))[1]));

drop policy if exists "chat_files_insert_member" on storage.objects;
create policy "chat_files_insert_member" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-files'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and public.can_access_chat_folder((storage.foldername(name))[1])
  );

drop policy if exists "chat_files_delete_own" on storage.objects;
create policy "chat_files_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'chat-files' and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Realtime: новые/изменённые сообщения и отметки о прочтении.
-- Подписчик получает только строки, которые ему разрешает RLS.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_members') then
    alter publication supabase_realtime add table public.chat_members;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на функции
-- ---------------------------------------------------------------------------
revoke execute on function public.is_chat_member(uuid) from public, anon, authenticated;
revoke execute on function public.can_access_chat_folder(text) from public, anon, authenticated;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.chat_role(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.message_json(public.messages) from public, anon, authenticated;
revoke execute on function public.post_system_message(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.user_display_name(uuid) from public, anon, authenticated;
revoke execute on function public.add_members_internal(uuid, uuid, text[]) from public, anon, authenticated;
revoke execute on function public.get_or_create_direct_chat(text) from public, anon, authenticated;
revoke execute on function public.create_group_chat(text, text[], text) from public, anon, authenticated;
revoke execute on function public.get_my_chats() from public, anon, authenticated;
revoke execute on function public.get_chat(uuid) from public, anon, authenticated;
revoke execute on function public.get_messages(uuid, timestamptz, integer) from public, anon, authenticated;
revoke execute on function public.send_message(uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.edit_message(uuid, text) from public, anon, authenticated;
revoke execute on function public.delete_message(uuid) from public, anon, authenticated;
revoke execute on function public.toggle_reaction(uuid, text) from public, anon, authenticated;
revoke execute on function public.pin_message(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.mark_chat_read(uuid) from public, anon, authenticated;
revoke execute on function public.get_unread_total() from public, anon, authenticated;
revoke execute on function public.update_chat_settings(uuid, boolean, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.update_group_chat(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.add_chat_members(uuid, text[]) from public, anon, authenticated;
revoke execute on function public.remove_chat_member(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.leave_chat(uuid) from public, anon, authenticated;
revoke execute on function public.set_member_role(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.block_user(uuid) from public, anon, authenticated;
revoke execute on function public.unblock_user(uuid) from public, anon, authenticated;
revoke execute on function public.get_my_blocks() from public, anon, authenticated;
revoke execute on function public.report_content(text, uuid, text, text) from public, anon, authenticated;

-- RLS-помощники нужны роли authenticated (политики таблиц и Storage, Realtime)
grant execute on function public.is_chat_member(uuid) to authenticated;
grant execute on function public.can_access_chat_folder(text) to authenticated;

grant execute on function public.get_or_create_direct_chat(text) to authenticated;
grant execute on function public.create_group_chat(text, text[], text) to authenticated;
grant execute on function public.get_my_chats() to authenticated;
grant execute on function public.get_chat(uuid) to authenticated;
grant execute on function public.get_messages(uuid, timestamptz, integer) to authenticated;
grant execute on function public.send_message(uuid, text, uuid, jsonb) to authenticated;
grant execute on function public.edit_message(uuid, text) to authenticated;
grant execute on function public.delete_message(uuid) to authenticated;
grant execute on function public.toggle_reaction(uuid, text) to authenticated;
grant execute on function public.pin_message(uuid, boolean) to authenticated;
grant execute on function public.mark_chat_read(uuid) to authenticated;
grant execute on function public.get_unread_total() to authenticated;
grant execute on function public.update_chat_settings(uuid, boolean, boolean, boolean) to authenticated;
grant execute on function public.update_group_chat(uuid, text, text) to authenticated;
grant execute on function public.add_chat_members(uuid, text[]) to authenticated;
grant execute on function public.remove_chat_member(uuid, uuid) to authenticated;
grant execute on function public.leave_chat(uuid) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_my_blocks() to authenticated;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;
