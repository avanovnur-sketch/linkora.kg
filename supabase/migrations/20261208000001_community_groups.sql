-- =============================================================================
-- ЭТАП 10 (продолжение). Группы сообщества.
--
-- open   — вступает любой, публикации видны всем и попадают в общую ленту;
-- closed — вступление по заявке, публикации видят только участники.
-- Роли: owner (один), admin, member. Статусы: active, pending (заявка), banned.
-- Таблицы закрыты RLS без политик: всё — через функции ниже.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Таблицы
-- ---------------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  name        text not null check (char_length(name) between 3 and 80),
  description text not null default '' check (char_length(description) <= 2000),
  tags        text[] not null default '{}' check (cardinality(tags) <= 5),
  avatar_path text check (char_length(avatar_path) <= 200),
  cover_path  text check (char_length(cover_path) <= 200),
  visibility  text not null default 'open' check (visibility in ('open', 'closed')),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.group_members (
  group_id   uuid not null references public.groups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'admin', 'member')),
  status     text not null default 'active' check (status in ('active', 'pending', 'banned')),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

alter table public.posts add column group_id uuid references public.groups(id) on delete cascade;

create unique index groups_slug_idx          on public.groups (slug) where deleted_at is null;
create index groups_owner_idx                on public.groups (owner_id);
create index groups_tags_idx                 on public.groups using gin (tags);
create index group_members_user_idx          on public.group_members (user_id, status);
create index group_members_group_status_idx  on public.group_members (group_id, status, created_at);
create index posts_group_idx                 on public.posts (group_id, created_at desc) where deleted_at is null;

alter table public.groups        enable row level security;
alter table public.group_members enable row level security;

-- Жалобы: + группы
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('message', 'user', 'chat', 'post', 'comment', 'group'));

-- ---------------------------------------------------------------------------
-- Вспомогательные функции
-- ---------------------------------------------------------------------------

