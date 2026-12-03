-- =============================================================================
-- ЭТАП 6. Услуги и цифровые товары: каталог, корзина, заказы, переписка, отзывы
--
-- Принципы:
--  * Продавать могут пользователи с завершённой анкетой (разработчики и компании).
--  * Черновики видит только автор. Опубликованные — все.
--  * Заказ создаётся из корзины. Цена, название и условия фиксируются в заказе
--    в момент оформления — продавец не может поменять их задним числом.
--  * Статусы заказа меняются только через RPC с проверкой роли и текущего статуса.
--  * Онлайн-оплаты нет: оплата согласуется сторонами, пока не подключён
--    реальный платёжный провайдер. Имитации оплаты нет.
--  * Переписку по заказу читают только покупатель и продавец, пишут — через RPC.
--  * Отзыв оставляет только покупатель завершённого заказа, один раз.
-- =============================================================================

do $$ begin
  create type public.service_kind as enum ('service', 'product');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_price_type as enum ('fixed', 'from', 'hourly');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('pending', 'in_progress', 'delivered', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- service_offers — услуги и цифровые товары
-- ---------------------------------------------------------------------------
create table if not exists public.service_offers (
  id                 uuid primary key default gen_random_uuid(),
  seller_id          uuid not null references auth.users (id) on delete cascade,
  kind               public.service_kind not null default 'service',
  title              text not null check (char_length(title) between 3 and 120),
  summary            text not null check (char_length(summary) between 10 and 300),
  description        text not null check (char_length(description) between 30 and 10000),
  category           text not null check (category in (
    'web_dev','mobile_dev','design','branding','bots','integrations','devops','qa','marketing','content','consulting','templates','other'
  )),
  tags               text[] not null default '{}' check (cardinality(tags) <= 20),
  images             text[] not null default '{}' check (cardinality(images) <= 10),
  price              integer not null check (price between 0 and 100000000),
  currency           text not null default 'USD' check (currency in ('USD','EUR','KGS','KZT','RUB','UZS')),
  price_type         public.service_price_type not null default 'fixed',
  delivery_days      integer not null default 7 check (delivery_days between 0 and 365),
  revisions          integer not null default 1 check (revisions between 0 and 20),
  requirements_hint  text check (char_length(requirements_hint) <= 1000),
  status             public.listing_status not null default 'draft' check (status <> 'sold'),
  published_at       timestamptz,
  search             tsvector,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists service_offers_seller_idx on public.service_offers (seller_id);
create index if not exists service_offers_published_idx on public.service_offers (published_at desc) where status = 'published';
create index if not exists service_offers_search_idx on public.service_offers using gin (search);

-- ---------------------------------------------------------------------------
-- Избранное и корзина
-- ---------------------------------------------------------------------------
create table if not exists public.service_favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  offer_id    uuid not null references public.service_offers (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, offer_id)
);
create index if not exists service_favorites_offer_idx on public.service_favorites (offer_id);

create table if not exists public.service_cart_items (
  user_id     uuid not null references auth.users (id) on delete cascade,
  offer_id    uuid not null references public.service_offers (id) on delete cascade,
  quantity    integer not null default 1 check (quantity between 1 and 10),
  created_at  timestamptz not null default now(),
  primary key (user_id, offer_id)
);
create index if not exists service_cart_items_offer_idx on public.service_cart_items (offer_id);

-- ---------------------------------------------------------------------------
-- service_orders — заказы (условия фиксируются при оформлении)
-- ---------------------------------------------------------------------------
create table if not exists public.service_orders (
  id               uuid primary key default gen_random_uuid(),
  number           bigint generated always as identity unique,
  offer_id         uuid references public.service_offers (id) on delete set null,
  buyer_id         uuid not null references auth.users (id) on delete cascade,
  seller_id        uuid not null references auth.users (id) on delete cascade,
  kind             public.service_kind not null,
  title            text not null,
  price_type       public.service_price_type not null,
  unit_price       integer not null check (unit_price between 0 and 100000000),
  quantity         integer not null check (quantity between 1 and 10),
  total            integer not null check (total between 0 and 1000000000),
  currency         text not null,
  delivery_days    integer not null,
  revisions        integer not null,
  revisions_used   integer not null default 0,
  requirements     text check (char_length(requirements) <= 5000),
  status           public.order_status not null default 'pending',
  accepted_at      timestamptz,
  due_at           timestamptz,
  delivered_at     timestamptz,
  completed_at     timestamptz,
  cancelled_at     timestamptz,
  cancelled_by     uuid,
  cancel_reason    text check (char_length(cancel_reason) <= 2000),
  last_message_at  timestamptz not null default now(),
  buyer_read_at    timestamptz not null default now(),
  seller_read_at   timestamptz not null default 'epoch',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

create index if not exists service_orders_buyer_idx on public.service_orders (buyer_id, last_message_at desc);
create index if not exists service_orders_seller_idx on public.service_orders (seller_id, last_message_at desc);
create index if not exists service_orders_offer_idx on public.service_orders (offer_id, status);

-- Сообщения и события заказа. created_at = clock_timestamp(), чтобы
-- событие и сообщение из одной транзакции шли в правильном порядке.
create table if not exists public.service_order_messages (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.service_orders (id) on delete cascade,
  sender_id   uuid not null references auth.users (id) on delete cascade,
  kind        text not null default 'message' check (kind in ('message', 'event')),
  body        text not null check (char_length(body) between 1 and 3000),
  created_at  timestamptz not null default clock_timestamp()
);
create index if not exists service_order_messages_order_idx on public.service_order_messages (order_id, created_at);
create index if not exists service_order_messages_sender_idx on public.service_order_messages (sender_id, created_at desc);

-- ---------------------------------------------------------------------------
-- service_reviews — отзывы (один на завершённый заказ)
-- ---------------------------------------------------------------------------
create table if not exists public.service_reviews (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null unique references public.service_orders (id) on delete cascade,
  offer_id      uuid not null references public.service_offers (id) on delete cascade,
  seller_id     uuid not null references auth.users (id) on delete cascade,
  buyer_id      uuid not null references auth.users (id) on delete cascade,
  rating        smallint not null check (rating between 1 and 5),
  body          text check (char_length(body) <= 2000),
  seller_reply  text check (char_length(seller_reply) <= 2000),
  replied_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists service_reviews_offer_idx on public.service_reviews (offer_id, created_at desc);
create index if not exists service_reviews_seller_idx on public.service_reviews (seller_id, created_at desc);
create index if not exists service_reviews_buyer_idx on public.service_reviews (buyer_id);

drop trigger if exists trg_service_offers_updated_at on public.service_offers;
create trigger trg_service_offers_updated_at before update on public.service_offers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_service_orders_updated_at on public.service_orders;
create trigger trg_service_orders_updated_at before update on public.service_orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Вспомогательные проверки
-- ---------------------------------------------------------------------------
create or replace function public.offer_has_orders(p_offer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.service_orders o where o.offer_id = p_offer_id);
$$;

-- ---------------------------------------------------------------------------
-- Триггер услуг: служебные поля, проверки, поисковый индекс
-- ---------------------------------------------------------------------------
create or replace function public.service_offers_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item  text;
  v_list  text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.service_offers s
         where s.seller_id = new.seller_id and s.created_at > now() - interval '1 day') >= 30 then
      raise exception 'Слишком много услуг за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
  else
    if new.seller_id is distinct from old.seller_id then
      raise exception 'Нельзя передать услугу другому продавцу' using errcode = '42501';
    end if;
    if old.status <> 'draft' and new.status = 'draft' then
      raise exception 'Опубликованную услугу нельзя вернуть в черновики — её можно снять с продажи' using errcode = '22023';
    end if;
  end if;

  -- Изображения — только загруженные через платформу в папку автора
  foreach v_item in array coalesce(new.images, '{}') loop
    if v_item !~ ('/storage/v1/object/public/portfolio/' || new.seller_id::text || '/') then
      raise exception 'Изображение должно быть загружено через платформу' using errcode = '22023';
    end if;
  end loop;

  -- Метки: без лишних пробелов и повторов, 1–40 символов
  foreach v_item in array coalesce(new.tags, '{}') loop
    v_item := btrim(regexp_replace(v_item, '\s+', ' ', 'g'));
    if char_length(v_item) not between 1 and 40 then
      raise exception 'Метка должна быть от 1 до 40 символов' using errcode = '22023';
    end if;
    if not exists (select 1 from unnest(v_list) s where lower(s) = lower(v_item)) then
      v_list := v_list || v_item;
    end if;
  end loop;
  new.tags := v_list;

  new.title := btrim(new.title);
  new.summary := btrim(new.summary);
  new.requirements_hint := nullif(btrim(new.requirements_hint), '');

  new.published_at := case when tg_op = 'INSERT' then null else old.published_at end;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;

  new.search :=
    setweight(to_tsvector('russian', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('russian', coalesce(array_to_string(new.tags, ' '), '') || ' ' || coalesce(new.summary, '')), 'B') ||
    setweight(to_tsvector('russian', coalesce(new.description, '')), 'C');

  return new;
end;
$$;

drop trigger if exists trg_service_offers_before_write on public.service_offers;
create trigger trg_service_offers_before_write
  before insert or update on public.service_offers
  for each row execute function public.service_offers_before_write();

-- Корзина: только опубликованные чужие услуги, не более 30 позиций
create or replace function public.service_cart_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_seller  uuid;
  v_status  public.listing_status;
begin
  select s.seller_id, s.status into v_seller, v_status from public.service_offers s where s.id = new.offer_id;
  if v_seller is null or v_status <> 'published' then
    raise exception 'Услуга недоступна для заказа' using errcode = 'P0002';
  end if;
  if v_seller = new.user_id then
    raise exception 'Нельзя заказать свою услугу' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.service_cart_items c where c.user_id = new.user_id) >= 30 then
      raise exception 'В корзине не может быть больше 30 позиций' using errcode = 'P0001';
    end if;
  elsif new.user_id is distinct from old.user_id or new.offer_id is distinct from old.offer_id then
    raise exception 'Можно изменить только количество' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_service_cart_before_write on public.service_cart_items;
create trigger trg_service_cart_before_write
  before insert or update on public.service_cart_items
  for each row execute function public.service_cart_before_write();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.service_offers          enable row level security;
alter table public.service_favorites       enable row level security;
alter table public.service_cart_items      enable row level security;
alter table public.service_orders          enable row level security;
alter table public.service_order_messages  enable row level security;
alter table public.service_reviews         enable row level security;

drop policy if exists service_offers_select on public.service_offers;
create policy service_offers_select on public.service_offers
  for select to anon, authenticated
  using (status = 'published' or seller_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists service_offers_insert_own on public.service_offers;
create policy service_offers_insert_own on public.service_offers
  for insert to authenticated
  with check (seller_id = (select auth.uid()) and (select public.is_onboarded(auth.uid())));

drop policy if exists service_offers_update_own on public.service_offers;
create policy service_offers_update_own on public.service_offers
  for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists service_offers_delete_own on public.service_offers;
create policy service_offers_delete_own on public.service_offers
  for delete to authenticated
  using (seller_id = (select auth.uid()) and not public.offer_has_orders(id));

drop policy if exists service_favorites_select_own on public.service_favorites;
create policy service_favorites_select_own on public.service_favorites
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists service_favorites_insert_own on public.service_favorites;
create policy service_favorites_insert_own on public.service_favorites
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists service_favorites_delete_own on public.service_favorites;
create policy service_favorites_delete_own on public.service_favorites
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists service_cart_select_own on public.service_cart_items;
create policy service_cart_select_own on public.service_cart_items
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists service_cart_insert_own on public.service_cart_items;
create policy service_cart_insert_own on public.service_cart_items
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists service_cart_update_own on public.service_cart_items;
create policy service_cart_update_own on public.service_cart_items
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists service_cart_delete_own on public.service_cart_items;
create policy service_cart_delete_own on public.service_cart_items
  for delete to authenticated using (user_id = (select auth.uid()));

-- Заказы и переписка: читают только участники. Запись — только через RPC.
drop policy if exists service_orders_select on public.service_orders;
create policy service_orders_select on public.service_orders
  for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

drop policy if exists service_order_messages_select on public.service_order_messages;
create policy service_order_messages_select on public.service_order_messages
  for select to authenticated
  using (exists (
    select 1 from public.service_orders o
    where o.id = order_id and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()))
  ));

-- Отзывы публичны. Запись — только через RPC.
drop policy if exists service_reviews_select on public.service_reviews;
create policy service_reviews_select on public.service_reviews
  for select to anon, authenticated using (true);

revoke insert, update, delete, truncate on
  public.service_offers, public.service_favorites, public.service_cart_items,
  public.service_orders, public.service_order_messages, public.service_reviews
  from anon;
revoke insert, update, delete, truncate on public.service_orders, public.service_order_messages, public.service_reviews from authenticated;
revoke update, truncate on public.service_favorites from authenticated;
revoke truncate on public.service_offers, public.service_cart_items from authenticated;

-- ---------------------------------------------------------------------------
-- JSON-представления (внутренние)
-- ---------------------------------------------------------------------------
create or replace function public.service_card(p_o public.service_offers, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_o.id,
    'kind', p_o.kind,
    'title', p_o.title,
    'summary', p_o.summary,
    'category', p_o.category,
    'tags', to_jsonb(p_o.tags),
    'cover', p_o.images[1],
    'price', p_o.price,
    'currency', p_o.currency,
    'price_type', p_o.price_type,
    'delivery_days', p_o.delivery_days,
    'status', p_o.status,
    'published_at', p_o.published_at,
    'rating', r.rating,
    'reviews_count', r.cnt,
    'orders_count', (
      select count(*) from public.service_orders so where so.offer_id = p_o.id and so.status = 'completed'
    ),
    'seller', public.user_card(p_o.seller_id),
    'is_favorite', p_viewer is not null and exists (
      select 1 from public.service_favorites f where f.offer_id = p_o.id and f.user_id = p_viewer
    ),
    'in_cart', p_viewer is not null and exists (
      select 1 from public.service_cart_items c where c.offer_id = p_o.id and c.user_id = p_viewer
    )
  )
  from (
    select round(avg(rv.rating)::numeric, 1) as rating, count(*) as cnt
    from public.service_reviews rv where rv.offer_id = p_o.id
  ) r;
$$;

create or replace function public.review_json(p_r public.service_reviews)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_r.id,
    'rating', p_r.rating,
    'body', p_r.body,
    'seller_reply', p_r.seller_reply,
    'replied_at', p_r.replied_at,
    'created_at', p_r.created_at,
    'offer', jsonb_build_object('id', p_r.offer_id, 'title', (select s.title from public.service_offers s where s.id = p_r.offer_id)),
    'author', public.user_card(p_r.buyer_id) - 'headline'
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC: поиск услуг
-- ---------------------------------------------------------------------------
create or replace function public.search_services(
  p_query           text default null,
  p_kind            public.service_kind default null,
  p_categories      text[] default null,
  p_price_max       integer default null,
  p_currency        text default null,
  p_delivery_max    integer default null,
  p_rating_min      numeric default null,
  p_seller_username text default null,
  p_favorites_only  boolean default false,
  p_sort            text default 'new',
  p_limit           integer default 24,
  p_offset          integer default 0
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
  v_like    text;
  v_tsq     tsquery;
  v_seller  uuid;
  v_fav     boolean := coalesce(p_favorites_only, false);
  v_limit   integer := least(greatest(coalesce(p_limit, 24), 1), 50);
  v_offset  integer := greatest(coalesce(p_offset, 0), 0);
  v_items   jsonb;
  v_total   bigint;
begin
  if v_fav and v_uid is null then
    return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
  end if;

  if p_seller_username is not null then
    select p.id into v_seller from public.profiles p where p.username = lower(p_seller_username);
    if v_seller is null then
      return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
    end if;
  end if;

  if v_q is not null then
    v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    v_tsq := websearch_to_tsquery('russian', v_q);
  end if;

  select coalesce(jsonb_agg(public.service_card(t.o, v_uid) order by t.rn), '[]'::jsonb), coalesce(max(t.total), 0)
    into v_items, v_total
  from (
    select
      o,
      row_number() over (
        order by
          case when p_sort = 'price_asc' then o.price end asc nulls last,
          case when p_sort = 'price_desc' then o.price end desc nulls last,
          case when p_sort = 'rating' then st.rating end desc nulls last,
          case when p_sort = 'rating' then st.reviews end desc nulls last,
          case when p_sort = 'popular' then oc.orders end desc nulls last,
          o.published_at desc nulls last,
          o.created_at desc
      ) as rn,
      count(*) over () as total
    from public.service_offers o
    cross join lateral (
      select avg(r.rating) as rating, count(*) as reviews from public.service_reviews r where r.offer_id = o.id
    ) st
    cross join lateral (
      select count(*) as orders from public.service_orders so where so.offer_id = o.id and so.status = 'completed'
    ) oc
    where o.status = 'published'
      and (not v_fav or exists (
        select 1 from public.service_favorites f where f.offer_id = o.id and f.user_id = v_uid
      ))
      and (v_seller is null or o.seller_id = v_seller)
      and (p_kind is null or o.kind = p_kind)
      and (v_q is null or o.search @@ v_tsq or o.title ilike v_like)
      and (coalesce(cardinality(p_categories), 0) = 0 or o.category = any (p_categories))
      and (p_price_max is null or (o.currency = coalesce(p_currency, o.currency) and o.price <= p_price_max))
      and (p_delivery_max is null or o.delivery_days <= p_delivery_max)
      and (p_rating_min is null or st.rating >= p_rating_min)
    order by
      case when p_sort = 'price_asc' then o.price end asc nulls last,
      case when p_sort = 'price_desc' then o.price end desc nulls last,
      case when p_sort = 'rating' then st.rating end desc nulls last,
      case when p_sort = 'rating' then st.reviews end desc nulls last,
      case when p_sort = 'popular' then oc.orders end desc nulls last,
      o.published_at desc nulls last,
      o.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: услуга целиком (с последними отзывами)
-- ---------------------------------------------------------------------------
create or replace function public.get_service(p_offer_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  o           public.service_offers%rowtype;
  v_is_owner  boolean;
  v_order     uuid;
begin
  select * into o from public.service_offers where id = p_offer_id;
  if not found then
    return null;
  end if;

  v_is_owner := v_uid is not null and v_uid = o.seller_id;
  if o.status <> 'published' and not v_is_owner and not public.is_admin() then
    -- снятую с продажи услугу видят только её покупатели
    if o.status = 'draft' or v_uid is null or not exists (
      select 1 from public.service_orders so where so.offer_id = o.id and so.buyer_id = v_uid
    ) then
      return null;
    end if;
  end if;

  if v_uid is not null and not v_is_owner then
    select so.id into v_order from public.service_orders so
    where so.offer_id = o.id and so.buyer_id = v_uid and so.status in ('pending', 'in_progress', 'delivered')
    order by so.created_at desc limit 1;
  end if;

  return public.service_card(o, v_uid) || jsonb_build_object(
    'description', o.description,
    'images', to_jsonb(o.images),
    'revisions', o.revisions,
    'requirements_hint', o.requirements_hint,
    'is_owner', v_is_owner,
    'active_order_id', v_order,
    'active_orders_count', case when v_is_owner then (
      select count(*) from public.service_orders so
      where so.offer_id = o.id and so.status in ('pending', 'in_progress', 'delivered')
    ) end,
    'can_order', v_uid is not null and not v_is_owner and o.status = 'published' and public.is_onboarded(v_uid),
    'reviews', coalesce((
      select jsonb_agg(public.review_json(r) order by r.created_at desc)
      from (select * from public.service_reviews rr where rr.offer_id = o.id order by rr.created_at desc limit 20) r
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: страница продавца (только если у него есть услуги в продаже)
-- ---------------------------------------------------------------------------
create or replace function public.get_service_seller(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  p      public.profiles%rowtype;
begin
  select * into p from public.profiles where username = lower(p_username);
  if not found then
    return null;
  end if;
  if p.id is distinct from v_uid and not exists (
    select 1 from public.service_offers s where s.seller_id = p.id and s.status = 'published'
  ) then
    return null;
  end if;

  return jsonb_build_object(
    'seller', public.user_card(p.id),
    'member_since', p.created_at,
    'offers_count', (select count(*) from public.service_offers s where s.seller_id = p.id and s.status = 'published'),
    'completed_orders', (select count(*) from public.service_orders o where o.seller_id = p.id and o.status = 'completed'),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.service_reviews r where r.seller_id = p.id),
    'reviews_count', (select count(*) from public.service_reviews r where r.seller_id = p.id),
    'reviews', coalesce((
      select jsonb_agg(public.review_json(r) order by r.created_at desc)
      from (select * from public.service_reviews rr where rr.seller_id = p.id order by rr.created_at desc limit 20) r
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: корзина
-- ---------------------------------------------------------------------------
create or replace function public.get_cart()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'offer', public.service_card(s, auth.uid()),
    'quantity', c.quantity,
    'requirements_hint', s.requirements_hint,
    'available', s.status = 'published' and s.seller_id <> auth.uid()
  ) order by c.created_at), '[]'::jsonb)
  from public.service_cart_items c
  join public.service_offers s on s.id = c.offer_id
  where c.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Внутреннее: запись в ленту заказа (сообщение или событие)
-- ---------------------------------------------------------------------------
create or replace function public.order_post(p_order_id uuid, p_kind text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  insert into public.service_order_messages (order_id, sender_id, kind, body)
  values (p_order_id, v_uid, p_kind, p_body);

  update public.service_orders set
    last_message_at = now(),
    buyer_read_at  = case when v_uid = buyer_id  then now() else buyer_read_at end,
    seller_read_at = case when v_uid = seller_id then now() else seller_read_at end
  where id = p_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: оформить заказ из корзины (по заказу на каждую позицию)
-- ---------------------------------------------------------------------------
create or replace function public.checkout_cart(p_requirements jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_count   integer;
  v_req     text;
  v_id      uuid;
  v_number  bigint;
  v_result  jsonb := '[]'::jsonb;
  r         record;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Оформлять заказы можно после заполнения анкеты' using errcode = '42501';
  end if;

  select count(*) into v_count from public.service_cart_items c where c.user_id = v_uid;
  if v_count = 0 then
    raise exception 'Корзина пуста' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.service_cart_items c
    join public.service_offers s on s.id = c.offer_id
    where c.user_id = v_uid and (s.status <> 'published' or s.seller_id = v_uid)
  ) then
    raise exception 'Некоторые услуги в корзине больше недоступны. Удалите их и попробуйте снова.' using errcode = '22023';
  end if;
  if (select count(*) from public.service_orders o
       where o.buyer_id = v_uid and o.created_at > now() - interval '1 day') + v_count > 30 then
    raise exception 'Слишком много заказов за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  for r in
    select c.quantity, s.*
    from public.service_cart_items c
    join public.service_offers s on s.id = c.offer_id
    where c.user_id = v_uid
    order by c.created_at
    for update of c
  loop
    v_req := nullif(btrim(coalesce(p_requirements ->> r.id::text, '')), '');
    if char_length(v_req) > 5000 then
      raise exception 'Описание задачи — не более 5000 символов' using errcode = '22023';
    end if;

    insert into public.service_orders (
      offer_id, buyer_id, seller_id, kind, title, price_type, unit_price, quantity, total,
      currency, delivery_days, revisions, requirements
    ) values (
      r.id, v_uid, r.seller_id, r.kind, r.title, r.price_type, r.price, r.quantity, r.price * r.quantity,
      r.currency, r.delivery_days, r.revisions, v_req
    )
    returning id, number into v_id, v_number;

    perform public.order_post(v_id, 'event', 'Заказ оформлен. Продавец примет его в работу или напишет вам.');
    v_result := v_result || jsonb_build_object('id', v_id, 'number', v_number);
  end loop;

  delete from public.service_cart_items where user_id = v_uid;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: сообщение в заказе
-- ---------------------------------------------------------------------------
create or replace function public.send_order_message(p_order_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_body  text := btrim(coalesce(p_body, ''));
  o       public.service_orders%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if char_length(v_body) = 0 then
    raise exception 'Напишите сообщение' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Сообщение — не более 2000 символов' using errcode = '22023';
  end if;
  select * into o from public.service_orders where id = p_order_id for update;
  if not found or v_uid not in (o.buyer_id, o.seller_id) then
    raise exception 'Заказ не найден' using errcode = 'P0002';
  end if;
  if (select count(*) from public.service_order_messages m
       where m.sender_id = v_uid and m.created_at > now() - interval '1 day') >= 300 then
    raise exception 'Слишком много сообщений за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;
  perform public.order_post(o.id, 'message', v_body);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: действие с заказом
--   accept   — продавец: ожидает → в работе (можно указать итоговую сумму)
--   deliver  — продавец: в работе → сдан (нужен комментарий с результатом)
--   revision — покупатель: сдан → в работе (в пределах числа доработок)
--   complete — покупатель: сдан → завершён
--   cancel   — любая сторона: ожидает / в работе → отменён
-- ---------------------------------------------------------------------------
create or replace function public.order_action(
  p_order_id uuid,
  p_action   text,
  p_note     text default null,
  p_total    integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_note      text := nullif(btrim(coalesce(p_note, '')), '');
  o           public.service_orders%rowtype;
  v_buyer     boolean;
  v_seller    boolean;
  v_event     text;
  v_post_note boolean := true;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if char_length(v_note) > 2000 then
    raise exception 'Комментарий — не более 2000 символов' using errcode = '22023';
  end if;

  select * into o from public.service_orders where id = p_order_id for update;
  if not found or v_uid not in (o.buyer_id, o.seller_id) then
    raise exception 'Заказ не найден' using errcode = 'P0002';
  end if;
  v_buyer := v_uid = o.buyer_id;
  v_seller := v_uid = o.seller_id;

  if p_action = 'accept' then
    if not v_seller or o.status <> 'pending' then
      raise exception 'Принять можно только новый заказ' using errcode = '22023';
    end if;
    if p_total is not null and (p_total < 0 or p_total > 1000000000) then
      raise exception 'Некорректная сумма' using errcode = '22023';
    end if;
    update public.service_orders set
      status = 'in_progress',
      accepted_at = now(),
      total = coalesce(p_total, total),
      due_at = case when delivery_days > 0 then now() + make_interval(days => delivery_days) end
    where id = o.id
    returning * into o;
    v_event := 'Продавец принял заказ в работу.'
      || case when p_total is not null then ' Итоговая стоимость: ' || p_total::text || ' ' || o.currency || '.' else '' end
      || case when o.due_at is not null
           then ' Срок сдачи: ' || to_char(o.due_at at time zone 'Asia/Bishkek', 'DD.MM.YYYY') || '.' else '' end;

  elsif p_action = 'deliver' then
    if not v_seller or o.status <> 'in_progress' then
      raise exception 'Сдать можно только заказ в работе' using errcode = '22023';
    end if;
    if v_note is null then
      raise exception 'Опишите результат или приложите ссылку на него' using errcode = '22023';
    end if;
    update public.service_orders set status = 'delivered', delivered_at = now() where id = o.id;
    v_event := 'Продавец сдал работу. Проверьте результат: примите заказ или попросите доработку.';

  elsif p_action = 'revision' then
    if not v_buyer or o.status <> 'delivered' then
      raise exception 'Попросить доработку можно только после сдачи работы' using errcode = '22023';
    end if;
    if v_note is null then
      raise exception 'Напишите, что нужно доработать' using errcode = '22023';
    end if;
    if o.revisions_used >= o.revisions then
      raise exception 'Все доработки по заказу использованы. Договоритесь с продавцом в переписке.' using errcode = '22023';
    end if;
    update public.service_orders set
      status = 'in_progress', delivered_at = null, revisions_used = revisions_used + 1
    where id = o.id;
    v_event := 'Покупатель попросил доработку (' || (o.revisions_used + 1)::text || ' из ' || o.revisions::text || ').';

  elsif p_action = 'complete' then
    if not v_buyer or o.status <> 'delivered' then
      raise exception 'Принять можно только сданную работу' using errcode = '22023';
    end if;
    update public.service_orders set status = 'completed', completed_at = now() where id = o.id;
    v_event := 'Покупатель принял работу. Заказ завершён.';

  elsif p_action = 'cancel' then
    if o.status not in ('pending', 'in_progress') then
      raise exception 'Этот заказ уже нельзя отменить' using errcode = '22023';
    end if;
    if o.status = 'in_progress' and v_note is null then
      raise exception 'Укажите причину отмены' using errcode = '22023';
    end if;
    update public.service_orders set
      status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid, cancel_reason = v_note
    where id = o.id;
    v_event := case when v_buyer then 'Покупатель отменил заказ.' else 'Продавец отменил заказ.' end
      || case when v_note is not null then ' Причина: ' || v_note else '' end;
    v_post_note := false;

  else
    raise exception 'Неизвестное действие' using errcode = '22023';
  end if;

  perform public.order_post(o.id, 'event', v_event);
  if v_post_note and v_note is not null then
    perform public.order_post(o.id, 'message', v_note);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: заказы пользователя (как покупателя и как продавца)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_orders()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.item order by x.last_message_at desc), '[]'::jsonb)
  from (
    select
      o.last_message_at,
      jsonb_build_object(
        'id', o.id,
        'number', o.number,
        'role', case when o.buyer_id = auth.uid() then 'buyer' else 'seller' end,
        'status', o.status,
        'kind', o.kind,
        'title', o.title,
        'total', o.total,
        'currency', o.currency,
        'quantity', o.quantity,
        'price_type', o.price_type,
        'created_at', o.created_at,
        'due_at', o.due_at,
        'last_message_at', o.last_message_at,
        'unread', o.last_message_at > case when o.buyer_id = auth.uid() then o.buyer_read_at else o.seller_read_at end
                  and m.sender_id is distinct from auth.uid(),
        'offer_id', o.offer_id,
        'cover', s.images[1],
        'has_review', exists (select 1 from public.service_reviews r where r.order_id = o.id),
        'counterpart', public.user_card(case when o.buyer_id = auth.uid() then o.seller_id else o.buyer_id end),
        'last_message', case when m.id is null then null else jsonb_build_object(
          'kind', m.kind,
          'body', left(m.body, 200),
          'is_mine', m.sender_id = auth.uid(),
          'created_at', m.created_at
        ) end
      ) as item
    from public.service_orders o
    left join public.service_offers s on s.id = o.offer_id
    left join lateral (
      select * from public.service_order_messages mm
      where mm.order_id = o.id order by mm.created_at desc limit 1
    ) m on true
    where auth.uid() in (o.buyer_id, o.seller_id)
  ) x;
$$;

-- ---------------------------------------------------------------------------
-- RPC: открыть заказ (детали, лента, отзыв + отметка «прочитано»)
-- ---------------------------------------------------------------------------
create or replace function public.open_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  o      public.service_orders%rowtype;
  s      public.service_offers%rowtype;
  rv     public.service_reviews%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  select * into o from public.service_orders where id = p_order_id;
  if not found or v_uid not in (o.buyer_id, o.seller_id) then
    return null;
  end if;

  update public.service_orders set
    buyer_read_at  = case when v_uid = buyer_id  then now() else buyer_read_at end,
    seller_read_at = case when v_uid = seller_id then now() else seller_read_at end
  where id = o.id;

  select * into s from public.service_offers where id = o.offer_id;
  select * into rv from public.service_reviews where order_id = o.id;

  return jsonb_build_object(
    'id', o.id,
    'number', o.number,
    'role', case when o.buyer_id = v_uid then 'buyer' else 'seller' end,
    'status', o.status,
    'kind', o.kind,
    'title', o.title,
    'price_type', o.price_type,
    'unit_price', o.unit_price,
    'quantity', o.quantity,
    'total', o.total,
    'currency', o.currency,
    'delivery_days', o.delivery_days,
    'revisions', o.revisions,
    'revisions_used', o.revisions_used,
    'requirements', o.requirements,
    'created_at', o.created_at,
    'accepted_at', o.accepted_at,
    'due_at', o.due_at,
    'delivered_at', o.delivered_at,
    'completed_at', o.completed_at,
    'cancelled_at', o.cancelled_at,
    'cancel_reason', o.cancel_reason,
    'offer', case when s.id is null then null else jsonb_build_object('id', s.id, 'cover', s.images[1], 'status', s.status) end,
    'counterpart', public.user_card(case when o.buyer_id = v_uid then o.seller_id else o.buyer_id end),
    'counterpart_read_at', case when o.buyer_id = v_uid then o.seller_read_at else o.buyer_read_at end,
    'review', case when rv.id is null then null else public.review_json(rv) end,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'kind', m.kind,
        'body', m.body,
        'is_mine', m.sender_id = v_uid,
        'created_at', m.created_at
      ) order by m.created_at)
      from (
        select * from public.service_order_messages mm
        where mm.order_id = o.id order by mm.created_at desc limit 500
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: отзыв покупателя и ответ продавца
-- ---------------------------------------------------------------------------
create or replace function public.leave_review(p_order_id uuid, p_rating integer, p_body text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_body  text := nullif(btrim(coalesce(p_body, '')), '');
  o       public.service_orders%rowtype;
  v_id    uuid;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Поставьте оценку от 1 до 5' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Отзыв — не более 2000 символов' using errcode = '22023';
  end if;

  select * into o from public.service_orders where id = p_order_id for update;
  if not found or o.buyer_id <> v_uid then
    raise exception 'Заказ не найден' using errcode = 'P0002';
  end if;
  if o.status <> 'completed' then
    raise exception 'Отзыв можно оставить после завершения заказа' using errcode = '22023';
  end if;
  if o.offer_id is null then
    raise exception 'Услуга удалена продавцом' using errcode = '22023';
  end if;
  if exists (select 1 from public.service_reviews r where r.order_id = o.id) then
    raise exception 'Отзыв по этому заказу уже оставлен' using errcode = '23505';
  end if;

  insert into public.service_reviews (order_id, offer_id, seller_id, buyer_id, rating, body)
  values (o.id, o.offer_id, o.seller_id, v_uid, p_rating, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.reply_review(p_review_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_body  text := btrim(coalesce(p_body, ''));
  r       public.service_reviews%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if char_length(v_body) not between 1 and 2000 then
    raise exception 'Ответ — от 1 до 2000 символов' using errcode = '22023';
  end if;
  select * into r from public.service_reviews where id = p_review_id for update;
  if not found or r.seller_id <> v_uid then
    raise exception 'Отзыв не найден' using errcode = 'P0002';
  end if;
  if r.seller_reply is not null then
    raise exception 'Вы уже ответили на этот отзыв' using errcode = '23505';
  end if;
  update public.service_reviews set seller_reply = v_body, replied_at = now() where id = r.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на выполнение функций
-- ---------------------------------------------------------------------------
revoke execute on function public.offer_has_orders(uuid) from public, anon, authenticated;
revoke execute on function public.service_offers_before_write() from public, anon, authenticated;
revoke execute on function public.service_cart_before_write() from public, anon, authenticated;
revoke execute on function public.service_card(public.service_offers, uuid) from public, anon, authenticated;
revoke execute on function public.review_json(public.service_reviews) from public, anon, authenticated;
revoke execute on function public.search_services(text, public.service_kind, text[], integer, text, integer, numeric, text, boolean, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.get_service(uuid) from public, anon, authenticated;
revoke execute on function public.get_service_seller(text) from public, anon, authenticated;
revoke execute on function public.get_cart() from public, anon, authenticated;
revoke execute on function public.order_post(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.checkout_cart(jsonb) from public, anon, authenticated;
revoke execute on function public.send_order_message(uuid, text) from public, anon, authenticated;
revoke execute on function public.order_action(uuid, text, text, integer) from public, anon, authenticated;
revoke execute on function public.get_my_orders() from public, anon, authenticated;
revoke execute on function public.open_order(uuid) from public, anon, authenticated;
revoke execute on function public.leave_review(uuid, integer, text) from public, anon, authenticated;
revoke execute on function public.reply_review(uuid, text) from public, anon, authenticated;

-- Используется в политике RLS
grant execute on function public.offer_has_orders(uuid) to authenticated;

grant execute on function public.search_services(text, public.service_kind, text[], integer, text, integer, numeric, text, boolean, text, integer, integer) to anon, authenticated;
grant execute on function public.get_service(uuid) to anon, authenticated;
grant execute on function public.get_service_seller(text) to anon, authenticated;
grant execute on function public.get_cart() to authenticated;
grant execute on function public.checkout_cart(jsonb) to authenticated;
grant execute on function public.send_order_message(uuid, text) to authenticated;
grant execute on function public.order_action(uuid, text, text, integer) to authenticated;
grant execute on function public.get_my_orders() to authenticated;
grant execute on function public.open_order(uuid) to authenticated;
grant execute on function public.leave_review(uuid, integer, text) to authenticated;
grant execute on function public.reply_review(uuid, text) to authenticated;
