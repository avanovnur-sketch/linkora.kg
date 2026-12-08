-- Этап 2: профиль «как в LinkedIn».
--  1) подтверждение навыков коллегами;
--  2) рекомендации от коллег (публикуются только после одобрения владельцем профиля);
--  3) просмотры профиля (кто и сколько смотрел за 30 дней, можно смотреть анонимно);
--  4) отзывы о работодателях (публикуются сразу, компания может ответить,
--     любой может пожаловаться, администратор может скрыть).
-- Новые таблицы закрыты для прямого доступа: всё идёт через функции с проверками.
-- Существующие данные не меняются; в user_preferences добавляется одно поле.

-- Новые типы уведомлений (старые остаются)
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'job_application', 'application_status', 'order_new', 'order_status', 'review_new', 'inquiry_new',
  'post_comment', 'comment_reply', 'post_reaction', 'answer_accepted', 'follow', 'group_request',
  'group_accepted', 'course_request', 'course_access', 'course_completed', 'assignment_submitted',
  'assignment_reviewed', 'job_alert', 'job_expiring', 'job_expired',
  'skill_endorsed', 'recommendation_new', 'recommendation_published',
  'company_review_new', 'company_review_reply'
]));

-- ---------------------------------------------------------------------------
-- Общие проверки
-- ---------------------------------------------------------------------------

