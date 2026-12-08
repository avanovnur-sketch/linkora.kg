-- Поиск специалистов и компаний (каталог людей).
-- Только новая функция чтения: таблицы, данные и права на таблицы не меняются.
--
-- Правила приватности — те же, что у get_public_profile:
--  * в выдаче только завершившие онбординг профили, которые зритель вправе открыть
--    (profile_level; «закрытые» и «только для зарегистрированных» для гостя не показываются);
--  * поля и фильтры по скрытым разделам не работают: если город, навыки или статусы
--    скрыты от зрителя, профиль не находится по ним и они не попадают в карточку;
--  * пользователи, заблокировавшие друг друга, друг друга не видят.

create or replace function public.search_people(
  p_type            public.account_type,
  p_query           text default null,
  p_specializations text[] default null,
  p_skills          text[] default null,
  p_work_statuses   text[] default null,
  p_work_formats    text[] default null,
  p_activities      public.company_activity[] default null,
  p_city            text default null,
  p_verified_only   boolean default false,
  p_sort            text default 'new',
  p_limit           integer default 20,
  p_offset          integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_q      text := nullif(btrim(left(coalesce(p_query, ''), 100)), '');
  v_city   text := nullif(btrim(left(coalesce(p_city, ''), 80)), '');
  v_like   text;
  v_skills text[];
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
  v_items  jsonb;
  v_total  bigint;
begin
  if p_type is null then
    raise exception 'Не указан тип профиля' using errcode = '22023';
  end if;

  if v_q is not null then
    v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  -- Не больше 10 навыков в фильтре, без пустых и повторов
  select (array_agg(x order by x))[1:10] into v_skills
  from (
    select distinct lower(btrim(left(s, 60))) as x
    from unnest(coalesce(p_skills, '{}'::text[])) s
    where btrim(s) <> ''
  ) t;

  with candidates as (
    select
      p.id, p.username, p.avatar_url, p.created_at, p.city, p.country,
      coalesce(
        case when p.account_type = 'company' then nullif(btrim(c.name), '') end,
        nullif(btrim(p.display_name), ''),
        nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''),
        p.username
      ) as name,
      p.first_name, p.last_name, p.display_name,
      d.headline, d.specializations, d.other_specialization, d.work_statuses, d.work_formats,
      d.open_to_relocation, d.desired_position,
      c.name as company_name, c.activity_type, c.industry, c.company_size, c.is_verified, c.short_description,
      f.can_location, f.can_skills, f.can_work, f.can_about, f.can_portfolio
    from public.profiles p
    left join public.profile_visibility vis on vis.user_id = p.id
    left join public.developer_profiles d on d.user_id = p.id and p.account_type = 'developer'
    left join public.company_profiles c on c.user_id = p.id and p.account_type = 'company'
    cross join lateral (
      select
        public.viewer_can_see(p.id, coalesce(vis.field_levels->>'location', 'public')::public.visibility_level) as can_location,
        public.viewer_can_see(p.id, coalesce(vis.field_levels->>'skills', 'public')::public.visibility_level) as can_skills,
        public.viewer_can_see(p.id, coalesce(vis.field_levels->>'work_preferences', 'public')::public.visibility_level) as can_work,
        public.viewer_can_see(p.id, coalesce(vis.field_levels->>'about', 'public')::public.visibility_level) as can_about,
        public.viewer_can_see(p.id, coalesce(vis.field_levels->>'portfolio', 'public')::public.visibility_level) as can_portfolio
    ) f
    where p.account_type = p_type
      and p.onboarding_completed
      and p.username is not null
      and public.viewer_can_see(p.id, coalesce(vis.profile_level, 'private'))
      and (v_uid is null or v_uid = p.id or not public.is_blocked_between(v_uid, p.id))
  ),
  scored as (
    select
      x.*,
      -- Сколько навыков из фильтра есть у специалиста (только если навыки видны)
      case when x.can_skills and v_skills is not null then (
        select count(*) from public.developer_skills ds
        join public.skills sk on sk.id = ds.skill_id
        where ds.user_id = x.id and lower(sk.name) = any (v_skills)
      ) else 0 end as matched
    from candidates x
    where
      -- Текстовый запрос: имя, @username, заголовок, компания и видимые разделы
      (v_q is null
        or x.name ilike v_like
        or x.username ilike v_like
        or concat_ws(' ', x.first_name, x.last_name) ilike v_like
        or x.display_name ilike v_like
        or x.headline ilike v_like
        or x.other_specialization ilike v_like
        or (x.can_work and x.desired_position ilike v_like)
        or x.industry ilike v_like
        or (x.can_about and x.short_description ilike v_like)
        or (x.can_skills and exists (
          select 1 from public.developer_skills ds
          join public.skills sk on sk.id = ds.skill_id
          where ds.user_id = x.id and sk.name ilike v_like
        )))
      -- Город — только если местоположение открыто зрителю
      and (v_city is null or (x.can_location and lower(btrim(x.city)) = lower(v_city)))
      -- Фильтры специалистов
      and (coalesce(cardinality(p_specializations), 0) = 0 or x.specializations && p_specializations)
      and (coalesce(cardinality(p_work_statuses), 0) = 0 or (x.can_work and x.work_statuses && p_work_statuses))
      and (coalesce(cardinality(p_work_formats), 0) = 0 or (x.can_work and x.work_formats && p_work_formats))
      -- Фильтры компаний
      and (coalesce(cardinality(p_activities), 0) = 0 or x.activity_type = any (p_activities))
      and (not coalesce(p_verified_only, false) or coalesce(x.is_verified, false))
  ),
  filtered as (
    select s.* from scored s
    where v_skills is null or s.matched > 0
  )
  select coalesce(jsonb_agg(t.card order by t.rn), '[]'::jsonb), coalesce(max(t.total), 0)
    into v_items, v_total
  from (
    select
      row_number() over (
        order by
          s.matched desc,
          case when p_sort = 'name' then lower(s.name) end asc,
          s.created_at desc,
          s.id
      ) as rn,
      count(*) over () as total,
      case when p_type = 'developer' then jsonb_strip_nulls(jsonb_build_object(
        'id', s.id,
        'username', s.username,
        'name', s.name,
        'avatar_url', s.avatar_url,
        'account_type', 'developer',
        'headline', s.headline,
        'specializations', to_jsonb(coalesce(s.specializations, '{}'::text[])),
        'other_specialization', s.other_specialization,
        'city', case when s.can_location then s.city end,
        'country', case when s.can_location then s.country end,
        'work_statuses', case when s.can_work then to_jsonb(coalesce(s.work_statuses, '{}'::text[])) end,
        'work_formats', case when s.can_work then to_jsonb(coalesce(s.work_formats, '{}'::text[])) end,
        'open_to_relocation', case when s.can_work then s.open_to_relocation end,
        'skills', case when s.can_skills then coalesce((
          select jsonb_agg(z.name order by z.hit desc, z.level desc, z.name)
          from (
            select sk.name, ds.level, (v_skills is not null and lower(sk.name) = any (v_skills)) as hit
            from public.developer_skills ds join public.skills sk on sk.id = ds.skill_id
            where ds.user_id = s.id
            order by hit desc, ds.level desc, sk.name
            limit 8
          ) z
        ), '[]'::jsonb) end,
        'skills_count', case when s.can_skills then (
          select count(*) from public.developer_skills ds where ds.user_id = s.id
        ) end,
        'matched_skills', case when v_skills is not null then s.matched end,
        'portfolio_count', case when s.can_portfolio then (
          select count(*) from public.portfolio_projects pp where pp.user_id = s.id
        ) end,
        'member_since', s.created_at
      ))
      else jsonb_strip_nulls(jsonb_build_object(
        'id', s.id,
        'username', s.username,
        'name', s.name,
        'avatar_url', s.avatar_url,
        'account_type', 'company',
        'activity_type', s.activity_type,
        'industry', s.industry,
        'company_size', s.company_size,
        'is_verified', coalesce(s.is_verified, false),
        'short_description', case when s.can_about then s.short_description end,
        'city', case when s.can_location then s.city end,
        'country', case when s.can_location then s.country end,
        'open_jobs', (select count(*) from public.jobs j where j.company_id = s.id and j.status = 'published'),
        'member_since', s.created_at
      ))
      end as card
    from filtered s
    order by
      s.matched desc,
      case when p_sort = 'name' then lower(s.name) end asc,
      s.created_at desc,
      s.id
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

revoke all on function public.search_people(
  public.account_type, text, text[], text[], text[], text[], public.company_activity[], text, boolean, text, integer, integer
) from public, anon, authenticated;
grant execute on function public.search_people(
  public.account_type, text, text[], text[], text[], text[], public.company_activity[], text, boolean, text, integer, integer
) to anon, authenticated;
