import { useState } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, Check, Crown, MoreHorizontal, ShieldCheck, ShieldOff, UserMinus, UsersRound, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge, Card, EmptyState, Spinner } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { useToast } from '@/components/ui/Toast'
import { GROUP_ROLE_LABELS, MEMBERS_PAGE_SIZE } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { ConfirmDialog } from '@/features/messenger/dialogs'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import type { Group, GroupMember, GroupMemberAction, MemberStatus } from '@/types/community'
import { formatAgo } from './format'
import { useGroupCache } from './groupCache'

const DONE: Record<GroupMemberAction, string> = {
  approve: 'Заявка одобрена',
  decline: 'Заявка отклонена',
  remove: 'Участник исключён',
  ban: 'Пользователь заблокирован в группе',
  unban: 'Блокировка снята',
  make_admin: 'Назначен администратор',
  remove_admin: 'Права администратора сняты',
  transfer: 'Группа передана новому владельцу',
}

type Confirm = { member: GroupMember; action: 'remove' | 'ban' | 'transfer' } | null

/** Участники, заявки или заблокированные — со всеми действиями администратора */
export function GroupMembers({ group, status }: { group: Group; status: MemberStatus }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const cache = useGroupCache()
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const isOwner = group.my_state === 'owner'
  const isAdmin = isOwner || group.my_state === 'admin'
  const [now] = useState(() => Date.now())

  const query = useInfiniteQuery({
    queryKey: queryKeys.groupMembers(group.id, status, user?.id ?? null),
    queryFn: ({ pageParam }) => communityService.groupMembers(group.id, status, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < MEMBERS_PAGE_SIZE ? undefined : all.length * MEMBERS_PAGE_SIZE),
  })

  const act = async (m: GroupMember, action: GroupMemberAction) => {
    setBusy(m.id)
    try {
      const next = await communityService.manageMember(group.id, m.id, action)
      cache.update(next)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['community', 'group-members', group.id] }),
        action === 'transfer' ? cache.refresh(next) : Promise.resolve(),
      ])
      toast.success(DONE[action])
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  if (query.isPending) {
    return (
      <div className="flex justify-center py-10">
        <Spinner label="Загрузка…" />
      </div>
    )
  }
  if (query.isError) {
    return <ErrorState title="Не удалось загрузить список" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  }
  const members = query.data.pages.flat()
  if (members.length === 0) {
    return (
      <EmptyState
        icon={<UsersRound className="size-5" />}
        title={status === 'pending' ? 'Новых заявок нет' : status === 'banned' ? 'Заблокированных нет' : 'Участников пока нет'}
      />
    )
  }

  const menuFor = (m: GroupMember): MenuItem[] => {
    const items: MenuItem[] = []
    if (isOwner && m.role === 'member') items.push({ label: 'Сделать администратором', icon: <ShieldCheck />, onSelect: () => void act(m, 'make_admin') })
    if (isOwner && m.role === 'admin') items.push({ label: 'Снять права администратора', icon: <ShieldOff />, onSelect: () => void act(m, 'remove_admin') })
    if (isOwner) items.push({ label: 'Передать группу', icon: <Crown />, onSelect: () => setConfirm({ member: m, action: 'transfer' }) })
    if (m.role === 'member' || isOwner) {
      if (items.length) items.push({ type: 'separator' })
      items.push({ label: 'Исключить', icon: <UserMinus />, danger: true, onSelect: () => setConfirm({ member: m, action: 'remove' }) })
      items.push({ label: 'Заблокировать в группе', icon: <Ban />, danger: true, onSelect: () => setConfirm({ member: m, action: 'ban' }) })
    }
    return items
  }

  return (
    <Card className="divide-y divide-border">
      {members.map((m) => {
        const menu = isAdmin && status === 'active' && m.role !== 'owner' && m.id !== user?.id ? menuFor(m) : []
        return (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar src={m.avatar_url} name={m.name} size={40} square={m.account_type === 'company'} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {m.username ? (
                  <Link to={ROUTES.publicProfile(m.username)} className="truncate font-medium hover:text-primary">
                    {m.name}
                  </Link>
                ) : (
                  <span className="truncate font-medium">{m.name}</span>
                )}
                {m.role !== 'member' && status === 'active' && <Badge tone={m.role === 'owner' ? 'primary' : 'neutral'}>{GROUP_ROLE_LABELS[m.role]}</Badge>}
              </div>
              <p className="truncate text-[12.5px] text-subtle">
                {m.headline && <>{m.headline} · </>}
                {status === 'pending' ? 'заявка ' : status === 'banned' ? 'заблокирован ' : 'в группе '}
                {formatAgo(m.since, now)}
              </p>
            </div>

            {status === 'pending' && isAdmin && (
              <div className="flex shrink-0 gap-1.5">
                <Button size="sm" loading={busy === m.id} onClick={() => void act(m, 'approve')}>
                  <Check className="size-4" /> Принять
                </Button>
                <Button size="sm" variant="ghost" disabled={busy === m.id} onClick={() => void act(m, 'decline')} aria-label="Отклонить">
                  <X className="size-4" />
                </Button>
              </div>
            )}
            {status === 'banned' && isAdmin && (
              <Button size="sm" variant="outline" loading={busy === m.id} onClick={() => void act(m, 'unban')}>
                Разблокировать
              </Button>
            )}
            {menu.length > 0 && (
              <DropdownMenu
                label="Действия с участником"
                items={menu}
                trigger={(p) => (
                  <button {...p} type="button" aria-label="Действия" disabled={busy === m.id} className="grid size-9 shrink-0 place-items-center rounded-lg text-subtle hover:bg-surface-2 hover:text-fg">
                    {busy === m.id ? <Spinner /> : <MoreHorizontal className="size-[18px]" />}
                  </button>
                )}
              />
            )}
          </div>
        )
      })}
      {query.hasNextPage && (
        <div className="flex justify-center p-3">
          <Button variant="ghost" size="sm" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Показать ещё
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title={
          confirm?.action === 'transfer'
            ? `Передать группу — ${confirm.member.name}?`
            : confirm?.action === 'ban'
              ? `Заблокировать ${confirm.member.name}?`
              : `Исключить ${confirm?.member.name ?? ''}?`
        }
        description={
          confirm?.action === 'transfer'
            ? 'Новый владелец получит все права, а вы станете администратором. Вернуть группу сможет только он.'
            : confirm?.action === 'ban'
              ? 'Пользователь покинет группу и не сможет вступить снова или комментировать её публикации, пока вы не снимете блокировку.'
              : 'Пользователь покинет группу, но сможет вступить снова.'
        }
        confirmLabel={confirm?.action === 'transfer' ? 'Передать' : confirm?.action === 'ban' ? 'Заблокировать' : 'Исключить'}
        danger={confirm?.action !== 'transfer'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (confirm) await act(confirm.member, confirm.action)
        }}
      />
    </Card>
  )
}