-- id профиля по username, если текущий зритель может его видеть (те же правила, что в get_public_profile)
create or replace function public.visible_profile_id(p_username text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p       public.profiles%rowtype;
  v_level public.visibility_level;
begin
  select * into p from public.profiles where username = lower(btrim(coalesce(p_username, '')));
  if not found then
    return null;
  end if;
  if not p.onboarding_completed and p.id is distinct from auth.uid() and not public.is_admin() then
    return null;
  end if;
  select v.profile_level into v_level from public.profile_visibility v where v.user_id = p.id;
  if not public.viewer_can_see(p.id, coalesce(v_level, 'private')) then
    return null;
  end if;
  return p.id;
end;
$$;

-- Виден ли зрителю раздел профиля (skills, experience …)
create or replace function public.can_see_profile_field(p_owner uuid, p_field text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.viewer_can_see(
    p_owner,
    coalesce((select v.field_levels->>p_field from public.profile_visibility v where v.user_id = p_owner), 'public')::public.visibility_level
  );
$$;

revoke all on function public.visible_profile_id(text) from public, anon, authenticated;
revoke all on function public.can_see_profile_field(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Подтверждение навыков
-- ---------------------------------------------------------------------------

create table public.skill_endorsements (
  developer_skill_id uuid not null references public.developer_skills(id) on delete cascade,
  endorser_id        uuid not null references public.profiles(id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (developer_skill_id, endorser_id)
);
create index skill_endorsements_endorser_idx on public.skill_endorsements (endorser_id, created_at);
alter table public.skill_endorsements enable row level security;
revoke all on public.skill_endorsements from anon, authenticated;

-- Подтвердить навык (p_on = true) или снять подтверждение. Возвращает число подтверждений навыка.
create or replace function public.endorse_skill(p_username text, p_skill text, p_on boolean default true)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid;
  v_ds    uuid;
  v_name  text;
  v_rows  integer;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Сначала заполните свой профиль' using errcode = '42501';
  end if;

  v_owner := public.visible_profile_id(p_username);
  if v_owner is null
     or not exists (select 1 from public.profiles p where p.id = v_owner and p.account_type = 'developer')
     or not public.can_see_profile_field(v_owner, 'skills') then
    raise exception 'Профиль не найден' using errcode = 'P0002';
  end if;
  if v_owner = v_uid then
    raise exception 'Свои навыки подтверждать нельзя' using errcode = '22023';
  end if;
  if public.is_blocked_between(v_uid, v_owner) then
    raise exception 'Действие недоступно' using errcode = '42501';
  end if;

  select ds.id, s.name into v_ds, v_name
  from public.developer_skills ds join public.skills s on s.id = ds.skill_id
  where ds.user_id = v_owner and lower(s.name) = lower(btrim(coalesce(p_skill, '')));
  if v_ds is null then
    raise exception 'Навык не найден в профиле' using errcode = 'P0002';
  end if;

  if coalesce(p_on, true) then
    if (select count(*) from public.skill_endorsements e
         where e.endorser_id = v_uid and e.created_at > now() - interval '1 day') >= 100 then
      raise exception 'Слишком много подтверждений за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
    insert into public.skill_endorsements (developer_skill_id, endorser_id)
    values (v_ds, v_uid)
    on conflict do nothing;
    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      perform public.notify(v_owner, v_uid, 'skill_endorsed', v_ds, jsonb_build_object('skill', v_name), true);
    end if;
  else
    delete from public.skill_endorsements where developer_skill_id = v_ds and endorser_id = v_uid;
  end if;

  return (select count(*) from public.skill_endorsements e where e.developer_skill_id = v_ds);
end;
$$;

-- Подтверждения навыков профиля: число, подтвердил ли зритель, последние трое подтвердивших
create or replace function public.get_profile_endorsements(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid := public.visible_profile_id(p_username);
begin
  if v_owner is null or not public.can_see_profile_field(v_owner, 'skills') then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'skill', s.name,
      'count', x.cnt,
      'endorsed_by_me', x.mine,
      'endorsers', x.top
    ) order by x.cnt desc, s.name)
    from public.developer_skills ds
    join public.skills s on s.id = ds.skill_id
    cross join lateral (
      select
        count(*) as cnt,
        coalesce(bool_or(e.endorser_id = v_uid), false) as mine,
        (select coalesce(jsonb_agg(public.user_card(t.endorser_id) order by t.created_at desc), '[]'::jsonb)
           from (select e2.endorser_id, e2.created_at from public.skill_endorsements e2
                 where e2.developer_skill_id = ds.id order by e2.created_at desc limit 3) t) as top
      from public.skill_endorsements e
      where e.developer_skill_id = ds.id
    ) x
    where ds.user_id = v_owner and x.cnt > 0
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Рекомендации
-- ---------------------------------------------------------------------------

create table public.profile_recommendations (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  author_id    uuid not null references public.profiles(id) on delete cascade,
  relationship text not null check (relationship in ('colleague', 'manager', 'report', 'client', 'mentor', 'student', 'other')),
  body         text not null check (char_length(body) between 50 and 2000),
  status       text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint profile_recommendations_unique unique (recipient_id, author_id),
  constraint profile_recommendations_not_self check (recipient_id <> author_id)
);
create index profile_recommendations_author_idx on public.profile_recommendations (author_id, created_at);
create index profile_recommendations_recipient_idx on public.profile_recommendations (recipient_id, status);
alter table public.profile_recommendations enable row level security;
revoke all on public.profile_recommendations from anon, authenticated;

-- Написать или исправить рекомендацию. После правки она снова ждёт одобрения.
create or replace function public.write_recommendation(p_username text, p_relationship text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid;
  v_body  text := btrim(regexp_replace(coalesce(p_body, ''), '\n{3,}', E'\n\n', 'g'));
  v_id    uuid;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Сначала заполните свой профиль' using errcode = '42501';
  end if;
  v_owner := public.visible_profile_id(p_username);
  if v_owner is null or not exists (select 1 from public.profiles p where p.id = v_owner and p.account_type = 'developer') then
    raise exception 'Профиль не найден' using errcode = 'P0002';
  end if;
  if v_owner = v_uid then
    raise exception 'Себе рекомендацию написать нельзя' using errcode = '22023';
  end if;
  if public.is_blocked_between(v_uid, v_owner) then
    raise exception 'Действие недоступно' using errcode = '42501';
  end if;
  if p_relationship is null or p_relationship not in ('colleague', 'manager', 'report', 'client', 'mentor', 'student', 'other') then
    raise exception 'Укажите, откуда вы знаете этого человека' using errcode = '22023';
  end if;
  if char_length(v_body) < 50 or char_length(v_body) > 2000 then
    raise exception 'Рекомендация — от 50 до 2000 символов' using errcode = '22023';
  end if;
  if (select count(*) from public.profile_recommendations r
       where r.author_id = v_uid and r.updated_at > now() - interval '1 day') >= 10 then
    raise exception 'Слишком много рекомендаций за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  insert into public.profile_recommendations (recipient_id, author_id, relationship, body)
  values (v_owner, v_uid, p_relationship, v_body)
  on conflict (recipient_id, author_id) do update
    set relationship = excluded.relationship,
        body = excluded.body,
        status = 'pending',
        decided_at = null,
        updated_at = now()
  returning id into v_id;

  perform public.notify(v_owner, v_uid, 'recommendation_new', v_id, '{}'::jsonb, true);
  return v_id;
end;
$$;

-- Владелец профиля публикует или скрывает рекомендацию
create or replace function public.set_recommendation_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r     public.profile_recommendations%rowtype;
begin
  select * into r from public.profile_recommendations where id = p_id for update;
  if r.id is null or r.recipient_id is distinct from v_uid then
    raise exception 'Рекомендация не найдена' using errcode = '42501';
  end if;
  if p_status not in ('published', 'hidden') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  update public.profile_recommendations
     set status = p_status, decided_at = now()
   where id = p_id;
  if p_status = 'published' and r.status <> 'published' then
    perform public.notify(r.author_id, v_uid, 'recommendation_published', r.id, '{}'::jsonb, true);
  end if;
end;
$$;

-- Удалить рекомендацию: автор или владелец профиля
create or replace function public.delete_recommendation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  delete from public.profile_recommendations r
  where r.id = p_id and (r.author_id = v_uid or r.recipient_id = v_uid);
  if not found then
    raise exception 'Рекомендация не найдена' using errcode = '42501';
  end if;
end;
$$;

-- Рекомендации профиля: всем — опубликованные; владельцу — все со статусом; автору — его собственная
create or replace function public.get_profile_recommendations(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_owner    uuid := public.visible_profile_id(p_username);
  v_is_owner boolean;
begin
  if v_owner is null then
    return null;
  end if;
  v_is_owner := v_uid is not null and v_uid = v_owner;
  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'relationship', r.relationship,
        'body', r.body,
        'status', case when v_is_owner or r.author_id = v_uid then r.status end,
        'created_at', r.created_at,
        'updated_at', r.updated_at,
        'is_mine', r.author_id = v_uid,
        'author', public.user_card(r.author_id)
      ) order by (r.status = 'pending') desc, r.updated_at desc)
      from public.profile_recommendations r
      where r.recipient_id = v_owner
        and (r.status = 'published' or v_is_owner or r.author_id = v_uid)
    ), '[]'::jsonb),
    'published_count', (select count(*) from public.profile_recommendations r where r.recipient_id = v_owner and r.status = 'published'),
    'pending_count', case when v_is_owner then (
      select count(*) from public.profile_recommendations r where r.recipient_id = v_owner and r.status = 'pending'
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Просмотры профиля
-- ---------------------------------------------------------------------------

-- «Смотреть профили анонимно»: владелец увидит просмотр, но не имя
alter table public.user_preferences
  add column browse_anonymously boolean not null default false;

create table public.profile_views (
  profile_id     uuid not null references public.profiles(id) on delete cascade,
  viewer_id      uuid not null references public.profiles(id) on delete cascade,
  viewed_on      date not null default current_date,
  last_viewed_at timestamptz not null default now(),
  primary key (profile_id, viewed_on, viewer_id)
);
create index profile_views_viewer_idx on public.profile_views (viewer_id);
alter table public.profile_views enable row level security;
revoke all on public.profile_views from anon, authenticated;

-- Отметить просмотр (один на зрителя в день). Гости и свой профиль не считаются.
create or replace function public.record_profile_view(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid;
begin
  if v_uid is null or not public.is_onboarded(v_uid) then
    return;
  end if;
  v_owner := public.visible_profile_id(p_username);
  if v_owner is null or v_owner = v_uid then
    return;
  end if;

  insert into public.profile_views (profile_id, viewer_id)
  values (v_owner, v_uid)
  on conflict (profile_id, viewed_on, viewer_id) do update set last_viewed_at = now();

  -- Храним полгода
  delete from public.profile_views
  where profile_id = v_owner and viewed_on < current_date - 180;
end;
$$;

-- Мои просмотры: за 7 и 30 дней, по дням за 14 дней, последние 20 зрителей
create or replace function public.get_my_profile_views()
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
  return jsonb_build_object(
    'views_7', (select count(*) from public.profile_views v where v.profile_id = v_uid and v.viewed_on > current_date - 7),
    'views_prev_7', (select count(*) from public.profile_views v
                      where v.profile_id = v_uid and v.viewed_on <= current_date - 7 and v.viewed_on > current_date - 14),
    'views_30', (select count(*) from public.profile_views v where v.profile_id = v_uid and v.viewed_on > current_date - 30),
    'viewers_30', (select count(distinct v.viewer_id) from public.profile_views v where v.profile_id = v_uid and v.viewed_on > current_date - 30),
    'companies_30', (select count(distinct v.viewer_id) from public.profile_views v
                      join public.profiles p on p.id = v.viewer_id
                      where v.profile_id = v_uid and v.viewed_on > current_date - 30 and p.account_type = 'company'),
    'by_day', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'count', coalesce(c.cnt, 0)) order by d)
      from generate_series(current_date - 13, current_date, interval '1 day') d
      left join (
        select v.viewed_on, count(*) as cnt from public.profile_views v
        where v.profile_id = v_uid and v.viewed_on > current_date - 14
        group by v.viewed_on
      ) c on c.viewed_on = d::date
    ),
    'viewers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'viewed_at', t.last_at,
        'anonymous', t.anon,
        'account_type', case when t.anon then null else t.account_type end,
        'user', case when t.anon then null else public.user_card(t.viewer_id) end
      ) order by t.last_at desc)
      from (
        select v.viewer_id, max(v.last_viewed_at) as last_at, p.account_type,
               coalesce(bool_or(up.browse_anonymously), false) as anon
        from public.profile_views v
        join public.profiles p on p.id = v.viewer_id
        left join public.user_preferences up on up.user_id = v.viewer_id
        where v.profile_id = v_uid and v.viewed_on > current_date - 30
          and not public.is_blocked_between(v_uid, v.viewer_id)
        group by v.viewer_id, p.account_type
        order by max(v.last_viewed_at) desc
        limit 20
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Отзывы о работодателях
-- ---------------------------------------------------------------------------

create table public.company_reviews (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.profiles(id) on delete cascade,
  author_id     uuid not null references public.profiles(id) on delete cascade,
  relation      text not null check (relation in ('employee', 'former_employee', 'intern', 'contractor', 'candidate')),
  position      text check (position is null or char_length(position) between 1 and 100),
  rating        smallint not null check (rating between 1 and 5),
  title         text not null check (char_length(title) between 5 and 120),
  pros          text not null check (char_length(pros) between 20 and 3000),
  cons          text not null check (char_length(cons) between 20 and 3000),
  is_anonymous  boolean not null default true,
  status        text not null default 'published' check (status in ('published', 'hidden')),
  moderated_at  timestamptz,
  moderated_by  uuid references auth.users(id) on delete set null,
  company_reply text check (company_reply is null or char_length(company_reply) between 1 and 2000),
  replied_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint company_reviews_unique unique (company_id, author_id),
  constraint company_reviews_not_self check (company_id <> author_id)
);
create index company_reviews_company_idx on public.company_reviews (company_id, status, created_at desc);
create index company_reviews_author_idx on public.company_reviews (author_id, updated_at);
create index company_reviews_moderated_by_idx on public.company_reviews (moderated_by);
alter table public.company_reviews enable row level security;
revoke all on public.company_reviews from anon, authenticated;

-- Написать или исправить отзыв (один на компанию). Пишут специалисты с заполненным профилем.
create or replace function public.write_company_review(
  p_company_username text,
  p_relation text,
  p_position text,
  p_rating integer,
  p_title text,
  p_pros text,
  p_cons text,
  p_anonymous boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_company uuid;
  v_title   text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  v_pros    text := btrim(regexp_replace(coalesce(p_pros, ''), '\n{3,}', E'\n\n', 'g'));
  v_cons    text := btrim(regexp_replace(coalesce(p_cons, ''), '\n{3,}', E'\n\n', 'g'));
  v_pos     text := nullif(btrim(regexp_replace(coalesce(p_position, ''), '\s+', ' ', 'g')), '');
  v_anon    boolean := coalesce(p_anonymous, true);
  v_id      uuid;
  v_new     boolean;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.onboarding_completed and p.account_type = 'developer') then
    raise exception 'Отзывы о работодателях оставляют специалисты с заполненным профилем' using errcode = '42501';
  end if;
  v_company := public.visible_profile_id(p_company_username);
  if v_company is null or not exists (select 1 from public.profiles p where p.id = v_company and p.account_type = 'company') then
    raise exception 'Компания не найдена' using errcode = 'P0002';
  end if;
  if p_relation is null or p_relation not in ('employee', 'former_employee', 'intern', 'contractor', 'candidate') then
    raise exception 'Укажите, как вы связаны с компанией' using errcode = '22023';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Поставьте оценку от 1 до 5' using errcode = '22023';
  end if;
  if char_length(v_title) not between 5 and 120 then
    raise exception 'Заголовок — от 5 до 120 символов' using errcode = '22023';
  end if;
  if char_length(v_pros) not between 20 and 3000 or char_length(v_cons) not between 20 and 3000 then
    raise exception 'Плюсы и минусы — от 20 до 3000 символов каждый' using errcode = '22023';
  end if;
  if char_length(coalesce(v_pos, '')) > 100 then
    raise exception 'Должность — не длиннее 100 символов' using errcode = '22023';
  end if;
  if (select count(*) from public.company_reviews r
       where r.author_id = v_uid and r.updated_at > now() - interval '1 day') >= 5 then
    raise exception 'Слишком много отзывов за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  insert into public.company_reviews (company_id, author_id, relation, position, rating, title, pros, cons, is_anonymous)
  values (v_company, v_uid, p_relation, v_pos, p_rating, v_title, v_pros, v_cons, v_anon)
  on conflict (company_id, author_id) do update
    set relation = excluded.relation,
        position = excluded.position,
        rating = excluded.rating,
        title = excluded.title,
        pros = excluded.pros,
        cons = excluded.cons,
        is_anonymous = excluded.is_anonymous,
        updated_at = now()
  returning id, (xmax = 0) into v_id, v_new;

  if v_new then
    -- Анонимный отзыв приходит без имени автора
    perform public.notify(v_company, case when v_anon then null else v_uid end, 'company_review_new', v_id,
      jsonb_build_object('title', v_title, 'rating', p_rating), true);
  end if;
  return v_id;
end;
$$;

-- Удалить свой отзыв
create or replace function public.delete_company_review(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.company_reviews r where r.id = p_id and r.author_id = auth.uid();
  if not found then
    raise exception 'Отзыв не найден' using errcode = '42501';
  end if;
end;
$$;

-- Ответ компании на отзыв (пустой текст — удалить ответ)
create or replace function public.reply_company_review(p_id uuid, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_reply text := nullif(btrim(regexp_replace(coalesce(p_reply, ''), '\n{3,}', E'\n\n', 'g')), '');
  r       public.company_reviews%rowtype;
begin
  select * into r from public.company_reviews where id = p_id for update;
  if r.id is null or r.company_id is distinct from v_uid or r.status <> 'published' then
    raise exception 'Отзыв не найден' using errcode = '42501';
  end if;
  if char_length(coalesce(v_reply, '')) > 2000 then
    raise exception 'Ответ — не длиннее 2000 символов' using errcode = '22023';
  end if;
  update public.company_reviews
     set company_reply = v_reply, replied_at = case when v_reply is null then null else now() end
   where id = p_id;
  if v_reply is not null and r.company_reply is null then
    perform public.notify(r.author_id, v_uid, 'company_review_reply', r.id,
      jsonb_build_object('title', r.title), true);
  end if;
end;
$$;

-- Модерация: администратор скрывает или возвращает отзыв
create or replace function public.moderate_company_review(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Недостаточно прав' using errcode = '42501';
  end if;
  if p_status not in ('published', 'hidden') then
    raise exception 'Недопустимый статус' using errcode = '22023';
  end if;
  update public.company_reviews
     set status = p_status, moderated_at = now(), moderated_by = auth.uid()
   where id = p_id;
  if not found then
    raise exception 'Отзыв не найден' using errcode = 'P0002';
  end if;
end;
$$;

-- Отзывы о компании: средняя оценка, распределение, список (анонимные — без автора)
create or replace function public.get_company_reviews(p_username text, p_limit integer default 20, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_company  uuid := public.visible_profile_id(p_username);
  v_admin    boolean := public.is_admin();
  v_limit    integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset   integer := greatest(coalesce(p_offset, 0), 0);
begin
  if v_company is null or not exists (select 1 from public.profiles p where p.id = v_company and p.account_type = 'company') then
    return null;
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.company_reviews r where r.company_id = v_company and r.status = 'published'),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.company_reviews r where r.company_id = v_company and r.status = 'published'),
    'distribution', (
      select jsonb_object_agg(g::text, coalesce(c.cnt, 0))
      from generate_series(1, 5) g
      left join (
        select r.rating, count(*) as cnt from public.company_reviews r
        where r.company_id = v_company and r.status = 'published' group by r.rating
      ) c on c.rating = g
    ),
    'is_company', v_uid is not null and v_uid = v_company,
    'my_review_id', (select r.id from public.company_reviews r where r.company_id = v_company and r.author_id = v_uid),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'relation', t.relation,
        'position', t.position,
        'rating', t.rating,
        'title', t.title,
        'pros', t.pros,
        'cons', t.cons,
        'is_anonymous', t.is_anonymous,
        'status', case when t.author_id = v_uid or v_admin then t.status end,
        'author', case when t.is_anonymous and t.author_id is distinct from v_uid and not v_admin then null else public.user_card(t.author_id) end,
        'is_mine', t.author_id = v_uid,
        'company_reply', t.company_reply,
        'replied_at', t.replied_at,
        'created_at', t.created_at,
        'updated_at', t.updated_at
      ) order by t.created_at desc)
      from (
        select r.* from public.company_reviews r
        where r.company_id = v_company and (r.status = 'published' or r.author_id = v_uid or v_admin)
        order by r.created_at desc
        limit v_limit offset v_offset
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Жалобы: можно пожаловаться на отзыв о компании и на рекомендацию
-- ---------------------------------------------------------------------------

alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type = any (array['message', 'user', 'chat', 'post', 'comment', 'group', 'company_review', 'recommendation']));

create or replace function public.report_content(p_target_type text, p_target_id uuid, p_reason text, p_details text default null)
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
  cr         public.company_reviews%rowtype;
  rec        public.profile_recommendations%rowtype;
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
  elsif p_target_type = 'company_review' then
    select * into cr from public.company_reviews where id = p_target_id and status = 'published';
    if not found then
      raise exception 'Отзыв не найден' using errcode = 'P0002';
    end if;
    if cr.author_id = v_uid then
      raise exception 'Нельзя пожаловаться на свой отзыв' using errcode = '22023';
    end if;
    v_snapshot := jsonb_build_object('company_id', cr.company_id, 'author_id', cr.author_id, 'rating', cr.rating,
                                     'title', cr.title, 'pros', cr.pros, 'cons', cr.cons, 'created_at', cr.created_at);
  elsif p_target_type = 'recommendation' then
    select * into rec from public.profile_recommendations where id = p_target_id and status = 'published';
    if not found then
      raise exception 'Рекомендация не найдена' using errcode = 'P0002';
    end if;
    if rec.author_id = v_uid then
      raise exception 'Нельзя пожаловаться на свою рекомендацию' using errcode = '22023';
    end if;
    v_snapshot := jsonb_build_object('recipient_id', rec.recipient_id, 'author_id', rec.author_id,
                                     'body', rec.body, 'created_at', rec.created_at);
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
-- Счётчики профиля: + рекомендации и оценка работодателя
-- ---------------------------------------------------------------------------

create or replace function public.get_profile_stats(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  p        public.profiles%rowtype;
  vis      public.profile_visibility%rowtype;
  can_certificates boolean;
begin
  select * into p from public.profiles where username = lower(p_username);
  if not found then
    return null;
  end if;
  if not p.onboarding_completed and p.id is distinct from v_uid and not public.is_admin() then
    return null;
  end if;

  select * into vis from public.profile_visibility where user_id = p.id;
  if not found then
    vis.profile_level := 'private';
    vis.field_levels := '{}'::jsonb;
  end if;
  if not public.viewer_can_see(p.id, vis.profile_level) then
    return null;
  end if;

  can_certificates := public.viewer_can_see(
    p.id, coalesce(coalesce(vis.field_levels, '{}'::jsonb)->>'certificates', 'public')::public.visibility_level
  );

  return jsonb_build_object(
    'services', (select count(*) from public.service_offers s where s.seller_id = p.id and s.status = 'published'),
    'completed_orders', (select count(*) from public.service_orders o where o.seller_id = p.id and o.status = 'completed'),
    'clients', (select count(distinct o.buyer_id) from public.service_orders o where o.seller_id = p.id and o.status = 'completed'),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.service_reviews r where r.seller_id = p.id),
    'reviews', (select count(*) from public.service_reviews r where r.seller_id = p.id),
    'projects', (select count(*) from public.project_listings l where l.seller_id = p.id and l.status in ('published', 'sold')),
    'projects_sold', (select count(*) from public.project_listings l where l.seller_id = p.id and l.status = 'sold'),
    'courses_taught', (select count(*) from public.courses c where c.author_id = p.id and c.status = 'published'),
    'students', (
      select count(distinct e.student_id)
      from public.course_enrollments e join public.courses c on c.id = e.course_id
      where c.author_id = p.id and c.status = 'published' and e.status = 'active'
    ),
    'courses_completed', case when can_certificates then (
      select count(*) from public.course_enrollments e
      where e.student_id = p.id and e.status = 'active' and e.completed_at is not null
    ) end,
    'jobs_open', (select count(*) from public.jobs j
                  where j.company_id = p.id and j.status = 'published' and (j.expires_at is null or j.expires_at > now())),
    'groups', (
      select count(*) from public.group_members gm join public.groups g on g.id = gm.group_id
      where gm.user_id = p.id and gm.status = 'active' and g.deleted_at is null and g.visibility = 'open'
    ),
    'recommendations', (select count(*) from public.profile_recommendations r where r.recipient_id = p.id and r.status = 'published'),
    'employer_reviews', (select count(*) from public.company_reviews r where r.company_id = p.id and r.status = 'published'),
    'employer_rating', (select round(avg(r.rating)::numeric, 1) from public.company_reviews r where r.company_id = p.id and r.status = 'published')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Права на функции
-- ---------------------------------------------------------------------------

revoke all on function public.endorse_skill(text, text, boolean) from public, anon, authenticated;
revoke all on function public.get_profile_endorsements(text) from public, anon, authenticated;
revoke all on function public.write_recommendation(text, text, text) from public, anon, authenticated;
revoke all on function public.set_recommendation_status(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_recommendation(uuid) from public, anon, authenticated;
revoke all on function public.get_profile_recommendations(text) from public, anon, authenticated;
revoke all on function public.record_profile_view(text) from public, anon, authenticated;
revoke all on function public.get_my_profile_views() from public, anon, authenticated;
revoke all on function public.write_company_review(text, text, text, integer, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.delete_company_review(uuid) from public, anon, authenticated;
revoke all on function public.reply_company_review(uuid, text) from public, anon, authenticated;
revoke all on function public.moderate_company_review(uuid, text) from public, anon, authenticated;
revoke all on function public.get_company_reviews(text, integer, integer) from public, anon, authenticated;

-- Чтение — всем (видимость проверяется внутри), действия — только вошедшим
grant execute on function public.get_profile_endorsements(text) to anon, authenticated;
grant execute on function public.get_profile_recommendations(text) to anon, authenticated;
grant execute on function public.get_company_reviews(text, integer, integer) to anon, authenticated;
grant execute on function public.endorse_skill(text, text, boolean) to authenticated;
grant execute on function public.write_recommendation(text, text, text) to authenticated;
grant execute on function public.set_recommendation_status(uuid, text) to authenticated;
grant execute on function public.delete_recommendation(uuid) to authenticated;
grant execute on function public.record_profile_view(text) to authenticated;
grant execute on function public.get_my_profile_views() to authenticated;
grant execute on function public.write_company_review(text, text, text, integer, text, text, text, boolean) to authenticated;
grant execute on function public.delete_company_review(uuid) to authenticated;
grant execute on function public.reply_company_review(uuid, text) to authenticated;
grant execute on function public.moderate_company_review(uuid, text) to authenticated;
