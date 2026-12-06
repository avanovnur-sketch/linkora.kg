import { useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  Clock,
  Flag,
  FolderGit2,
  HelpCircle,
  Link2,
  Lock,
  LogOut,
  MoreHorizontal,
  Newspaper,
  Settings,
  UserPlus,
  UsersRound,
} from 'lucide-react'
import { AnimatedProfileCover } from '@/components/ui/AnimatedWaves'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge, Card, EmptyState } from '@/components/ui/display'
import { HistoryNav } from '@/components/ui/HistoryNav'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { FEED_PAGE_SIZE, GROUP_VISIBILITY } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { CommunityProvider } from '@/features/community/CommunityProvider'
import { useCommunityActions, useMemberGuard } from '@/features/community/context'
import { formatCount, plural } from '@/features/community/format'
import { GroupAvatar } from '@/features/community/GroupAvatar'
import { useGroupCache } from '@/features/community/groupCache'
import { GroupStateBadge } from '@/features/community/GroupCard'
import { GroupMembers } from '@/features/community/GroupMembers'
import { PostList } from '@/features/community/PostList'
import { RichText } from '@/features/community/PostCard'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { ConfirmDialog } from '@/features/messenger/dialogs'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import type { Group, GroupBrief, PostKind } from '@/types/community'
import { formatMonthYear } from '@/utils/format'

type Tab = 'posts' | 'members' | 'requests' | 'banned'

export default function GroupPage() {
  return (
    <CommunityProvider>
      <GroupView />
    </CommunityProvider>
  )
}

function GroupView() {
  const { slug = '' } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.group(slug, user?.id ?? null),
    queryFn: () => communityService.group(slug),
    retry: false,
  })
  usePageTitle(query.data?.name)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <HistoryNav fallback={ROUTES.communityGroups} />
      {query.isPending ? (
        <Card className="overflow-hidden">
          <Skeleton className="h-36 w-full rounded-none" />
          <div className="space-y-3 p-6">
            <Skeleton className="-mt-14 size-24 rounded-2xl" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </Card>
      ) : query.isError || !query.data ? (
        <EmptyState
          icon={<UsersRound className="size-5" />}
          title="Группа не найдена"
          description="Возможно, её удалили или адрес изменился."
          action={
            <Link to={ROUTES.communityGroups}>
              <Button size="sm" variant="outline">
                Все группы
              </Button>
            </Link>
          }
        />
      ) : (
        <GroupContent group={query.data} />
      )}
    </div>
  )
}

function GroupContent({ group }: { group: Group }) {
  const [params, setParams] = useSearchParams()
  const isAdmin = group.my_state === 'owner' || group.my_state === 'admin'
  const canManage = isAdmin || group.is_moderator
  const raw = params.get('tab') as Tab | null
  const tab: Tab = raw === 'members' || ((raw === 'requests' || raw === 'banned') && canManage) ? raw : 'posts'
  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params)
    if (t === 'posts') next.delete('tab')
    else next.set('tab', t)
    setParams(next, { replace: true })
  }

  const tabs: Array<{ id: Tab; label: ReactNode }> = [
    { id: 'posts', label: 'Публикации' },
    { id: 'members', label: <>Участники <span className="tabular-nums text-subtle">{formatCount(group.members_count)}</span></> },
  ]
  if (canManage && group.visibility === 'closed') {
    tabs.push({
      id: 'requests',
      label: (
        <>
          Заявки
          {!!group.pending_count && <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-fg">{group.pending_count}</span>}
        </>
      ),
    })
  }
  if (canManage) tabs.push({ id: 'banned', label: 'Заблокированные' })

  return (
    <>
      <GroupHeader group={group} />
      <SegmentTabs<Tab> label="Разделы группы" value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'posts' && <GroupPosts group={group} />}
      {tab === 'members' &&
        (group.can_view_posts ? (
          <GroupMembers group={group} status="active" />
        ) : (
          <ClosedNotice group={group} what="Участников закрытой группы видят только её участники." />
        ))}
      {tab === 'requests' && <GroupMembers group={group} status="pending" />}
      {tab === 'banned' && <GroupMembers group={group} status="banned" />}
    </>
  )
}

