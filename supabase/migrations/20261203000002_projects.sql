-- =============================================================================
-- ЭТАП 5. Проекты: каталог готовых сайтов, приложений и шаблонов на продажу
--
-- Принципы:
--  * Выставлять проекты могут пользователи с завершённой анкетой
--    (разработчики и компании). Проект можно создать из портфолио.
--  * Черновики видит только автор. Опубликованные и проданные — все.
--  * Вопросы продавцу и обсуждение цены — переписка «покупатель ↔ продавец»
--    по конкретному проекту. Читать её могут только двое участников,
--    писать — только через RPC.
--  * Скриншоты — только из Storage платформы (бакет portfolio, папка автора).
-- =============================================================================

do $$ begin
  create type public.listing_status as enum ('draft', 'published', 'sold', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_license as enum ('personal', 'commercial', 'extended', 'exclusive', 'open_source');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- project_listings — проекты на продажу
-- ---------------------------------------------------------------------------
create table if not exists public.project_listings (
  id                    uuid primary key default gen_random_uuid(),
  seller_id             uuid not null references auth.users (id) on delete cascade,
  portfolio_project_id  uuid references public.portfolio_projects (id) on delete set null,
  title                 text not null check (char_length(title) between 3 and 120),
  summary               text not null check (char_length(summary) between 10 and 300),
  description           text not null check (char_length(description) between 30 and 10000),
  category              text not null check (category in (
    'ecommerce','landing','corporate','saas','crm','web_app','mobile','template','ui_kit','bot','game','other'
  )),
  technologies          text[] not null default '{}' check (cardinality(technologies) <= 30),
  screenshots           text[] not null default '{}' check (cardinality(screenshots) <= 10),
  demo_url              text check (public.is_valid_url(demo_url)),
  video_url             text check (public.is_valid_url(video_url)),
  price                 integer check (price between 0 and 100000000),
  currency              text not null default 'USD' check (currency in ('USD','EUR','KGS','KZT','RUB','UZS')),
  price_negotiable      boolean not null default false,
  license               public.listing_license not null default 'commercial',
  includes_source       boolean not null default true,
  includes_design       boolean not null default false,
  includes_docs         boolean not null default false,
  includes_deploy       boolean not null default false,
  support_days          integer not null default 0 check (support_days between 0 and 365),
  transfer_terms        text check (char_length(transfer_terms) <= 3000),
  status                public.listing_status not null default 'draft',
  published_at          timestamptz,
  search                tsvector,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists project_listings_seller_idx on public.project_listings (seller_id);
create index if not exists project_listings_portfolio_idx on public.project_listings (portfolio_project_id);
create index if not exists project_listings_published_idx on public.project_listings (published_at desc) where status = 'published';
create index if not exists project_listings_search_idx on public.project_listings using gin (search);

-- ---------------------------------------------------------------------------
-- project_favorites — избранное
-- ---------------------------------------------------------------------------
create table if not exists public.project_favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  listing_id  uuid not null references public.project_listings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index if not exists project_favorites_listing_idx on public.project_favorites (listing_id);

-- ---------------------------------------------------------------------------
-- project_inquiries — переписка покупателя с продавцом по проекту
-- ---------------------------------------------------------------------------
create table if not exists public.project_inquiries (
  id               uuid primary key default gen_random_uuid(),
  listing_id       uuid not null references public.project_listings (id) on delete cascade,
  buyer_id         uuid not null references auth.users (id) on delete cascade,
  seller_id        uuid not null references auth.users (id) on delete cascade,
  last_message_at  timestamptz not null default now(),
  buyer_read_at    timestamptz not null default now(),
  seller_read_at   timestamptz not null default 'epoch',
  created_at       timestamptz not null default now(),
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);

create index if not exists project_inquiries_buyer_idx on public.project_inquiries (buyer_id, last_message_at desc);
create index if not exists project_inquiries_seller_idx on public.project_inquiries (seller_id, last_message_at desc);

create table if not exists public.project_inquiry_messages (
  id           uuid primary key default gen_random_uuid(),
  inquiry_id   uuid not null references public.project_inquiries (id) on delete cascade,
  sender_id    uuid not null references auth.users (id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 2000),
  offer_price  integer check (offer_price between 0 and 100000000),
  created_at   timestamptz not null default now()
);

create index if not exists project_inquiry_messages_inquiry_idx on public.project_inquiry_messages (inquiry_id, created_at);
create index if not exists project_inquiry_messages_sender_idx on public.project_inquiry_messages (sender_id, created_at desc);

drop trigger if exists trg_project_listings_updated_at on public.project_listings;
create trigger trg_project_listings_updated_at before update on public.project_listings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Вспомогательные проверки
-- ---------------------------------------------------------------------------

-- Анкета завершена — можно продавать и писать продавцам
create or replace function public.is_onboarded(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = p_user_id and p.onboarding_completed);
$$;

-- У проекта есть переписка (тогда удалять нельзя — только снять с продажи)
create or replace function public.listing_has_inquiries(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.project_inquiries i where i.listing_id = p_listing_id);
$$;

-- ---------------------------------------------------------------------------
-- Триггер проектов: служебные поля, проверки, поисковый индекс
-- ---------------------------------------------------------------------------
create or replace function public.project_listings_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item  text;
  v_list  text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.project_listings l
         where l.seller_id = new.seller_id and l.created_at > now() - interval '1 day') >= 20 then
      raise exception 'Слишком много проектов за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
  else
    if new.seller_id is distinct from old.seller_id then
      raise exception 'Нельзя передать проект другому продавцу' using errcode = '42501';
    end if;
    if old.status <> 'draft' and new.status = 'draft' then
      raise exception 'Опубликованный проект нельзя вернуть в черновики — его можно снять с продажи' using errcode = '22023';
    end if;
  end if;

  -- Проект из портфолио — только из своего
  if new.portfolio_project_id is not null and not exists (
    select 1 from public.portfolio_projects pp where pp.id = new.portfolio_project_id and pp.user_id = new.seller_id
  ) then
    raise exception 'Проект портфолио не найден' using errcode = '42501';
  end if;

  -- Скриншоты — только загруженные через платформу в папку автора
  foreach v_item in array coalesce(new.screenshots, '{}') loop
    if v_item !~ ('/storage/v1/object/public/portfolio/' || new.seller_id::text || '/') then
      raise exception 'Скриншот должен быть загружен через платформу' using errcode = '22023';
    end if;
  end loop;

  -- Технологии: без лишних пробелов и повторов, 1–50 символов
  foreach v_item in array coalesce(new.technologies, '{}') loop
    v_item := btrim(regexp_replace(v_item, '\s+', ' ', 'g'));
    if char_length(v_item) not between 1 and 50 then
      raise exception 'Название технологии должно быть от 1 до 50 символов' using errcode = '22023';
    end if;
    if not exists (select 1 from unnest(v_list) s where lower(s) = lower(v_item)) then
      v_list := v_list || v_item;
    end if;
  end loop;
  new.technologies := v_list;

  new.title := btrim(new.title);
  new.summary := btrim(new.summary);
  new.transfer_terms := nullif(btrim(new.transfer_terms), '');
  if new.license = 'open_source' then
    new.price := 0;
    new.price_negotiable := false;
  end if;

  -- Дату публикации выставляет только сервер
  new.published_at := case when tg_op = 'INSERT' then null else old.published_at end;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;

  new.search :=
    setweight(to_tsvector('russian', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('russian', coalesce(array_to_string(new.technologies, ' '), '') || ' ' || coalesce(new.summary, '')), 'B') ||
    setweight(to_tsvector('russian', coalesce(new.description, '')), 'C');

  return new;
end;
$$;

drop trigger if exists trg_project_listings_before_write on public.project_listings;
create trigger trg_project_listings_before_write
  before insert or update on public.project_listings
  for each row execute function public.project_listings_before_write();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.project_listings         enable row level security;
alter table public.project_favorites        enable row level security;
alter table public.project_inquiries        enable row level security;
alter table public.project_inquiry_messages enable row level security;

drop policy if exists project_listings_select on public.project_listings;
create policy project_listings_select on public.project_listings
  for select to anon, authenticated
  using (status in ('published', 'sold') or seller_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists project_listings_insert_own on public.project_listings;
create policy project_listings_insert_own on public.project_listings
  for insert to authenticated
  with check (seller_id = (select auth.uid()) and (select public.is_onboarded(auth.uid())));

drop policy if exists project_listings_update_own on public.project_listings;
create policy project_listings_update_own on public.project_listings
  for update to authenticated
  using (seller_id = (select auth.uid()))
  with check (seller_id = (select auth.uid()));

drop policy if exists project_listings_delete_own on public.project_listings;
create policy project_listings_delete_own on public.project_listings
  for delete to authenticated
  using (seller_id = (select auth.uid()) and not public.listing_has_inquiries(id));

drop policy if exists project_favorites_select_own on public.project_favorites;
create policy project_favorites_select_own on public.project_favorites
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists project_favorites_insert_own on public.project_favorites;
create policy project_favorites_insert_own on public.project_favorites
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists project_favorites_delete_own on public.project_favorites;
create policy project_favorites_delete_own on public.project_favorites
  for delete to authenticated using (user_id = (select auth.uid()));

-- Переписка: читают только участники. Запись — только через RPC.
drop policy if exists project_inquiries_select on public.project_inquiries;
create policy project_inquiries_select on public.project_inquiries
  for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

drop policy if exists project_inquiry_messages_select on public.project_inquiry_messages;
create policy project_inquiry_messages_select on public.project_inquiry_messages
  for select to authenticated
  using (exists (
    select 1 from public.project_inquiries i
    where i.id = inquiry_id and (i.buyer_id = (select auth.uid()) or i.seller_id = (select auth.uid()))
  ));

revoke insert, update, delete, truncate on
  public.project_listings, public.project_favorites, public.project_inquiries, public.project_inquiry_messages
  from anon;
revoke insert, update, delete, truncate on public.project_inquiries, public.project_inquiry_messages from authenticated;
revoke update, truncate on public.project_favorites from authenticated;
revoke truncate on public.project_listings from authenticated;

-- ---------------------------------------------------------------------------
-- JSON-представления (внутренние)
-- ---------------------------------------------------------------------------

-- Карточка пользователя: то, что видно на опубликованном проекте и в переписке
create or replace function public.user_card(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', coalesce(
      case when p.account_type = 'company' then nullif(c.name, '') end,
      nullif(btrim(p.display_name), ''),
      nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''),
      p.username,
      'Пользователь'
    ),
    'username', p.username,
    'avatar_url', p.avatar_url,
    'account_type', p.account_type,
    'is_verified', coalesce(c.is_verified, false),
    'headline', case when p.account_type = 'developer' then d.headline end
  )
  from public.profiles p
  left join public.company_profiles c on c.user_id = p.id
  left join public.developer_profiles d on d.user_id = p.id
  where p.id = p_user_id;
$$;

create or replace function public.project_card(p_l public.project_listings, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_l.id,
    'title', p_l.title,
    'summary', p_l.summary,
    'category', p_l.category,
    'technologies', to_jsonb(p_l.technologies),
    'cover', p_l.screenshots[1],
    'price', p_l.price,
    'currency', p_l.currency,
    'price_negotiable', p_l.price_negotiable,
    'license', p_l.license,
    'status', p_l.status,
    'published_at', p_l.published_at,
    'has_demo', p_l.demo_url is not null,
    'seller', public.user_card(p_l.seller_id),
    'is_favorite', p_viewer is not null and exists (
      select 1 from public.project_favorites f where f.listing_id = p_l.id and f.user_id = p_viewer
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC: поиск проектов
-- ---------------------------------------------------------------------------
create or replace function public.search_projects(
  p_query           text default null,
  p_categories      text[] default null,
  p_technologies    text[] default null,
  p_licenses        public.listing_license[] default null,
  p_price_max       integer default null,
  p_currency        text default null,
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

  select coalesce(jsonb_agg(t.card order by t.rn), '[]'::jsonb), coalesce(max(t.total), 0)
    into v_items, v_total
  from (
    select
      public.project_card(l, v_uid) as card,
      row_number() over (
        order by
          case when p_sort = 'price_asc' then l.price end asc nulls last,
          case when p_sort = 'price_desc' then l.price end desc nulls last,
          l.published_at desc nulls last,
          l.created_at desc
      ) as rn,
      count(*) over () as total
    from public.project_listings l
    where (l.status = 'published' or (v_fav and l.status = 'sold'))
      and (not v_fav or exists (
        select 1 from public.project_favorites f where f.listing_id = l.id and f.user_id = v_uid
      ))
      and (v_seller is null or l.seller_id = v_seller)
      and (v_q is null or l.search @@ v_tsq or l.title ilike v_like)
      and (coalesce(cardinality(p_categories), 0) = 0 or l.category = any (p_categories))
      and (coalesce(cardinality(p_licenses), 0) = 0 or l.license = any (p_licenses))
      and (p_price_max is null or (
        l.price is not null
        and l.currency = coalesce(p_currency, l.currency)
        and l.price <= p_price_max
      ))
      and (coalesce(cardinality(p_technologies), 0) = 0 or exists (
        select 1 from unnest(l.technologies) s join unnest(p_technologies) q on lower(s) = lower(btrim(q))
      ))
    order by
      case when p_sort = 'price_asc' then l.price end asc nulls last,
      case when p_sort = 'price_desc' then l.price end desc nulls last,
      l.published_at desc nulls last,
      l.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: проект целиком
-- ---------------------------------------------------------------------------
create or replace function public.get_project(p_listing_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  l           public.project_listings%rowtype;
  v_is_owner  boolean;
  v_inquiry   uuid;
begin
  select * into l from public.project_listings where id = p_listing_id;
  if not found then
    return null;
  end if;

  v_is_owner := v_uid is not null and v_uid = l.seller_id;
  if l.status in ('draft', 'archived') and not v_is_owner and not public.is_admin() then
    -- снятый с продажи проект видят только участники переписки
    if l.status = 'draft' or v_uid is null or not exists (
      select 1 from public.project_inquiries i where i.listing_id = l.id and i.buyer_id = v_uid
    ) then
      return null;
    end if;
  end if;

  if v_uid is not null and not v_is_owner then
    select i.id into v_inquiry from public.project_inquiries i where i.listing_id = l.id and i.buyer_id = v_uid;
  end if;

  return public.project_card(l, v_uid) || jsonb_build_object(
    'description', l.description,
    'screenshots', to_jsonb(l.screenshots),
    'demo_url', l.demo_url,
    'video_url', l.video_url,
    'includes_source', l.includes_source,
    'includes_design', l.includes_design,
    'includes_docs', l.includes_docs,
    'includes_deploy', l.includes_deploy,
    'support_days', l.support_days,
    'transfer_terms', l.transfer_terms,
    'is_owner', v_is_owner,
    'inquiries_count', case when v_is_owner then (
      select count(*) from public.project_inquiries i where i.listing_id = l.id
    ) end,
    'my_inquiry_id', v_inquiry,
    'can_contact', v_uid is not null and not v_is_owner and l.status = 'published' and public.is_onboarded(v_uid)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Внутреннее: добавить сообщение в переписку
-- ---------------------------------------------------------------------------
create or replace function public.inquiry_add_message(p_inquiry public.project_inquiries, p_body text, p_offer integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_body  text := btrim(coalesce(p_body, ''));
  v_id    uuid;
begin
  if char_length(v_body) = 0 then
    raise exception 'Напишите сообщение' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'Сообщение — не более 2000 символов' using errcode = '22023';
  end if;
  if p_offer is not null and (p_offer < 0 or p_offer > 100000000) then
    raise exception 'Некорректная сумма' using errcode = '22023';
  end if;
  if (select count(*) from public.project_inquiry_messages m
       where m.sender_id = v_uid and m.created_at > now() - interval '1 day') >= 200 then
    raise exception 'Слишком много сообщений за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  insert into public.project_inquiry_messages (inquiry_id, sender_id, body, offer_price)
  values (p_inquiry.id, v_uid, v_body, p_offer)
  returning id into v_id;

  update public.project_inquiries set
    last_message_at = now(),
    buyer_read_at  = case when v_uid = buyer_id  then now() else buyer_read_at end,
    seller_read_at = case when v_uid = seller_id then now() else seller_read_at end
  where id = p_inquiry.id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: написать продавцу (создаёт переписку или продолжает существующую)
-- ---------------------------------------------------------------------------
create or replace function public.contact_seller(p_listing_id uuid, p_body text, p_offer_price integer default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  l      public.project_listings%rowtype;
  i      public.project_inquiries%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Писать продавцам можно после заполнения анкеты' using errcode = '42501';
  end if;

  select * into l from public.project_listings where id = p_listing_id;
  if not found or l.status <> 'published' then
    raise exception 'Проект не найден или снят с продажи' using errcode = 'P0002';
  end if;
  if l.seller_id = v_uid then
    raise exception 'Это ваш проект' using errcode = '22023';
  end if;

  select * into i from public.project_inquiries where listing_id = l.id and buyer_id = v_uid for update;
  if not found then
    if (select count(*) from public.project_inquiries q
         where q.buyer_id = v_uid and q.created_at > now() - interval '1 day') >= 30 then
      raise exception 'Слишком много новых переписок за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
    insert into public.project_inquiries (listing_id, buyer_id, seller_id)
    values (l.id, v_uid, l.seller_id)
    returning * into i;
  end if;

  perform public.inquiry_add_message(i, p_body, p_offer_price);
  return i.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: ответ в переписке
-- ---------------------------------------------------------------------------
create or replace function public.send_inquiry_message(p_inquiry_id uuid, p_body text, p_offer_price integer default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  i      public.project_inquiries%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  select * into i from public.project_inquiries where id = p_inquiry_id for update;
  if not found or v_uid not in (i.buyer_id, i.seller_id) then
    raise exception 'Переписка не найдена' using errcode = 'P0002';
  end if;
  return public.inquiry_add_message(i, p_body, p_offer_price);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: список переписок пользователя (как покупателя и как продавца)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_inquiries()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.item order by x.last_message_at desc), '[]'::jsonb)
  from (
    select
      i.last_message_at,
      jsonb_build_object(
        'id', i.id,
        'role', case when i.buyer_id = auth.uid() then 'buyer' else 'seller' end,
        'last_message_at', i.last_message_at,
        'unread', i.last_message_at > case when i.buyer_id = auth.uid() then i.buyer_read_at else i.seller_read_at end
                  and m.sender_id is distinct from auth.uid(),
        'listing', jsonb_build_object(
          'id', l.id, 'title', l.title, 'cover', l.screenshots[1],
          'price', l.price, 'currency', l.currency, 'status', l.status
        ),
        'counterpart', public.user_card(case when i.buyer_id = auth.uid() then i.seller_id else i.buyer_id end),
        'last_message', case when m.id is null then null else jsonb_build_object(
          'body', left(m.body, 200),
          'offer_price', m.offer_price,
          'is_mine', m.sender_id = auth.uid(),
          'created_at', m.created_at
        ) end
      ) as item
    from public.project_inquiries i
    join public.project_listings l on l.id = i.listing_id
    left join lateral (
      select * from public.project_inquiry_messages mm
      where mm.inquiry_id = i.id order by mm.created_at desc limit 1
    ) m on true
    where auth.uid() in (i.buyer_id, i.seller_id)
  ) x;
$$;

-- ---------------------------------------------------------------------------
-- RPC: открыть переписку (сообщения + отметка «прочитано»)
-- ---------------------------------------------------------------------------
create or replace function public.open_inquiry(p_inquiry_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  i      public.project_inquiries%rowtype;
  l      public.project_listings%rowtype;
begin
  if v_uid is null then
    raise exception 'Требуется авторизация' using errcode = '42501';
  end if;
  select * into i from public.project_inquiries where id = p_inquiry_id;
  if not found or v_uid not in (i.buyer_id, i.seller_id) then
    return null;
  end if;

  update public.project_inquiries set
    buyer_read_at  = case when v_uid = buyer_id  then now() else buyer_read_at end,
    seller_read_at = case when v_uid = seller_id then now() else seller_read_at end
  where id = i.id;

  select * into l from public.project_listings where id = i.listing_id;

  return jsonb_build_object(
    'id', i.id,
    'role', case when i.buyer_id = v_uid then 'buyer' else 'seller' end,
    'listing', jsonb_build_object(
      'id', l.id, 'title', l.title, 'cover', l.screenshots[1],
      'price', l.price, 'currency', l.currency, 'price_negotiable', l.price_negotiable,
      'license', l.license, 'status', l.status
    ),
    'counterpart', public.user_card(case when i.buyer_id = v_uid then i.seller_id else i.buyer_id end),
    'counterpart_read_at', case when i.buyer_id = v_uid then i.seller_read_at else i.buyer_read_at end,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'body', m.body,
        'offer_price', m.offer_price,
        'is_mine', m.sender_id = v_uid,
        'created_at', m.created_at
      ) order by m.created_at)
      from (
        select * from public.project_inquiry_messages mm
        where mm.inquiry_id = i.id order by mm.created_at desc limit 500
      ) m
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на выполнение функций
-- ---------------------------------------------------------------------------
revoke execute on function public.is_onboarded(uuid) from public, anon, authenticated;
revoke execute on function public.listing_has_inquiries(uuid) from public, anon, authenticated;
revoke execute on function public.project_listings_before_write() from public, anon, authenticated;
revoke execute on function public.user_card(uuid) from public, anon, authenticated;
revoke execute on function public.project_card(public.project_listings, uuid) from public, anon, authenticated;
revoke execute on function public.search_projects(text, text[], text[], public.listing_license[], integer, text, text, boolean, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.get_project(uuid) from public, anon, authenticated;
revoke execute on function public.inquiry_add_message(public.project_inquiries, text, integer) from public, anon, authenticated;
revoke execute on function public.contact_seller(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.send_inquiry_message(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.get_my_inquiries() from public, anon, authenticated;
revoke execute on function public.open_inquiry(uuid) from public, anon, authenticated;

-- Используются в политиках RLS
grant execute on function public.is_onboarded(uuid) to authenticated;
grant execute on function public.listing_has_inquiries(uuid) to authenticated;

grant execute on function public.search_projects(text, text[], text[], public.listing_license[], integer, text, text, boolean, text, integer, integer) to anon, authenticated;
grant execute on function public.get_project(uuid) to anon, authenticated;
grant execute on function public.contact_seller(uuid, text, integer) to authenticated;
grant execute on function public.send_inquiry_message(uuid, text, integer) to authenticated;
grant execute on function public.get_my_inquiries() to authenticated;
grant execute on function public.open_inquiry(uuid) to authenticated;
