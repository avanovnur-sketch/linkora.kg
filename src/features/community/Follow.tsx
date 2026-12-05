import { useState } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { UserCheck, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Spinner } from '@/components/ui/display'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import type { FollowStats, FollowUser } from '@/types/community'
import { useMemberGuard } from './context'
import { formatCount, plural } from './format'

type ListKind = 'followers' | 'following'

/** Счётчики подписчиков и кнопка «Подписаться» в профиле */
export function FollowBar({ username, isOwner }: { username: string; isOwner: boolean }) {
  const { user } = useAuth()
  const viewerId = user?.id ?? null
  const key = queryKeys.followStats(username, viewerId)
  const queryClient = useQueryClient()
  const toast = useToast()
  const { guard } = useMemberGuard()
  const [busy, setBusy] = useState(false)
  const [list, setList] = useState<ListKind | null>(null)
  const stats = useQuery({ queryKey: key, queryFn: () => communityService.followStats(username) })

  if (!stats.data) return null
  const s = stats.data

  const toggle = async () => {
    if (!guard() || busy) return
    setBusy(true)
    try {
      const next = await communityService.follow(s.user_id, !s.i_follow)
      queryClient.setQueryData<FollowStats>(key, next)
      void queryClient.invalidateQueries({ queryKey: ['community', 'follow-list'] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'feed'] })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-4 text-sm">
        <span>
          <b className="tabular-nums">{formatCount(s.posts)}</b> <span className="text-muted">{plural(s.posts, 'публикация', 'публикации', 'публикаций')}</span>
        </span>
        <button type="button" onClick={() => setList('followers')} className="hover:text-primary">
          <b className="tabular-nums">{formatCount(s.followers)}</b>{' '}
          <span className="text-muted">{plural(s.followers, 'подписчик', 'подписчика', 'подписчиков')}</span>
        </button>
        <button type="button" onClick={() => setList('following')} className="hover:text-primary">
          <b className="tabular-nums">{formatCount(s.following)}</b> <span className="text-muted">{plural(s.following, 'подписка', 'подписки', 'подписок')}</span>
        </button>
      </div>
      {!isOwner && (
        <Button size="sm" variant={s.i_follow ? 'secondary' : 'primary'} loading={busy} onClick={() => void toggle()}>
          {s.i_follow ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
          {s.i_follow ? 'Вы подписаны' : s.follows_me ? 'Подписаться в ответ' : 'Подписаться'}
        </Button>
      )}
      {list && <FollowListModal username={username} kind={list} onKind={setList} onClose={() => setList(null)} />}
    </div>
  )
}

function FollowListModal({
  username,
  kind,
  onKind,
  onClose,
}: {
  username: string
  kind: ListKind
  onKind: (k: ListKind) => void
  onClose: () => void
}) {
  const { user } = useAuth()
  const viewerId = user?.id ?? null
  const key = queryKeys.followList(username, kind, viewerId)
  const queryClient = useQueryClient()
  const toast = useToast()
  const { guard } = useMemberGuard()
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => communityService.followList(username, kind, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < 30 ? undefined : all.length * 30),
  })

  const toggle = async (u: FollowUser) => {
    if (!guard()) return
    try {
      const next = await communityService.follow(u.id, !u.i_follow)
      queryClient.setQueryData<InfiniteData<FollowUser[], number>>(key, (d) =>
        d ? { ...d, pages: d.pages.map((p) => p.map((x) => (x.id === u.id ? { ...x, i_follow: next.i_follow } : x))) } : d,
      )
      void queryClient.invalidateQueries({ queryKey: ['community', 'follow-stats'] })
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const people = query.data?.pages.flat() ?? []

  return (
    <Modal open onClose={onClose} title="Подписки" size="sm">
      <div role="tablist" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        {(['followers', 'following'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => onKind(k)}
            className={
              kind === k
                ? 'rounded-lg bg-surface py-1.5 text-sm font-medium shadow-card'
                : 'rounded-lg py-1.5 text-sm font-medium text-muted hover:text-fg'
            }
          >
            {k === 'followers' ? 'Подписчики' : 'Подписки'}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <div className="grid place-items-center py-8">
          <Spinner />
        </div>
      ) : people.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{kind === 'followers' ? 'Подписчиков пока нет' : 'Пока ни на кого не подписан'}</p>
      ) : (
        <ul className="-mx-1 max-h-[60dvh] space-y-1 overflow-y-auto">
          {people.map((u) => (
            <li key={u.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
              <Avatar src={u.avatar_url} name={u.name} size={38} square={u.account_type === 'company'} />
              <div className="min-w-0 flex-1">
                {u.username ? (
                  <Link to={ROUTES.publicProfile(u.username)} onClick={onClose} className="block truncate text-sm font-medium hover:text-primary">
                    {u.name}
                  </Link>
                ) : (
                  <p className="truncate text-sm font-medium">{u.name}</p>
                )}
                {u.headline && <p className="truncate text-[12px] text-subtle">{u.headline}</p>}
              </div>
              {u.id !== viewerId && (
                <Button size="sm" variant={u.i_follow ? 'secondary' : 'outline'} onClick={() => void toggle(u)}>
                  {u.i_follow ? 'Вы подписаны' : 'Подписаться'}
                </Button>
              )}
            </li>
          ))}
          {query.hasNextPage && (
            <li className="flex justify-center pt-2">
              <Button variant="ghost" size="sm" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                Показать ещё
              </Button>
            </li>
          )}
        </ul>
      )}
    </Modal>
  )
}