function GroupHeader({ group }: { group: Group }) {
  const toast = useToast()
  const cache = useGroupCache()
  const actions = useCommunityActions()
  const { guard, isGuest } = useMemberGuard()
  const [busy, setBusy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const isAdmin = group.my_state === 'owner' || group.my_state === 'admin'
  const visibility = GROUP_VISIBILITY[group.visibility]

  const run = async (fn: () => Promise<Group>, done: string) => {
    setBusy(true)
    try {
      const next = await fn()
      cache.update(next)
      await cache.refresh(next)
      toast.success(done)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const join = () => {
    if (!guard()) return
    void run(() => communityService.joinGroup(group.id), group.visibility === 'open' ? 'Вы вступили в группу' : 'Заявка отправлена')
  }

  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}${ROUTES.communityGroup(group.slug)}`).then(
      () => toast.success('Ссылка скопирована'),
      () => toast.error('Не удалось скопировать ссылку'),
    )
  }

  const menu: MenuItem[] = [
    { label: 'Скопировать ссылку', icon: <Link2 />, onSelect: copyLink },
    ...(group.my_state === 'admin' || group.my_state === 'member'
      ? [{ type: 'separator' as const }, { label: 'Выйти из группы', icon: <LogOut />, danger: true, onSelect: () => setConfirmLeave(true) }]
      : []),
    ...(!isGuest && group.my_state !== 'owner'
      ? [
          { type: 'separator' as const },
          {
            label: 'Пожаловаться',
            icon: <Flag />,
            danger: true,
            onSelect: () => actions.report({ type: 'group', id: group.id, label: group.name }),
          },
        ]
      : []),
  ]

  return (
    <Card className="group overflow-hidden">
      {group.cover ? (
        <div
          aria-hidden
          className="h-32 bg-cover bg-center sm:h-40"
          style={{ backgroundImage: `url(${communityService.imageUrl(group.cover)})` }}
        />
      ) : (
        <AnimatedProfileCover className="h-32 sm:h-40" />
      )}
      <div className="relative px-5 pb-6 sm:px-8">
        <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
          <GroupAvatar group={group} size={96} className="ring-4 ring-surface" />
          <div className="min-w-0 flex-1 sm:pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold sm:text-[28px]">{group.name}</h1>
              <Badge tone={group.visibility === 'closed' ? 'warning' : 'neutral'}>
                {group.visibility === 'closed' && <Lock className="size-3" />} {visibility.label}
              </Badge>
            </div>
            <p className="mt-0.5 text-[13.5px] text-muted">
              {formatCount(group.members_count)} {plural(group.members_count, 'участник', 'участника', 'участников')} ·{' '}
              {formatCount(group.posts_count)} {plural(group.posts_count, 'публикация', 'публикации', 'публикаций')} · с{' '}
              {formatMonthYear(group.created_at)}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pb-1">
            <GroupStateBadge state={group.my_state} />
            {group.my_state === null && (
              <Button loading={busy} onClick={join}>
                <UserPlus className="size-4" /> {group.visibility === 'open' ? 'Вступить' : 'Подать заявку'}
              </Button>
            )}
            {group.my_state === 'pending' && (
              <Button variant="outline" loading={busy} onClick={() => void run(() => communityService.leaveGroup(group.id), 'Заявка отозвана')}>
                <Clock className="size-4" /> Отозвать заявку
              </Button>
            )}
            {group.my_state === 'banned' && <Badge tone="danger">Доступ ограничен</Badge>}
            {(isAdmin || group.is_moderator) && (
              <Link to={ROUTES.communityGroupEdit(group.slug)}>
                <Button variant="outline">
                  <Settings className="size-4" /> Настройки
                </Button>
              </Link>
            )}
            <DropdownMenu
              label="Действия с группой"
              items={menu}
              trigger={(p) => (
                <button {...p} type="button" aria-label="Ещё" className="grid size-10 place-items-center rounded-lg border border-border text-muted hover:bg-surface-2 hover:text-fg">
                  <MoreHorizontal className="size-[18px]" />
                </button>
              )}
            />
          </div>
        </div>

        {group.description && <RichText text={group.description} className="mt-5 max-w-3xl text-[15px] leading-relaxed" />}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            Владелец:
            {group.owner.username ? (
              <Link to={ROUTES.publicProfile(group.owner.username)} className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-primary">
                <Avatar src={group.owner.avatar_url} name={group.owner.name} size={20} /> {group.owner.name}
              </Link>
            ) : (
              <span className="font-medium text-fg">{group.owner.name}</span>
            )}
          </span>
          {group.tags.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {group.tags.map((t) => (
                <Link key={t} to={`${ROUTES.communityGroups}?q=${encodeURIComponent('#' + t)}`} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[12px] hover:text-primary">
                  #{t}
                </Link>
              ))}
            </span>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        title="Выйти из группы?"
        description={
          group.visibility === 'closed'
            ? 'Публикации группы станут недоступны. Чтобы вернуться, понадобится новая заявка.'
            : 'Вы сможете вступить снова в любой момент.'
        }
        confirmLabel="Выйти"
        danger
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => run(() => communityService.leaveGroup(group.id), 'Вы вышли из группы')}
      />
    </Card>
  )
}

function ClosedNotice({ group, what }: { group: Group; what: string }) {
  return (
    <EmptyState
      icon={<Lock className="size-5" />}
      title="Закрытая группа"
      description={
        group.my_state === 'pending'
          ? 'Заявка отправлена — после одобрения администратором здесь появятся публикации.'
          : group.my_state === 'banned'
            ? 'Администраторы группы ограничили вам доступ.'
            : `${what} Подайте заявку, чтобы вступить.`
      }
    />
  )
}

function GroupPosts({ group }: { group: Group }) {
  const { user, profile } = useAuth()
  const actions = useCommunityActions()
  const [kind, setKind] = useState<PostKind | null>(null)
  const brief: GroupBrief = { id: group.id, slug: group.slug, name: group.name, avatar: group.avatar, visibility: group.visibility }

  const query = useInfiniteQuery({
    queryKey: queryKeys.groupFeed(group.id, kind, user?.id ?? null),
    queryFn: ({ pageParam }) => communityService.groupFeed(group.id, kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < FEED_PAGE_SIZE ? undefined : last[last.length - 1]?.created_at),
    enabled: group.can_view_posts,
  })

  if (!group.can_view_posts) return <ClosedNotice group={group} what="Публикации видят только участники." />

  const compose = (k?: PostKind) => actions.compose({ mode: 'new', kind: k, group: brief })

  return (
    <div className="space-y-4">
      {group.can_post && (
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar src={profile?.avatar_url} name={profile?.display_name || profile?.first_name || profile?.username} size={40} />
            <button
              type="button"
              onClick={() => compose()}
              className="h-11 min-w-0 flex-1 truncate rounded-xl border border-border-strong bg-bg px-4 text-left text-[14.5px] text-subtle transition-colors hover:border-primary"
            >
              Написать в группу…
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            <Button variant="ghost" size="sm" onClick={() => compose('question')}>
              <HelpCircle className="size-4 text-warning" /> Вопрос
            </Button>
            <Button variant="ghost" size="sm" onClick={() => compose('event')}>
              <CalendarDays className="size-4 text-primary" /> Событие
            </Button>
            <Button variant="ghost" size="sm" onClick={() => compose('showcase')}>
              <FolderGit2 className="size-4 text-success" /> Проект на отзыв
            </Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-1">
        {([null, 'post', 'question', 'event', 'showcase'] as const).map((k) => (
          <button
            key={k ?? 'all'}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={
              kind === k
                ? 'rounded-full border border-primary bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary'
                : 'rounded-full border border-border px-3 py-1 text-[13px] font-medium text-muted hover:border-border-strong hover:text-fg'
            }
          >
            {k === null ? 'Все' : k === 'post' ? 'Посты' : k === 'question' ? 'Вопросы' : k === 'event' ? 'События' : 'Проекты'}
          </button>
        ))}
      </div>

      <PostList
        query={query}
        hideGroup
        empty={
          <EmptyState
            icon={<Newspaper className="size-5" />}
            title="В группе пока нет публикаций"
            description={group.can_post ? 'Начните обсуждение — задайте вопрос или поделитесь находкой.' : 'Вступите в группу, чтобы публиковать.'}
          />
        }
      />
    </div>
  )
}
