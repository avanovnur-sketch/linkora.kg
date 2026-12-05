-- =============================================================================
-- ЭТАП 10. Сообщество: публикации, вопросы, события, проекты на отзыв,
-- комментарии, реакции, репосты, опросы, закладки и подписки.
--
-- Все таблицы закрыты RLS без прямых политик: чтение и запись — только через
-- функции ниже (security definer) с проверками доступа, блокировок и лимитов.
-- Удаление «мягкое» (deleted_at): содержимое очищается, строка остаётся.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Таблицы
-- ---------------------------------------------------------------------------
create table public.posts (
  id                  uuid primary key default gen_random_uuid(),
  author_id           uuid not null references public.profiles(id) on delete cascade,
  kind                text not null check (kind in ('post', 'question', 'event', 'showcase')),
  title               text check (char_length(title) <= 150),
  body                text not null default '' check (char_length(body) <= 5000),
  images              text[] not null default '{}' check (cardinality(images) <= 6),
  link_url            text check (char_length(link_url) <= 500),
  repo_url            text check (char_length(repo_url) <= 500),
  tags                text[] not null default '{}' check (cardinality(tags) <= 5),
  poll_options        text[] check (poll_options is null or cardinality(poll_options) between 2 and 10),
  poll_ends_at        timestamptz,
  event_type          text check (event_type in ('meetup', 'conference', 'webinar', 'hackathon', 'contest', 'other')),
  event_starts_at     timestamptz,
  event_ends_at       timestamptz,
  event_online        boolean not null default false,
  event_location      text check (char_length(event_location) <= 200),
  event_url           text check (char_length(event_url) <= 500),
  repost_of_id        uuid references public.posts(id) on delete set null,
  accepted_comment_id uuid,
  reactions_count     integer not null default 0,
  comments_count      integer not null default 0,
  reposts_count       integer not null default 0,
  edited_at           timestamptz,
  deleted_at          timestamptz,
  created_at          timestamptz not null default now()
);

create table public.post_comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  parent_id   uuid references public.post_comments(id) on delete cascade,
  body        text not null default '',
  likes_count integer not null default 0,
  edited_at   timestamptz,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  constraint post_comments_body_check
    check (deleted_at is not null or char_length(btrim(body)) between 1 and 2000)
);

alter table public.posts
  add constraint posts_accepted_comment_fk
  foreign key (accepted_comment_id) references public.post_comments(id) on delete set null;

