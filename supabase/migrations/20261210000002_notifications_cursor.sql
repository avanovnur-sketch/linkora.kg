-- =============================================================================
-- Уведомления: устойчивая подгрузка страниц.
-- Время создания — момент вставки (а не начала транзакции), курсор — пара (время, id),
-- чтобы уведомления с одинаковым временем не терялись между страницами.
-- =============================================================================

alter table public.notifications alter column created_at set default clock_timestamp();

drop index if exists public.notifications_user_idx;
create index notifications_user_idx on public.notifications (user_id, created_at desc, id desc);

drop function if exists public.list_notifications(timestamptz, int, boolean);

create or replace function public.list_notifications(
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit int default 20,
  p_unread_only boolean default false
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
    select jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc, t.id desc)
    from (
      select n.id, n.type, n.entity_id, n.data, n.read_at, n.created_at,
        case when a.id is null then null else jsonb_build_object(
          'id', a.id, 'username', a.username, 'display_name', a.display_name, 'avatar_url', a.avatar_url
        ) end as actor
      from public.notifications n
      left join public.profiles a on a.id = n.actor_id
      where n.user_id = v_uid
        and (p_before is null
             or n.created_at < p_before
             or (p_before_id is not null and n.created_at = p_before and n.id < p_before_id))
        and (not coalesce(p_unread_only, false) or n.read_at is null)
      order by n.created_at desc, n.id desc
      limit v_limit
    ) t
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_notifications(timestamptz, uuid, int, boolean) from public, anon, authenticated;
grant execute on function public.list_notifications(timestamptz, uuid, int, boolean) to authenticated;