-- Положение пользователя в группе: owner / admin / member (если активен), pending, banned или null
create or replace function public.group_state(p_group_id uuid, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when m.status = 'active' then m.role else m.status end
  from public.group_members m
  where m.group_id = p_group_id and m.user_id = p_user_id;
$$;

create or replace function public.is_group_admin(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_group_id is not null and p_user_id is not null
     and coalesce(public.group_state(p_group_id, p_user_id) in ('owner', 'admin'), false);
$$;

-- Публикация вне группы или в открытой живой группе — видна всем и идёт в общую ленту
create or replace function public.is_public_group_post(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_group_id is null or exists (
    select 1 from public.groups g
    where g.id = p_group_id and g.deleted_at is null and g.visibility = 'open');
$$;

-- Может ли зритель видеть публикации группы
create or replace function public.can_view_group_posts(p_group_id uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_group_id is null or exists (
    select 1 from public.groups g
    where g.id = p_group_id and g.deleted_at is null
      and (g.visibility = 'open'
           or public.group_state(g.id, p_viewer) in ('owner', 'admin', 'member')
           or public.is_moderator(p_viewer)));
$$;

-- Краткая карточка группы для публикаций
create or replace function public.group_brief_json(p_group_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', g.id, 'slug', g.slug, 'name', g.name,
                            'avatar', g.avatar_path, 'visibility', g.visibility)
  from public.groups g where g.id = p_group_id;
$$;

create or replace function public.group_json(g public.groups, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id,
    'slug', g.slug,
    'name', g.name,
    'description', g.description,
    'tags', to_jsonb(g.tags),
    'avatar', g.avatar_path,
    'cover', g.cover_path,
    'visibility', g.visibility,
    'owner', public.user_card(g.owner_id),
    'created_at', g.created_at,
    'members_count', (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'active'),
    'posts_count', (select count(*) from public.posts p where p.group_id = g.id and p.deleted_at is null),
    'my_state', public.group_state(g.id, p_viewer),
    'pending_count', case when public.is_group_admin(g.id, p_viewer) then
      (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'pending') end,
    'can_post', p_viewer is not null and public.group_state(g.id, p_viewer) in ('owner', 'admin', 'member'),
    'can_view_posts', public.can_view_group_posts(g.id, p_viewer),
    'is_moderator', public.is_moderator(p_viewer)
  );
$$;

-- Живая группа или ошибка
create or replace function public.live_group(p_group_id uuid)
returns public.groups
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.groups%rowtype;
begin
  select * into g from public.groups where id = p_group_id;
  if not found or g.deleted_at is not null then
    raise exception 'Группа не найдена или удалена' using errcode = 'P0002';
  end if;
  return g;
end;
$$;

-- Проверка картинки группы: свой файл в бакете community или прежнее значение
create or replace function public.check_group_image(p_path text, p_old text, p_uid uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_path, '')), '');
begin
  if v is null or v is not distinct from p_old then
    return v;
  end if;
  if v !~ ('^' || p_uid::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$') then
    raise exception 'Некорректный файл изображения' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects so where so.bucket_id = 'community' and so.name = v) then
    raise exception 'Изображение не найдено — загрузите его ещё раз' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Группы: создание, правка, удаление, чтение
-- ---------------------------------------------------------------------------

-- p_group_id = null — новая группа. p_data: slug (только при создании), name, description,
-- tags[], avatar, cover, visibility (меняет только владелец)
create or replace function public.save_group(p_group_id uuid, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.require_member();
  v_old   public.groups%rowtype;
  v_slug  text := lower(btrim(coalesce(p_data->>'slug', '')));
  v_name  text := btrim(coalesce(p_data->>'name', ''));
  v_desc  text := btrim(coalesce(p_data->>'description', ''));
  v_vis   text := coalesce(nullif(p_data->>'visibility', ''), 'open');
  v_tags  text[] := '{}';
  v_avatar text;
  v_cover  text;
  v_item  text;
  v_id    uuid;
  v_result jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Некорректные данные группы' using errcode = '22023';
  end if;

  if p_group_id is not null then
    select * into v_old from public.groups where id = p_group_id for update;
    if not found or v_old.deleted_at is not null then
      raise exception 'Группа не найдена или удалена' using errcode = 'P0002';
    end if;
    if not public.is_group_admin(p_group_id, v_uid) then
      raise exception 'Изменять группу могут только её администраторы' using errcode = '42501';
    end if;
    v_slug := v_old.slug;
    if v_vis <> v_old.visibility and v_old.owner_id <> v_uid then
      raise exception 'Тип группы меняет только владелец' using errcode = '42501';
    end if;
  else
    if (select count(*) from public.groups g where g.owner_id = v_uid and g.deleted_at is null) >= 5 then
      raise exception 'Можно создать не больше 5 групп' using errcode = 'P0001';
    end if;
    if (select count(*) from public.groups g
         where g.owner_id = v_uid and g.created_at > now() - interval '1 day') >= 3 then
      raise exception 'Не больше 3 новых групп в сутки' using errcode = 'P0001';
    end if;
    if (select count(*) from public.group_members m
         where m.user_id = v_uid and m.status in ('active', 'pending')) >= 300 then
      raise exception 'Можно состоять не больше чем в 300 группах' using errcode = 'P0001';
    end if;
    if v_slug !~ '^[a-z0-9][a-z0-9-]{2,39}$' then
      raise exception 'Адрес группы — от 3 до 40 символов: латинские буквы, цифры и дефис' using errcode = '22023';
    end if;
    if exists (select 1 from public.groups g where g.slug = v_slug and g.deleted_at is null) then
      raise exception 'Адрес «%» уже занят', v_slug using errcode = '23505';
    end if;
  end if;

  if char_length(v_name) not between 3 and 80 then
    raise exception 'Название — от 3 до 80 символов' using errcode = '22023';
  end if;
  if char_length(v_desc) > 2000 then
    raise exception 'Описание — не длиннее 2000 символов' using errcode = '22023';
  end if;
  if v_vis not in ('open', 'closed') then
    raise exception 'Неизвестный тип группы' using errcode = '22023';
  end if;

  if p_data ? 'tags' then
    if jsonb_typeof(p_data->'tags') <> 'array' then
      raise exception 'Некорректный список тегов' using errcode = '22023';
    end if;
    select coalesce(array_agg(t order by o), '{}') into v_tags
    from (
      select distinct on (t) t, o
      from (
        select lower(btrim(ltrim(btrim(x), '#'))) as t, o
        from jsonb_array_elements_text(p_data->'tags') with ordinality as a(x, o)
      ) s
      where t <> ''
      order by t, o
    ) d;
  end if;
  if cardinality(v_tags) > 5 then
    raise exception 'Не больше 5 тегов' using errcode = '22023';
  end if;
  foreach v_item in array v_tags loop
    if v_item !~ '^[a-zа-яё0-9][a-zа-яё0-9+#._-]{0,29}$' then
      raise exception 'Тег «%» недопустим: буквы, цифры и + # . _ -, до 30 символов', v_item using errcode = '22023';
    end if;
  end loop;

  v_avatar := public.check_group_image(p_data->>'avatar', v_old.avatar_path, v_uid);
  v_cover  := public.check_group_image(p_data->>'cover', v_old.cover_path, v_uid);

  if p_group_id is null then
    insert into public.groups (slug, name, description, tags, avatar_path, cover_path, visibility, owner_id)
    values (v_slug, v_name, v_desc, v_tags, v_avatar, v_cover, v_vis, v_uid)
    returning id into v_id;
    insert into public.group_members (group_id, user_id, role, status) values (v_id, v_uid, 'owner', 'active');
  else
    update public.groups set
      name = v_name, description = v_desc, tags = v_tags, avatar_path = v_avatar, cover_path = v_cover,
      visibility = v_vis, updated_at = now()
    where id = p_group_id;
    -- Группа стала открытой — заявки одобряются
    if v_vis = 'open' and v_old.visibility = 'closed' then
      update public.group_members set status = 'active', created_at = now()
      where group_id = p_group_id and status = 'pending';
    end if;
    v_id := p_group_id;
  end if;

  select public.group_json(g, v_uid) into v_result from public.groups g where g.id = v_id;
  return v_result;
end;
$$;

-- Удаление: владелец или модератор. Владельцу возвращаются пути картинок своей папки.
create or replace function public.delete_group(p_group_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  g     public.groups%rowtype;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into g from public.groups where id = p_group_id for update;
  if not found or g.deleted_at is not null then
    raise exception 'Группа не найдена или удалена' using errcode = 'P0002';
  end if;
  if g.owner_id <> v_uid and not public.is_moderator(v_uid) then
    raise exception 'Удалить группу может только владелец' using errcode = '42501';
  end if;

  update public.groups set deleted_at = now(), avatar_path = null, cover_path = null where id = p_group_id;
  delete from public.group_members where group_id = p_group_id;

  return array(
    select x from unnest(array[g.avatar_path, g.cover_path]) x
    where x is not null and x like v_uid::text || '/%'
  );
end;
$$;

-- Каталог: all — все группы (поиск по названию, описанию и тегам), mine — мои и мои заявки
create or replace function public.get_groups(
  p_scope  text default 'all',
  p_search text default null,
  p_offset integer default 0,
  p_limit  integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 1000);
  v_q      text := nullif(btrim(coalesce(p_search, '')), '');
  v_result jsonb;
begin
  if p_scope not in ('all', 'mine') then
    raise exception 'Неизвестный список групп' using errcode = '22023';
  end if;
  if p_scope = 'mine' and v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if char_length(v_q) > 100 then
    v_q := left(v_q, 100);
  end if;

  with page as (
    select g.id,
           (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'active') as members,
           g.created_at
    from public.groups g
    where g.deleted_at is null
      and (p_scope <> 'mine' or exists (
            select 1 from public.group_members m
            where m.group_id = g.id and m.user_id = v_uid and m.status in ('active', 'pending')))
      and (v_q is null
           or g.name ilike '%' || v_q || '%'
           or g.description ilike '%' || v_q || '%'
           or g.tags @> array[lower(ltrim(v_q, '#'))])
    order by members desc, g.created_at desc
    offset v_offset
    limit v_limit
  )
  select coalesce(jsonb_agg(public.group_json(g, v_uid) order by pg.members desc, pg.created_at desc), '[]'::jsonb)
  into v_result
  from page pg join public.groups g on g.id = pg.id;
  return v_result;
end;
$$;

create or replace function public.get_group(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_result jsonb;
begin
  select public.group_json(g, v_uid) into v_result
  from public.groups g
  where g.slug = lower(btrim(coalesce(p_slug, ''))) and g.deleted_at is null;
  if v_result is null then
    raise exception 'Группа не найдена или удалена' using errcode = 'P0002';
  end if;
  return v_result;
end;
$$;

-- Лента группы (курсор по времени)
create or replace function public.get_group_feed(
  p_group_id uuid,
  p_kind     text default null,
  p_before   timestamptz default null,
  p_limit    integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_result jsonb;
begin
  perform public.live_group(p_group_id);
  if not public.can_view_group_posts(p_group_id, v_uid) then
    raise exception 'Публикации закрытой группы видят только её участники' using errcode = '42501';
  end if;
  if p_kind is not null and p_kind not in ('post', 'question', 'event', 'showcase') then
    raise exception 'Неизвестный вид публикации' using errcode = '22023';
  end if;

  with page as (
    select p.id, p.created_at from public.posts p
    where p.group_id = p_group_id and p.deleted_at is null
      and (p_kind is null or p.kind = p_kind)
      and not public.is_hidden_author(v_uid, p.author_id)
      and (p_before is null or p.created_at < p_before)
    order by p.created_at desc
    limit v_limit
  )
  select coalesce(jsonb_agg(public.post_json(p, v_uid) order by pg.created_at desc), '[]'::jsonb)
  into v_result
  from page pg join public.posts p on p.id = pg.id;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Участники
-- ---------------------------------------------------------------------------

-- Вступить (открытая) или подать заявку (закрытая)
create or replace function public.join_group(p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.require_member();
  g       public.groups%rowtype;
  v_state text;
  v_result jsonb;
begin
  g := public.live_group(p_group_id);
  v_state := public.group_state(p_group_id, v_uid);
  if v_state = 'banned' then
    raise exception 'Администраторы группы ограничили вам доступ' using errcode = '42501';
  end if;
  if v_state is null then
    if public.is_blocked_between(v_uid, g.owner_id) then
      raise exception 'Нельзя вступить в эту группу' using errcode = '42501';
    end if;
    if (select count(*) from public.group_members m
         where m.user_id = v_uid and m.status in ('active', 'pending')) >= 300 then
      raise exception 'Можно состоять не больше чем в 300 группах' using errcode = 'P0001';
    end if;
    insert into public.group_members (group_id, user_id, role, status)
    values (p_group_id, v_uid, 'member', case when g.visibility = 'open' then 'active' else 'pending' end);
  end if;

  select public.group_json(x, v_uid) into v_result from public.groups x where x.id = p_group_id;
  return v_result;
end;
$$;

-- Выйти или отозвать заявку. Владелец сначала передаёт группу.
create or replace function public.leave_group(p_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_state text;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  perform public.live_group(p_group_id);
  v_state := public.group_state(p_group_id, v_uid);
  if v_state = 'owner' then
    raise exception 'Владелец не может выйти — передайте группу другому участнику или удалите её' using errcode = '22023';
  end if;
  if v_state in ('admin', 'member', 'pending') then
    delete from public.group_members where group_id = p_group_id and user_id = v_uid;
  end if;

  select public.group_json(x, v_uid) into v_result from public.groups x where x.id = p_group_id;
  return v_result;
end;
$$;

-- Участники: active — всем, кто видит группу; pending и banned — только администраторам
create or replace function public.get_group_members(
  p_group_id uuid,
  p_status   text default 'active',
  p_offset   integer default 0,
  p_limit    integer default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
  v_result jsonb;
begin
  perform public.live_group(p_group_id);
  if p_status not in ('active', 'pending', 'banned') then
    raise exception 'Неизвестный список' using errcode = '22023';
  end if;
  if p_status = 'active' and not public.can_view_group_posts(p_group_id, v_uid) then
    raise exception 'Участников закрытой группы видят только её участники' using errcode = '42501';
  end if;
  if p_status <> 'active' and not public.is_group_admin(p_group_id, v_uid) and not public.is_moderator(v_uid) then
    raise exception 'Список доступен только администраторам группы' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(
           public.user_card(x.user_id) || jsonb_build_object('role', x.role, 'status', x.status, 'since', x.created_at)
           order by x.rank, x.created_at
         ), '[]'::jsonb)
  into v_result
  from (
    select m.user_id, m.role, m.status, m.created_at,
           case m.role when 'owner' then 0 when 'admin' then 1 else 2 end as rank
    from public.group_members m
    where m.group_id = p_group_id and m.status = p_status
      and not public.is_hidden_author(v_uid, m.user_id)
    order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, m.created_at
    offset v_offset
    limit v_limit
  ) x;
  return v_result;
end;
$$;

-- Действия администратора: approve, decline, remove, ban, unban, make_admin, remove_admin, transfer
create or replace function public.manage_group_member(p_group_id uuid, p_user_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  g        public.groups%rowtype;
  v_me     text;
  v_target text;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if p_action not in ('approve', 'decline', 'remove', 'ban', 'unban', 'make_admin', 'remove_admin', 'transfer') then
    raise exception 'Неизвестное действие' using errcode = '22023';
  end if;
  select * into g from public.groups where id = p_group_id for update;
  if not found or g.deleted_at is not null then
    raise exception 'Группа не найдена или удалена' using errcode = 'P0002';
  end if;
  v_me := public.group_state(p_group_id, v_uid);
  if v_me is distinct from 'owner' and v_me is distinct from 'admin' then
    raise exception 'Только для администраторов группы' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = v_uid then
    raise exception 'Нельзя применить это к себе' using errcode = '22023';
  end if;
  v_target := public.group_state(p_group_id, p_user_id);

  if p_action in ('make_admin', 'remove_admin', 'transfer') and v_me <> 'owner' then
    raise exception 'Это может сделать только владелец группы' using errcode = '42501';
  end if;
  if v_target = 'owner' then
    raise exception 'Нельзя изменить владельца группы' using errcode = '42501';
  end if;
  if v_target = 'admin' and v_me <> 'owner' then
    raise exception 'Администратора может изменить только владелец' using errcode = '42501';
  end if;

  if p_action = 'approve' then
    if v_target is distinct from 'pending' then
      raise exception 'Заявка не найдена' using errcode = 'P0002';
    end if;
    update public.group_members set status = 'active', created_at = now()
    where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'decline' then
    if v_target is distinct from 'pending' then
      raise exception 'Заявка не найдена' using errcode = 'P0002';
    end if;
    delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'remove' then
    if v_target is null or v_target in ('pending', 'banned') then
      raise exception 'Участник не найден' using errcode = 'P0002';
    end if;
    delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'ban' then
    if v_target = 'banned' then
      raise exception 'Пользователь уже заблокирован в группе' using errcode = '22023';
    end if;
    if v_target is null and not exists (select 1 from public.profiles pr where pr.id = p_user_id) then
      raise exception 'Пользователь не найден' using errcode = 'P0002';
    end if;
    insert into public.group_members (group_id, user_id, role, status)
    values (p_group_id, p_user_id, 'member', 'banned')
    on conflict (group_id, user_id) do update set role = 'member', status = 'banned', created_at = now();
  elsif p_action = 'unban' then
    if v_target is distinct from 'banned' then
      raise exception 'Пользователь не заблокирован' using errcode = 'P0002';
    end if;
    delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'make_admin' then
    if v_target is distinct from 'member' then
      raise exception 'Администратором можно сделать только участника' using errcode = '22023';
    end if;
    if (select count(*) from public.group_members m
         where m.group_id = p_group_id and m.role = 'admin' and m.status = 'active') >= 20 then
      raise exception 'Не больше 20 администраторов' using errcode = 'P0001';
    end if;
    update public.group_members set role = 'admin' where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'remove_admin' then
    if v_target is distinct from 'admin' then
      raise exception 'Пользователь не администратор' using errcode = '22023';
    end if;
    update public.group_members set role = 'member' where group_id = p_group_id and user_id = p_user_id;
  elsif p_action = 'transfer' then
    if v_target is null or v_target not in ('admin', 'member') then
      raise exception 'Передать группу можно только участнику' using errcode = '22023';
    end if;
    if (select count(*) from public.groups x where x.owner_id = p_user_id and x.deleted_at is null) >= 5 then
      raise exception 'У этого пользователя уже 5 групп' using errcode = 'P0001';
    end if;
    update public.group_members set role = 'owner' where group_id = p_group_id and user_id = p_user_id;
    update public.group_members set role = 'admin' where group_id = p_group_id and user_id = v_uid;
    update public.groups set owner_id = p_user_id, updated_at = now() where id = p_group_id;
  end if;

  select public.group_json(x, v_uid) into v_result from public.groups x where x.id = p_group_id;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Публикации и комментарии с учётом групп (переопределение функций этапа 10)
-- ---------------------------------------------------------------------------

create or replace function public.post_core_json(p public.posts, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'kind', p.kind,
    'author', public.user_card(p.author_id),
    'title', p.title,
    'body', p.body,
    'images', to_jsonb(p.images),
    'link_url', p.link_url,
    'repo_url', p.repo_url,
    'tags', to_jsonb(p.tags),
    'created_at', p.created_at,
    'edited_at', p.edited_at,
    'reactions_count', p.reactions_count,
    'comments_count', p.comments_count,
    'reposts_count', p.reposts_count,
    'reactions', coalesce((
      select jsonb_object_agg(x.reaction, x.n)
      from (select r.reaction, count(*) as n from public.post_reactions r where r.post_id = p.id group by r.reaction) x
    ), '{}'::jsonb),
    'my_reaction', (select r.reaction from public.post_reactions r where r.post_id = p.id and r.user_id = p_viewer),
    'bookmarked', p_viewer is not null and exists (
      select 1 from public.post_bookmarks b where b.post_id = p.id and b.user_id = p_viewer),
    'is_mine', p_viewer is not null and p.author_id = p_viewer,
    'group', case when p.group_id is not null then public.group_brief_json(p.group_id) end,
    'can_moderate', p_viewer is not null and (public.is_moderator(p_viewer) or public.is_group_admin(p.group_id, p_viewer)),
    'accepted_comment_id', p.accepted_comment_id,
    'poll', case when p.poll_options is not null then jsonb_build_object(
      'options', to_jsonb(p.poll_options),
      'counts', (
        select jsonb_agg(coalesce(c.n, 0) order by i.idx)
        from generate_subscripts(p.poll_options, 1) as i(idx)
        left join (
          select v.option_idx, count(*) as n from public.poll_votes v where v.post_id = p.id group by v.option_idx
        ) c on c.option_idx = i.idx - 1
      ),
      'total', (select count(*) from public.poll_votes v where v.post_id = p.id),
      'my_vote', (select v.option_idx from public.poll_votes v where v.post_id = p.id and v.user_id = p_viewer),
      'ends_at', p.poll_ends_at,
      'closed', p.poll_ends_at is not null and p.poll_ends_at <= now()
    ) end,
    'event', case when p.kind = 'event' then jsonb_build_object(
      'type', p.event_type,
      'starts_at', p.event_starts_at,
      'ends_at', p.event_ends_at,
      'online', p.event_online,
      'location', p.event_location,
      'url', p.event_url,
      'going_count', (select count(*) from public.event_attendees a where a.post_id = p.id),
      'i_going', p_viewer is not null and exists (
        select 1 from public.event_attendees a where a.post_id = p.id and a.user_id = p_viewer),
      'finished', coalesce(p.event_ends_at, p.event_starts_at) < now()
    ) end
  );
$$;

create or replace function public.post_json(p public.posts, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.post_core_json(p, p_viewer) || jsonb_build_object(
    'repost_of', case when p.repost_of_id is not null then (
      select case
        when o.deleted_at is not null or public.is_hidden_author(p_viewer, o.author_id)
             or not public.can_view_group_posts(o.group_id, p_viewer)
          then jsonb_build_object('id', o.id, 'unavailable', true)
        else public.post_core_json(o, p_viewer)
      end
      from public.posts o where o.id = p.repost_of_id
    ) end
  );
$$;

create or replace function public.visible_post(p_post_id uuid, p_viewer uuid)
returns public.posts
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.posts%rowtype;
begin
  select * into p from public.posts where id = p_post_id;
  if not found or p.deleted_at is not null or public.is_hidden_author(p_viewer, p.author_id)
     or not public.can_view_group_posts(p.group_id, p_viewer) then
    raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
  end if;
  return p;
end;
$$;

create or replace function public.save_post(p_post_id uuid, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.require_member();
  v_old       public.posts%rowtype;
  v_orig      public.posts%rowtype;
  v_kind      text;
  v_title     text := nullif(btrim(coalesce(p_data->>'title', '')), '');
  v_body      text := btrim(coalesce(p_data->>'body', ''));
  v_images    text[] := '{}';
  v_link      text := nullif(btrim(coalesce(p_data->>'link_url', '')), '');
  v_repo      text := nullif(btrim(coalesce(p_data->>'repo_url', '')), '');
  v_tags      text[] := '{}';
  v_poll      text[];
  v_poll_ends timestamptz;
  v_repost    uuid;
  v_group     uuid;
  v_ev_type   text;
  v_ev_start  timestamptz;
  v_ev_end    timestamptz;
  v_ev_online boolean := false;
  v_ev_loc    text;
  v_ev_url    text;
  v_item      text;
  v_id        uuid;
  v_result    jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Некорректные данные публикации' using errcode = '22023';
  end if;

  if p_post_id is not null then
    select * into v_old from public.posts where id = p_post_id for update;
    if not found or v_old.deleted_at is not null then
      raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
    end if;
    if v_old.author_id <> v_uid then
      raise exception 'Изменять можно только свои публикации' using errcode = '42501';
    end if;
    if not public.can_view_group_posts(v_old.group_id, v_uid) then
      raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
    end if;
    v_kind := v_old.kind;
    v_repost := v_old.repost_of_id;
    v_group := v_old.group_id;
  else
    v_kind := coalesce(nullif(p_data->>'kind', ''), 'post');
    if v_kind not in ('post', 'question', 'event', 'showcase') then
      raise exception 'Неизвестный вид публикации' using errcode = '22023';
    end if;
    if (select count(*) from public.posts p
         where p.author_id = v_uid and p.created_at > now() - interval '1 day') >= 20 then
      raise exception 'Не больше 20 публикаций в сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
    v_repost := nullif(p_data->>'repost_of', '')::uuid;
    v_group := nullif(p_data->>'group_id', '')::uuid;
    if v_group is not null then
      perform public.live_group(v_group);
      if coalesce(public.group_state(v_group, v_uid) not in ('owner', 'admin', 'member'), true) then
        raise exception 'Публиковать в группе могут только её участники' using errcode = '42501';
      end if;
      if v_repost is not null then
        raise exception 'Репост можно сделать только в общую ленту' using errcode = '22023';
      end if;
    end if;
  end if;

  if char_length(v_body) > 5000 then
    raise exception 'Текст — не длиннее 5000 символов' using errcode = '22023';
  end if;

  -- Репост: только комментарий к чужой публикации
  if v_repost is not null then
    if v_kind <> 'post' then
      raise exception 'Репост возможен только как обычная публикация' using errcode = '22023';
    end if;
    if p_post_id is null then
      v_orig := public.visible_post(v_repost, v_uid);
      if v_orig.repost_of_id is not null then
        v_repost := v_orig.repost_of_id;
        v_orig := public.visible_post(v_repost, v_uid);
      end if;
      if v_orig.author_id = v_uid then
        raise exception 'Нельзя сделать репост своей публикации' using errcode = '22023';
      end if;
      if not public.is_public_group_post(v_orig.group_id) then
        raise exception 'Публикации закрытой группы нельзя репостить' using errcode = '42501';
      end if;
      if exists (select 1 from public.posts r
                 where r.author_id = v_uid and r.repost_of_id = v_repost and r.deleted_at is null) then
        raise exception 'Вы уже поделились этой публикацией' using errcode = '23505';
      end if;
    end if;
    v_title := null; v_link := null; v_repo := null;
  else
    -- Фото: только свои загруженные файлы из бакета community
    if p_data ? 'images' then
      if jsonb_typeof(p_data->'images') <> 'array' then
        raise exception 'Некорректный список фото' using errcode = '22023';
      end if;
      select coalesce(array_agg(x order by o), '{}') into v_images
      from jsonb_array_elements_text(p_data->'images') with ordinality as t(x, o);
    end if;
    if cardinality(v_images) > 6 then
      raise exception 'Не больше 6 фото' using errcode = '22023';
    end if;
    if (select count(distinct x) from unnest(v_images) x) <> cardinality(v_images) then
      raise exception 'Фото повторяются' using errcode = '22023';
    end if;
    foreach v_item in array v_images loop
      if v_item !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$') then
        raise exception 'Некорректный файл изображения' using errcode = '22023';
      end if;
      if not exists (select 1 from storage.objects so where so.bucket_id = 'community' and so.name = v_item) then
        raise exception 'Фото не найдено — загрузите его ещё раз' using errcode = 'P0002';
      end if;
    end loop;

    -- Ссылки
    if v_link is not null and (v_link !~* '^https?://\S+$' or char_length(v_link) > 500) then
      raise exception 'Ссылка должна начинаться с http:// или https://' using errcode = '22023';
    end if;
    if v_repo is not null and (v_repo !~* '^https?://\S+$' or char_length(v_repo) > 500) then
      raise exception 'Ссылка на репозиторий должна начинаться с http:// или https://' using errcode = '22023';
    end if;

    -- Теги: строчные, без #, до 5 штук
    if p_data ? 'tags' then
      if jsonb_typeof(p_data->'tags') <> 'array' then
        raise exception 'Некорректный список тегов' using errcode = '22023';
      end if;
      select coalesce(array_agg(t order by o), '{}') into v_tags
      from (
        select distinct on (t) t, o
        from (
          select lower(btrim(ltrim(btrim(x), '#'))) as t, o
          from jsonb_array_elements_text(p_data->'tags') with ordinality as a(x, o)
        ) s
        where t <> ''
        order by t, o
      ) d;
    end if;
    if cardinality(v_tags) > 5 then
      raise exception 'Не больше 5 тегов' using errcode = '22023';
    end if;
    foreach v_item in array v_tags loop
      if v_item !~ '^[a-zа-яё0-9][a-zа-яё0-9+#._-]{0,29}$' then
        raise exception 'Тег «%» недопустим: буквы, цифры и + # . _ -, до 30 символов', v_item using errcode = '22023';
      end if;
    end loop;

    if v_kind = 'post' then
      v_title := null;
      v_repo := null;
      -- Опрос
      if jsonb_typeof(p_data->'poll_options') = 'array' and jsonb_array_length(p_data->'poll_options') > 0 then
        select array_agg(btrim(x) order by o) into v_poll
        from jsonb_array_elements_text(p_data->'poll_options') with ordinality as t(x, o);
        if cardinality(v_poll) not between 2 and 10 then
          raise exception 'В опросе — от 2 до 10 вариантов' using errcode = '22023';
        end if;
        if exists (select 1 from unnest(v_poll) x where char_length(x) not between 1 and 100) then
          raise exception 'Вариант ответа — от 1 до 100 символов' using errcode = '22023';
        end if;
        if (select count(distinct lower(x)) from unnest(v_poll) x) <> cardinality(v_poll) then
          raise exception 'Варианты ответа повторяются' using errcode = '22023';
        end if;
        v_poll_ends := nullif(p_data->>'poll_ends_at', '')::timestamptz;
        if v_poll_ends is not null
           and v_poll_ends is distinct from v_old.poll_ends_at
           and (v_poll_ends <= now() or v_poll_ends > now() + interval '30 days') then
          raise exception 'Окончание опроса — в ближайшие 30 дней' using errcode = '22023';
        end if;
      end if;
      if p_post_id is not null
         and (v_poll is distinct from v_old.poll_options)
         and exists (select 1 from public.poll_votes v where v.post_id = p_post_id) then
        raise exception 'Нельзя изменить опрос, в котором уже голосовали' using errcode = '22023';
      end if;
      if v_body = '' and cardinality(v_images) = 0 and v_poll is null and v_link is null then
        raise exception 'Публикация пустая — добавьте текст, фото, ссылку или опрос' using errcode = '22023';
      end if;
    else
      if v_title is null or char_length(v_title) not between 3 and 150 then
        raise exception 'Заголовок — от 3 до 150 символов' using errcode = '22023';
      end if;

      if v_kind = 'event' then
        v_ev_type := p_data->>'event_type';
        if v_ev_type is null or v_ev_type not in ('meetup', 'conference', 'webinar', 'hackathon', 'contest', 'other') then
          raise exception 'Укажите тип события' using errcode = '22023';
        end if;
        v_ev_start := nullif(p_data->>'event_starts_at', '')::timestamptz;
        if v_ev_start is null then
          raise exception 'Укажите дату и время начала' using errcode = '22023';
        end if;
        if v_ev_start is distinct from v_old.event_starts_at and v_ev_start < now() then
          raise exception 'Дата начала уже прошла' using errcode = '22023';
        end if;
        if v_ev_start > now() + interval '2 years' then
          raise exception 'Дата начала — не позже чем через 2 года' using errcode = '22023';
        end if;
        v_ev_end := nullif(p_data->>'event_ends_at', '')::timestamptz;
        if v_ev_end is not null and (v_ev_end < v_ev_start or v_ev_end > v_ev_start + interval '60 days') then
          raise exception 'Окончание — после начала и не дольше 60 дней' using errcode = '22023';
        end if;
        v_ev_online := coalesce((p_data->>'event_online')::boolean, false);
        v_ev_loc := nullif(btrim(coalesce(p_data->>'event_location', '')), '');
        if not v_ev_online and v_ev_loc is null then
          raise exception 'Укажите место проведения или отметьте «Онлайн»' using errcode = '22023';
        end if;
        if char_length(v_ev_loc) > 200 then
          raise exception 'Место — не длиннее 200 символов' using errcode = '22023';
        end if;
        v_ev_url := nullif(btrim(coalesce(p_data->>'event_url', '')), '');
        if v_ev_url is not null and (v_ev_url !~* '^https?://\S+$' or char_length(v_ev_url) > 500) then
          raise exception 'Ссылка на регистрацию должна начинаться с http:// или https://' using errcode = '22023';
        end if;
        v_link := null;
        v_repo := null;
      elsif v_kind = 'showcase' then
        if v_link is null and v_repo is null then
          raise exception 'Добавьте ссылку на демо или репозиторий' using errcode = '22023';
        end if;
        if v_body = '' then
          raise exception 'Опишите проект и какой отзыв хотите получить' using errcode = '22023';
        end if;
      else
        v_repo := null;
      end if;
    end if;
  end if;

  if p_post_id is null then
    insert into public.posts (
      author_id, kind, title, body, images, link_url, repo_url, tags, poll_options, poll_ends_at,
      event_type, event_starts_at, event_ends_at, event_online, event_location, event_url, repost_of_id, group_id
    ) values (
      v_uid, v_kind, v_title, v_body, v_images, v_link, v_repo, v_tags, v_poll, v_poll_ends,
      v_ev_type, v_ev_start, v_ev_end, v_ev_online, v_ev_loc, v_ev_url, v_repost, v_group
    )
    returning id into v_id;
    if v_repost is not null then
      perform public.refresh_post_counters(v_repost);
    end if;
  else
    update public.posts set
      title = v_title, body = v_body, images = v_images, link_url = v_link, repo_url = v_repo, tags = v_tags,
      poll_options = v_poll, poll_ends_at = v_poll_ends,
      event_type = v_ev_type, event_starts_at = v_ev_start, event_ends_at = v_ev_end,
      event_online = v_ev_online, event_location = v_ev_loc, event_url = v_ev_url,
      edited_at = now()
    where id = p_post_id;
    v_id := p_post_id;
  end if;

  select public.post_json(p, v_uid) into v_result from public.posts p where p.id = v_id;
  return v_result;
end;
$$;

create or replace function public.delete_post(p_post_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  p     public.posts%rowtype;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into p from public.posts where id = p_post_id for update;
  if not found or p.deleted_at is not null then
    raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
  end if;
  if p.author_id <> v_uid and not public.is_moderator(v_uid) and not public.is_group_admin(p.group_id, v_uid) then
    raise exception 'Удалять можно только свои публикации' using errcode = '42501';
  end if;

  update public.posts set
    deleted_at = now(), title = null, body = '', images = '{}', link_url = null, repo_url = null,
    tags = '{}', poll_options = null, poll_ends_at = null, event_location = null, event_url = null,
    accepted_comment_id = null
  where id = p_post_id;
  delete from public.post_bookmarks where post_id = p_post_id;

  if p.repost_of_id is not null then
    perform public.refresh_post_counters(p.repost_of_id);
  end if;

  return case when p.author_id = v_uid then p.images else '{}'::text[] end;
end;
$$;

create or replace function public.get_feed(
  p_tab    text default 'new',
  p_kind   text default null,
  p_tag    text default null,
  p_before timestamptz default null,
  p_offset integer default 0,
  p_limit  integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 1000);
  v_tag    text := lower(nullif(btrim(ltrim(btrim(coalesce(p_tag, '')), '#')), ''));
  v_result jsonb;
begin
  if p_tab not in ('new', 'following', 'popular') then
    raise exception 'Неизвестная вкладка ленты' using errcode = '22023';
  end if;
  if p_kind is not null and p_kind not in ('post', 'question', 'event', 'showcase') then
    raise exception 'Неизвестный вид публикации' using errcode = '22023';
  end if;
  if p_tab = 'following' and v_uid is null then
    raise exception 'Войдите, чтобы видеть ленту подписок' using errcode = '42501';
  end if;

  with page as (
    select p.id,
           p.created_at,
           (p.reactions_count + 2 * p.comments_count + 3 * p.reposts_count) as score
    from public.posts p
    where p.deleted_at is null
      and (p_kind is null or p.kind = p_kind)
      and (v_tag is null or p.tags @> array[v_tag])
      and not public.is_hidden_author(v_uid, p.author_id)
      -- Подписки: свои, авторов из подписок и из моих групп (включая закрытые).
      -- Остальные вкладки: вне групп и из открытых групп.
      and case when p_tab = 'following' then
            (p.author_id = v_uid
             or p.author_id in (select f.followee_id from public.follows f where f.follower_id = v_uid)
             or p.group_id in (select m.group_id from public.group_members m
                               where m.user_id = v_uid and m.status = 'active'))
            and public.can_view_group_posts(p.group_id, v_uid)
          else public.is_public_group_post(p.group_id) end
      and (p_tab <> 'popular' or p.created_at > now() - interval '7 days')
      and (p_tab = 'popular' or p_before is null or p.created_at < p_before)
    order by
      case when p_tab = 'popular' then (p.reactions_count + 2 * p.comments_count + 3 * p.reposts_count) end desc nulls last,
      p.created_at desc
    offset case when p_tab = 'popular' then v_offset else 0 end
    limit v_limit
  )
  select coalesce(jsonb_agg(
           public.post_json(p, v_uid)
           order by case when p_tab = 'popular' then pg.score end desc nulls last, pg.created_at desc
         ), '[]'::jsonb)
  into v_result
  from page pg
  join public.posts p on p.id = pg.id;

  return v_result;
end;
$$;

create or replace function public.get_user_posts(
  p_username text,
  p_before   timestamptz default null,
  p_limit    integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_author uuid;
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_result jsonb;
begin
  select pr.id into v_author from public.profiles pr where pr.username = lower(btrim(p_username));
  if v_author is null or public.is_hidden_author(v_uid, v_author) then
    return '[]'::jsonb;
  end if;

  with page as (
    select p.id, p.created_at from public.posts p
    where p.author_id = v_author and p.deleted_at is null
      and public.can_view_group_posts(p.group_id, v_uid)
      and (p_before is null or p.created_at < p_before)
    order by p.created_at desc
    limit v_limit
  )
  select coalesce(jsonb_agg(public.post_json(p, v_uid) order by pg.created_at desc), '[]'::jsonb)
  into v_result
  from page pg join public.posts p on p.id = pg.id;
  return v_result;
end;
$$;

create or replace function public.get_bookmarks(
  p_before timestamptz default null,
  p_limit  integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;

  with page as (
    select b.post_id, b.created_at from public.post_bookmarks b
    join public.posts p on p.id = b.post_id
    where b.user_id = v_uid and p.deleted_at is null
      and not public.is_hidden_author(v_uid, p.author_id)
      and public.can_view_group_posts(p.group_id, v_uid)
      and (p_before is null or b.created_at < p_before)
    order by b.created_at desc
    limit v_limit
  )
  select coalesce(jsonb_agg(
           public.post_json(p, v_uid) || jsonb_build_object('bookmarked_at', pg.created_at)
           order by pg.created_at desc
         ), '[]'::jsonb)
  into v_result
  from page pg join public.posts p on p.id = pg.post_id;
  return v_result;
end;
$$;

create or replace function public.get_events(
  p_scope  text default 'upcoming',
  p_type   text default null,
  p_offset integer default 0,
  p_limit  integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 1000);
  v_result jsonb;
begin
  if p_scope not in ('upcoming', 'past') then
    raise exception 'Неизвестный список событий' using errcode = '22023';
  end if;

  with page as (
    select p.id, p.event_starts_at from public.posts p
    where p.kind = 'event' and p.deleted_at is null
      and (p_type is null or p.event_type = p_type)
      and not public.is_hidden_author(v_uid, p.author_id)
      and public.is_public_group_post(p.group_id)
      and case when p_scope = 'upcoming'
               then coalesce(p.event_ends_at, p.event_starts_at) >= now()
               else coalesce(p.event_ends_at, p.event_starts_at) < now() end
    order by
      case when p_scope = 'upcoming' then p.event_starts_at end asc,
      case when p_scope = 'past' then p.event_starts_at end desc
    offset v_offset
    limit v_limit
  )
  select coalesce(jsonb_agg(
           public.post_json(p, v_uid)
           order by case when p_scope = 'upcoming' then pg.event_starts_at end asc,
                    case when p_scope = 'past' then pg.event_starts_at end desc
         ), '[]'::jsonb)
  into v_result
  from page pg join public.posts p on p.id = pg.id;
  return v_result;
end;
$$;

create or replace function public.get_popular_tags(p_limit integer default 15)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('tag', t.tag, 'count', t.n) order by t.n desc, t.tag), '[]'::jsonb)
  from (
    select x.tag, count(*) as n
    from public.posts p, unnest(p.tags) as x(tag)
    where p.deleted_at is null and p.created_at > now() - interval '30 days'
      and public.is_public_group_post(p.group_id)
    group by x.tag
    order by count(*) desc, x.tag
    limit least(greatest(coalesce(p_limit, 15), 1), 50)
  ) t;
$$;

create or replace function public.add_comment(p_post_id uuid, p_body text, p_parent_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.require_member();
  v_body   text := btrim(coalesce(p_body, ''));
  p        public.posts%rowtype;
  v_parent public.post_comments%rowtype;
  v_id     uuid;
  v_result jsonb;
begin
  if char_length(v_body) not between 1 and 2000 then
    raise exception 'Комментарий — от 1 до 2000 символов' using errcode = '22023';
  end if;
  p := public.visible_post(p_post_id, v_uid);
  if public.is_blocked_between(v_uid, p.author_id) then
    raise exception 'Нельзя комментировать эту публикацию' using errcode = '42501';
  end if;
  if p.group_id is not null and public.group_state(p.group_id, v_uid) = 'banned' then
    raise exception 'Администраторы группы ограничили вам доступ' using errcode = '42501';
  end if;

  if p_parent_id is not null then
    select * into v_parent from public.post_comments where id = p_parent_id;
    if not found or v_parent.post_id <> p_post_id or v_parent.deleted_at is not null then
      raise exception 'Комментарий, на который вы отвечаете, удалён' using errcode = 'P0002';
    end if;
    if v_parent.parent_id is not null then
      raise exception 'Отвечать можно только на комментарии верхнего уровня' using errcode = '22023';
    end if;
    if public.is_blocked_between(v_uid, v_parent.author_id) then
      raise exception 'Нельзя ответить этому пользователю' using errcode = '42501';
    end if;
  end if;

  if (select count(*) from public.post_comments c
       where c.author_id = v_uid and c.created_at > now() - interval '1 minute') >= 10 then
    raise exception 'Слишком часто. Подождите минуту.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.post_comments c
       where c.author_id = v_uid and c.created_at > now() - interval '1 day') >= 300 then
    raise exception 'Не больше 300 комментариев в сутки' using errcode = 'P0001';
  end if;
  if (select count(*) from public.post_comments c where c.post_id = p_post_id) >= 2000 then
    raise exception 'Под публикацией слишком много комментариев' using errcode = 'P0001';
  end if;

  insert into public.post_comments (post_id, author_id, parent_id, body)
  values (p_post_id, v_uid, p_parent_id, v_body)
  returning id into v_id;
  perform public.refresh_post_counters(p_post_id);

  select public.comment_json(c, v_uid) into v_result from public.post_comments c where c.id = v_id;
  return v_result;
end;
$$;

create or replace function public.delete_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c     public.post_comments%rowtype;
  v_post_author uuid;
  v_group uuid;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into c from public.post_comments where id = p_comment_id for update;
  if not found or c.deleted_at is not null then
    raise exception 'Комментарий не найден или удалён' using errcode = 'P0002';
  end if;
  select p.author_id, p.group_id into v_post_author, v_group from public.posts p where p.id = c.post_id;
  if c.author_id <> v_uid and v_post_author is distinct from v_uid and not public.is_moderator(v_uid)
     and not public.is_group_admin(v_group, v_uid) then
    raise exception 'Нет прав на удаление комментария' using errcode = '42501';
  end if;

  update public.post_comments set deleted_at = now(), body = '' where id = p_comment_id;
  update public.posts set accepted_comment_id = null where accepted_comment_id = p_comment_id;
  perform public.refresh_post_counters(c.post_id);
end;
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
  p          public.posts%rowtype;
  c          public.post_comments%rowtype;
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
    if p_target_id = v_uid or not exists (select 1 from public.profiles pr where pr.id = p_target_id) then
      raise exception 'Пользователь не найден' using errcode = 'P0002';
    end if;
    v_snapshot := public.user_card(p_target_id);
  elsif p_target_type = 'chat' then
    if not public.is_chat_member(p_target_id) then
      raise exception 'Чат не найден' using errcode = 'P0002';
    end if;
    v_snapshot := (select jsonb_build_object('kind', ch.kind, 'title', ch.title, 'description', ch.description)
                   from public.chats ch where ch.id = p_target_id);
  elsif p_target_type = 'post' then
    p := public.visible_post(p_target_id, v_uid);
    if p.author_id = v_uid then
      raise exception 'Нельзя пожаловаться на свою публикацию' using errcode = '22023';
    end if;
    v_snapshot := jsonb_build_object('author_id', p.author_id, 'kind', p.kind, 'title', p.title, 'body', p.body,
                                     'images', p.images, 'link_url', p.link_url, 'created_at', p.created_at);
  elsif p_target_type = 'comment' then
    select * into c from public.post_comments where id = p_target_id;
    if not found or c.deleted_at is not null then
      raise exception 'Комментарий не найден' using errcode = 'P0002';
    end if;
    perform public.visible_post(c.post_id, v_uid);
    if c.author_id = v_uid then
      raise exception 'Нельзя пожаловаться на свой комментарий' using errcode = '22023';
    end if;
    v_snapshot := jsonb_build_object('post_id', c.post_id, 'author_id', c.author_id,
                                     'body', c.body, 'created_at', c.created_at);
  elsif p_target_type = 'group' then
    select jsonb_build_object('slug', gr.slug, 'name', gr.name, 'description', gr.description,
                              'owner_id', gr.owner_id, 'visibility', gr.visibility)
    into v_snapshot
    from public.groups gr where gr.id = p_target_id and gr.deleted_at is null;
    if v_snapshot is null then
      raise exception 'Группа не найдена' using errcode = 'P0002';
    end if;
    if (v_snapshot->>'owner_id')::uuid = v_uid then
      raise exception 'Нельзя пожаловаться на свою группу' using errcode = '22023';
    end if;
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
-- Права на функции
-- ---------------------------------------------------------------------------
revoke execute on function public.group_state(uuid, uuid)                       from public, anon, authenticated;
revoke execute on function public.is_group_admin(uuid, uuid)                    from public, anon, authenticated;
revoke execute on function public.is_public_group_post(uuid)                    from public, anon, authenticated;
revoke execute on function public.can_view_group_posts(uuid, uuid)              from public, anon, authenticated;
revoke execute on function public.group_brief_json(uuid)                        from public, anon, authenticated;
revoke execute on function public.group_json(public.groups, uuid)               from public, anon, authenticated;
revoke execute on function public.live_group(uuid)                              from public, anon, authenticated;
revoke execute on function public.check_group_image(text, text, uuid)           from public, anon, authenticated;
revoke execute on function public.save_group(uuid, jsonb)                       from public, anon, authenticated;
revoke execute on function public.delete_group(uuid)                            from public, anon, authenticated;
revoke execute on function public.get_groups(text, text, integer, integer)      from public, anon, authenticated;
revoke execute on function public.get_group(text)                               from public, anon, authenticated;
revoke execute on function public.get_group_feed(uuid, text, timestamptz, integer) from public, anon, authenticated;
revoke execute on function public.join_group(uuid)                              from public, anon, authenticated;
revoke execute on function public.leave_group(uuid)                             from public, anon, authenticated;
revoke execute on function public.get_group_members(uuid, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.manage_group_member(uuid, uuid, text)         from public, anon, authenticated;

grant execute on function public.get_groups(text, text, integer, integer)         to anon, authenticated;
grant execute on function public.get_group(text)                                  to anon, authenticated;
grant execute on function public.get_group_feed(uuid, text, timestamptz, integer) to anon, authenticated;
grant execute on function public.get_group_members(uuid, text, integer, integer)  to anon, authenticated;

grant execute on function public.save_group(uuid, jsonb)                to authenticated;
grant execute on function public.delete_group(uuid)                     to authenticated;
grant execute on function public.join_group(uuid)                       to authenticated;
grant execute on function public.leave_group(uuid)                      to authenticated;
grant execute on function public.manage_group_member(uuid, uuid, text)  to authenticated;