create table public.post_reactions (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  reaction   text not null check (reaction in ('like', 'heart', 'fire', 'clap', 'idea', 'laugh')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table public.poll_votes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  option_idx smallint not null check (option_idx between 0 and 9),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.event_attendees (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.post_bookmarks (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

-- Индексы
create index posts_feed_idx        on public.posts (created_at desc) where deleted_at is null;
create index posts_author_idx      on public.posts (author_id, created_at desc);
create index posts_kind_idx        on public.posts (kind, created_at desc) where deleted_at is null;
create index posts_tags_idx        on public.posts using gin (tags);
create index posts_events_idx      on public.posts (event_starts_at) where kind = 'event' and deleted_at is null;
create index posts_repost_idx      on public.posts (repost_of_id);
create index posts_accepted_idx    on public.posts (accepted_comment_id);
create unique index posts_one_repost_idx on public.posts (author_id, repost_of_id)
  where repost_of_id is not null and deleted_at is null;
create index post_comments_post_idx   on public.post_comments (post_id, created_at);
create index post_comments_author_idx on public.post_comments (author_id, created_at desc);
create index post_comments_parent_idx on public.post_comments (parent_id);
create index post_reactions_user_idx  on public.post_reactions (user_id);
create index comment_likes_user_idx   on public.comment_likes (user_id);
create index poll_votes_user_idx      on public.poll_votes (user_id);
create index event_attendees_user_idx on public.event_attendees (user_id);
create index post_bookmarks_user_idx  on public.post_bookmarks (user_id, created_at desc);
create index follows_followee_idx     on public.follows (followee_id);

alter table public.posts           enable row level security;
alter table public.post_comments   enable row level security;
alter table public.post_reactions  enable row level security;
alter table public.comment_likes   enable row level security;
alter table public.poll_votes      enable row level security;
alter table public.event_attendees enable row level security;
alter table public.post_bookmarks  enable row level security;
alter table public.follows         enable row level security;

-- Жалобы теперь и на публикации/комментарии
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('message', 'user', 'chat', 'post', 'comment'));

-- ---------------------------------------------------------------------------
-- Вспомогательные функции
-- ---------------------------------------------------------------------------

-- Текущий пользователь с заполненным профилем (иначе — ошибка)
create or replace function public.require_member()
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
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.onboarding_completed and p.username is not null
  ) then
    raise exception 'Сначала заполните профиль' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create or replace function public.is_moderator(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
     and (public.has_role(p_user_id, 'moderator') or public.has_role(p_user_id, 'admin'));
$$;

-- Скрыт ли автор от зрителя (взаимная блокировка). Гостям видно всё.
create or replace function public.is_hidden_author(p_viewer uuid, p_author uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_viewer is not null and p_viewer <> p_author and public.is_blocked_between(p_viewer, p_author);
$$;

create or replace function public.refresh_post_counters(p_post_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.posts set
    reactions_count = (select count(*) from public.post_reactions r where r.post_id = p_post_id),
    comments_count  = (select count(*) from public.post_comments c where c.post_id = p_post_id and c.deleted_at is null),
    reposts_count   = (select count(*) from public.posts r where r.repost_of_id = p_post_id and r.deleted_at is null)
  where id = p_post_id;
$$;

-- Публикация без вложенного репоста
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

-- Публикация целиком: с оригиналом, если это репост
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
          then jsonb_build_object('id', o.id, 'unavailable', true)
        else public.post_core_json(o, p_viewer)
      end
      from public.posts o where o.id = p.repost_of_id
    ) end
  );
$$;

create or replace function public.comment_json(c public.post_comments, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id,
    'post_id', c.post_id,
    'parent_id', c.parent_id,
    'author', case when c.deleted_at is null then public.user_card(c.author_id) end,
    'body', case when c.deleted_at is null then c.body end,
    'deleted', c.deleted_at is not null,
    'likes_count', c.likes_count,
    'liked', p_viewer is not null and exists (
      select 1 from public.comment_likes l where l.comment_id = c.id and l.user_id = p_viewer),
    'is_mine', p_viewer is not null and c.author_id = p_viewer,
    'created_at', c.created_at,
    'edited_at', c.edited_at
  );
$$;

-- Доступная зрителю публикация (не удалена, автор не заблокирован) или ошибка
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
  if not found or p.deleted_at is not null or public.is_hidden_author(p_viewer, p.author_id) then
    raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
  end if;
  return p;
end;
$$;

create or replace function public.follow_stats_json(p_user_id uuid, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p_user_id,
    'followers', (select count(*) from public.follows f where f.followee_id = p_user_id),
    'following', (select count(*) from public.follows f where f.follower_id = p_user_id),
    'posts', (select count(*) from public.posts p where p.author_id = p_user_id and p.deleted_at is null),
    'i_follow', p_viewer is not null and exists (
      select 1 from public.follows f where f.follower_id = p_viewer and f.followee_id = p_user_id),
    'follows_me', p_viewer is not null and exists (
      select 1 from public.follows f where f.follower_id = p_user_id and f.followee_id = p_viewer)
  );
$$;

-- Блокировка снимает подписки в обе стороны
create or replace function public.on_user_block_unfollow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followee_id = new.blocked_id)
     or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return new;
end;
$$;

create trigger user_blocks_unfollow
  after insert on public.user_blocks
  for each row execute function public.on_user_block_unfollow();

-- ---------------------------------------------------------------------------
-- Публикации: создание, правка, удаление
-- ---------------------------------------------------------------------------

-- p_post_id = null — новая публикация, иначе правка своей.
-- p_data: kind, title, body, images[], link_url, repo_url, tags[], poll_options[], poll_ends_at,
--         event_type, event_starts_at, event_ends_at, event_online, event_location, event_url, repost_of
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
    v_kind := v_old.kind;
    v_repost := v_old.repost_of_id;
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
      event_type, event_starts_at, event_ends_at, event_online, event_location, event_url, repost_of_id
    ) values (
      v_uid, v_kind, v_title, v_body, v_images, v_link, v_repo, v_tags, v_poll, v_poll_ends,
      v_ev_type, v_ev_start, v_ev_end, v_ev_online, v_ev_loc, v_ev_url, v_repost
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

-- Удаление: автор или модератор. Автору возвращаются пути фото, чтобы удалить файлы.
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
  if p.author_id <> v_uid and not public.is_moderator(v_uid) then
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

-- ---------------------------------------------------------------------------
-- Чтение: лента, публикация, публикации автора, закладки, события, теги
-- ---------------------------------------------------------------------------

-- p_tab: new (по времени, курсор p_before), following (подписки + свои),
--        popular (за 7 дней по активности, смещение p_offset)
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
      and (p_tab <> 'following' or p.author_id = v_uid or p.author_id in (
            select f.followee_id from public.follows f where f.follower_id = v_uid))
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

create or replace function public.get_post(p_post_id uuid)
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
  perform public.visible_post(p_post_id, v_uid);
  select public.post_json(p, v_uid) into v_result from public.posts p where p.id = p_post_id;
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

-- Закладки. Курсор — время добавления в закладки (поле bookmarked_at).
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

-- События: upcoming — идут или ещё не начались (по дате начала), past — прошедшие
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
    group by x.tag
    order by count(*) desc, x.tag
    limit least(greatest(coalesce(p_limit, 15), 1), 50)
  ) t;
$$;

-- ---------------------------------------------------------------------------
-- Реакции, закладки, опросы, «Пойду»
-- ---------------------------------------------------------------------------
create or replace function public.toggle_post_reaction(p_post_id uuid, p_reaction text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.require_member();
  v_cur    text;
  v_result jsonb;
begin
  if p_reaction is null or p_reaction not in ('like', 'heart', 'fire', 'clap', 'idea', 'laugh') then
    raise exception 'Недопустимая реакция' using errcode = '22023';
  end if;
  perform public.visible_post(p_post_id, v_uid);

  select r.reaction into v_cur from public.post_reactions r where r.post_id = p_post_id and r.user_id = v_uid;
  if v_cur = p_reaction then
    delete from public.post_reactions where post_id = p_post_id and user_id = v_uid;
  elsif v_cur is null then
    insert into public.post_reactions (post_id, user_id, reaction) values (p_post_id, v_uid, p_reaction);
  else
    update public.post_reactions set reaction = p_reaction, created_at = now()
    where post_id = p_post_id and user_id = v_uid;
  end if;
  perform public.refresh_post_counters(p_post_id);

  select public.post_json(p, v_uid) into v_result from public.posts p where p.id = p_post_id;
  return v_result;
end;
$$;

create or replace function public.toggle_bookmark(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  perform public.visible_post(p_post_id, v_uid);

  delete from public.post_bookmarks where post_id = p_post_id and user_id = v_uid;
  if not found then
    if (select count(*) from public.post_bookmarks b where b.user_id = v_uid) >= 1000 then
      raise exception 'В закладках не больше 1000 публикаций' using errcode = 'P0001';
    end if;
    insert into public.post_bookmarks (post_id, user_id) values (p_post_id, v_uid);
  end if;

  select public.post_json(p, v_uid) into v_result from public.posts p where p.id = p_post_id;
  return v_result;
end;
$$;

create or replace function public.vote_poll(p_post_id uuid, p_option integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.require_member();
  p        public.posts%rowtype;
  v_result jsonb;
begin
  p := public.visible_post(p_post_id, v_uid);
  if p.poll_options is null then
    raise exception 'В публикации нет опроса' using errcode = '22023';
  end if;
  if p.poll_ends_at is not null and p.poll_ends_at <= now() then
    raise exception 'Опрос завершён' using errcode = '22023';
  end if;
  if p_option is null or p_option < 0 or p_option >= cardinality(p.poll_options) then
    raise exception 'Такого варианта нет' using errcode = '22023';
  end if;
  begin
    insert into public.poll_votes (post_id, user_id, option_idx) values (p_post_id, v_uid, p_option);
  exception when unique_violation then
    raise exception 'Вы уже проголосовали' using errcode = '23505';
  end;

  select public.post_json(x, v_uid) into v_result from public.posts x where x.id = p_post_id;
  return v_result;
end;
$$;

create or replace function public.toggle_event_going(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.require_member();
  p        public.posts%rowtype;
  v_result jsonb;
begin
  p := public.visible_post(p_post_id, v_uid);
  if p.kind <> 'event' then
    raise exception 'Это не событие' using errcode = '22023';
  end if;

  delete from public.event_attendees where post_id = p_post_id and user_id = v_uid;
  if not found then
    if coalesce(p.event_ends_at, p.event_starts_at) < now() then
      raise exception 'Событие уже прошло' using errcode = '22023';
    end if;
    insert into public.event_attendees (post_id, user_id) values (p_post_id, v_uid);
  end if;

  select public.post_json(x, v_uid) into v_result from public.posts x where x.id = p_post_id;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Комментарии
-- ---------------------------------------------------------------------------

-- Все комментарии публикации по времени. Удалённые показываются заглушкой,
-- только если у них есть живые ответы. Комментарии заблокированных скрыты.
create or replace function public.get_comments(p_post_id uuid)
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
  perform public.visible_post(p_post_id, v_uid);

  select coalesce(jsonb_agg(public.comment_json(c, v_uid) order by c.created_at), '[]'::jsonb)
  into v_result
  from public.post_comments c
  where c.post_id = p_post_id
    and not public.is_hidden_author(v_uid, c.author_id)
    and (c.deleted_at is null or exists (
          select 1 from public.post_comments r where r.parent_id = c.id and r.deleted_at is null));
  return v_result;
end;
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

create or replace function public.edit_comment(p_comment_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_body   text := btrim(coalesce(p_body, ''));
  c        public.post_comments%rowtype;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if char_length(v_body) not between 1 and 2000 then
    raise exception 'Комментарий — от 1 до 2000 символов' using errcode = '22023';
  end if;
  select * into c from public.post_comments where id = p_comment_id for update;
  if not found or c.deleted_at is not null then
    raise exception 'Комментарий не найден или удалён' using errcode = 'P0002';
  end if;
  if c.author_id <> v_uid then
    raise exception 'Изменять можно только свои комментарии' using errcode = '42501';
  end if;
  perform public.visible_post(c.post_id, v_uid);

  update public.post_comments set body = v_body, edited_at = now() where id = p_comment_id;
  select public.comment_json(x, v_uid) into v_result from public.post_comments x where x.id = p_comment_id;
  return v_result;
end;
$$;

-- Удалить может автор комментария, автор публикации или модератор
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
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into c from public.post_comments where id = p_comment_id for update;
  if not found or c.deleted_at is not null then
    raise exception 'Комментарий не найден или удалён' using errcode = 'P0002';
  end if;
  select p.author_id into v_post_author from public.posts p where p.id = c.post_id;
  if c.author_id <> v_uid and v_post_author is distinct from v_uid and not public.is_moderator(v_uid) then
    raise exception 'Нет прав на удаление комментария' using errcode = '42501';
  end if;

  update public.post_comments set deleted_at = now(), body = '' where id = p_comment_id;
  update public.posts set accepted_comment_id = null where accepted_comment_id = p_comment_id;
  perform public.refresh_post_counters(c.post_id);
end;
$$;

create or replace function public.toggle_comment_like(p_comment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.require_member();
  c       public.post_comments%rowtype;
  v_liked boolean;
  v_count integer;
begin
  select * into c from public.post_comments where id = p_comment_id;
  if not found or c.deleted_at is not null then
    raise exception 'Комментарий не найден или удалён' using errcode = 'P0002';
  end if;
  perform public.visible_post(c.post_id, v_uid);
  if public.is_hidden_author(v_uid, c.author_id) then
    raise exception 'Комментарий не найден или удалён' using errcode = 'P0002';
  end if;

  delete from public.comment_likes where comment_id = p_comment_id and user_id = v_uid;
  v_liked := not found;
  if v_liked then
    insert into public.comment_likes (comment_id, user_id) values (p_comment_id, v_uid);
  end if;
  update public.post_comments
    set likes_count = (select count(*) from public.comment_likes l where l.comment_id = p_comment_id)
  where id = p_comment_id
  returning likes_count into v_count;

  return jsonb_build_object('liked', v_liked, 'likes_count', v_count);
end;
$$;

-- Лучший ответ на вопрос (p_comment_id = null — снять отметку)
create or replace function public.accept_answer(p_post_id uuid, p_comment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  p        public.posts%rowtype;
  c        public.post_comments%rowtype;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into p from public.posts where id = p_post_id for update;
  if not found or p.deleted_at is not null then
    raise exception 'Публикация не найдена или удалена' using errcode = 'P0002';
  end if;
  if p.author_id <> v_uid then
    raise exception 'Отметить ответ может только автор вопроса' using errcode = '42501';
  end if;
  if p.kind <> 'question' then
    raise exception 'Это не вопрос' using errcode = '22023';
  end if;

  if p_comment_id is not null then
    select * into c from public.post_comments where id = p_comment_id;
    if not found or c.post_id <> p_post_id or c.deleted_at is not null then
      raise exception 'Ответ не найден' using errcode = 'P0002';
    end if;
    if c.parent_id is not null then
      raise exception 'Лучшим может быть только ответ верхнего уровня' using errcode = '22023';
    end if;
    if c.author_id = v_uid then
      raise exception 'Нельзя отметить свой ответ' using errcode = '22023';
    end if;
  end if;

  update public.posts set accepted_comment_id = p_comment_id where id = p_post_id;
  select public.post_json(x, v_uid) into v_result from public.posts x where x.id = p_post_id;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Подписки
-- ---------------------------------------------------------------------------
create or replace function public.follow_user(p_user_id uuid, p_follow boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_member();
begin
  if p_user_id is null or p_user_id = v_uid then
    raise exception 'Нельзя подписаться на себя' using errcode = '22023';
  end if;
  if coalesce(p_follow, true) then
    if not exists (select 1 from public.profiles pr where pr.id = p_user_id and pr.onboarding_completed) then
      raise exception 'Пользователь не найден' using errcode = 'P0002';
    end if;
    if public.is_blocked_between(v_uid, p_user_id) then
      raise exception 'Нельзя подписаться на этого пользователя' using errcode = '42501';
    end if;
    if (select count(*) from public.follows f where f.follower_id = v_uid) >= 5000 then
      raise exception 'Не больше 5000 подписок' using errcode = 'P0001';
    end if;
    insert into public.follows (follower_id, followee_id) values (v_uid, p_user_id)
    on conflict do nothing;
  else
    delete from public.follows where follower_id = v_uid and followee_id = p_user_id;
  end if;
  return public.follow_stats_json(p_user_id, v_uid);
end;
$$;

create or replace function public.get_follow_stats(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_user uuid;
begin
  select pr.id into v_user from public.profiles pr where pr.username = lower(btrim(p_username));
  if v_user is null then
    raise exception 'Пользователь не найден' using errcode = 'P0002';
  end if;
  return public.follow_stats_json(v_user, v_uid);
end;
$$;

-- Подписчики (followers) или подписки (following) пользователя
create or replace function public.get_follow_list(
  p_username text,
  p_kind     text default 'followers',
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
  v_user   uuid;
  v_limit  integer := least(greatest(coalesce(p_limit, 30), 1), 100);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
  v_result jsonb;
begin
  if p_kind not in ('followers', 'following') then
    raise exception 'Неизвестный список' using errcode = '22023';
  end if;
  select pr.id into v_user from public.profiles pr where pr.username = lower(btrim(p_username));
  if v_user is null then
    raise exception 'Пользователь не найден' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(
           public.user_card(x.uid) || jsonb_build_object(
             'i_follow', v_uid is not null and exists (
               select 1 from public.follows f where f.follower_id = v_uid and f.followee_id = x.uid))
           order by x.created_at desc
         ), '[]'::jsonb)
  into v_result
  from (
    select y.uid, y.created_at
    from (
      select case when p_kind = 'followers' then f.follower_id else f.followee_id end as uid, f.created_at
      from public.follows f
      where (p_kind = 'followers' and f.followee_id = v_user)
         or (p_kind = 'following' and f.follower_id = v_user)
    ) y
    where not public.is_hidden_author(v_uid, y.uid)
    order by y.created_at desc
    offset v_offset
    limit v_limit
  ) x;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Жалобы: + публикации и комментарии
-- ---------------------------------------------------------------------------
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
-- Storage: публичный бакет для фото публикаций. Путь: community/<user_id>/<uuid>.<ext>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "community_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "community_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'community'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

create policy "community_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Права на функции
-- ---------------------------------------------------------------------------
revoke execute on function public.require_member()                                   from public, anon, authenticated;
revoke execute on function public.is_moderator(uuid)                                 from public, anon, authenticated;
revoke execute on function public.is_hidden_author(uuid, uuid)                       from public, anon, authenticated;
revoke execute on function public.refresh_post_counters(uuid)                        from public, anon, authenticated;
revoke execute on function public.post_core_json(public.posts, uuid)                 from public, anon, authenticated;
revoke execute on function public.post_json(public.posts, uuid)                      from public, anon, authenticated;
revoke execute on function public.comment_json(public.post_comments, uuid)           from public, anon, authenticated;
revoke execute on function public.visible_post(uuid, uuid)                           from public, anon, authenticated;
revoke execute on function public.follow_stats_json(uuid, uuid)                      from public, anon, authenticated;
revoke execute on function public.on_user_block_unfollow()                           from public, anon, authenticated;
revoke execute on function public.save_post(uuid, jsonb)                             from public, anon, authenticated;
revoke execute on function public.delete_post(uuid)                                  from public, anon, authenticated;
revoke execute on function public.get_feed(text, text, text, timestamptz, integer, integer) from public, anon, authenticated;
revoke execute on function public.get_post(uuid)                                     from public, anon, authenticated;
revoke execute on function public.get_user_posts(text, timestamptz, integer)         from public, anon, authenticated;
revoke execute on function public.get_bookmarks(timestamptz, integer)                from public, anon, authenticated;
revoke execute on function public.get_events(text, text, integer, integer)           from public, anon, authenticated;
revoke execute on function public.get_popular_tags(integer)                          from public, anon, authenticated;
revoke execute on function public.toggle_post_reaction(uuid, text)                   from public, anon, authenticated;
revoke execute on function public.toggle_bookmark(uuid)                              from public, anon, authenticated;
revoke execute on function public.vote_poll(uuid, integer)                           from public, anon, authenticated;
revoke execute on function public.toggle_event_going(uuid)                           from public, anon, authenticated;
revoke execute on function public.get_comments(uuid)                                 from public, anon, authenticated;
revoke execute on function public.add_comment(uuid, text, uuid)                      from public, anon, authenticated;
revoke execute on function public.edit_comment(uuid, text)                           from public, anon, authenticated;
revoke execute on function public.delete_comment(uuid)                               from public, anon, authenticated;
revoke execute on function public.toggle_comment_like(uuid)                          from public, anon, authenticated;
revoke execute on function public.accept_answer(uuid, uuid)                          from public, anon, authenticated;
revoke execute on function public.follow_user(uuid, boolean)                         from public, anon, authenticated;
revoke execute on function public.get_follow_stats(text)                             from public, anon, authenticated;
revoke execute on function public.get_follow_list(text, text, integer, integer)      from public, anon, authenticated;
revoke execute on function public.report_content(text, uuid, text, text)             from public, anon, authenticated;

-- Чтение — гостям и пользователям
grant execute on function public.get_feed(text, text, text, timestamptz, integer, integer) to anon, authenticated;
grant execute on function public.get_post(uuid)                                to anon, authenticated;
grant execute on function public.get_user_posts(text, timestamptz, integer)    to anon, authenticated;
grant execute on function public.get_events(text, text, integer, integer)      to anon, authenticated;
grant execute on function public.get_popular_tags(integer)                     to anon, authenticated;
grant execute on function public.get_comments(uuid)                            to anon, authenticated;
grant execute on function public.get_follow_stats(text)                        to anon, authenticated;
grant execute on function public.get_follow_list(text, text, integer, integer) to anon, authenticated;

-- Действия — только вошедшим
grant execute on function public.get_bookmarks(timestamptz, integer)    to authenticated;
grant execute on function public.save_post(uuid, jsonb)                 to authenticated;
grant execute on function public.delete_post(uuid)                      to authenticated;
grant execute on function public.toggle_post_reaction(uuid, text)       to authenticated;
grant execute on function public.toggle_bookmark(uuid)                  to authenticated;
grant execute on function public.vote_poll(uuid, integer)               to authenticated;
grant execute on function public.toggle_event_going(uuid)               to authenticated;
grant execute on function public.add_comment(uuid, text, uuid)         to authenticated;
grant execute on function public.edit_comment(uuid, text)              to authenticated;
grant execute on function public.delete_comment(uuid)                  to authenticated;
grant execute on function public.toggle_comment_like(uuid)             to authenticated;
grant execute on function public.accept_answer(uuid, uuid)             to authenticated;
grant execute on function public.follow_user(uuid, boolean)            to authenticated;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;
