import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Bookmark, CalendarDays, FolderGit2, Hash, HelpCircle, Newspaper, PenSquare, UsersRound, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState } from '@/components/ui/display'
import { FEED_PAGE_SIZE, POST_KIND_PLURAL } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CommunityProvider } from '@/features/community/CommunityProvider'
import { useCommunityActions, useMemberGuard } from '@/features/community/context'
import { PostList } from '@/features/community/PostList'
import { cn } from '@/lib/cn'
import { queryKeys } from '@/lib/queryKeys'
import { communityService, type FeedCursor, type FeedFilters } from '@/services/community.service'
import type { FeedTab, PostKind } from '@/types/community'

const TABS: Array<{ id: FeedTab; label: string }> = [
  { id: 'new', label: 'Новое' },
  { id: 'following', label: 'Подписки' },
  { id: 'popular', label: 'Популярное' },
]
const KINDS: PostKind[] = ['post', 'question', 'event', 'showcase']

export default function CommunityPage() {
  return (
    <CommunityProvider>
      <Feed />
    </CommunityProvider>
  )
}

function Feed() {
  const { user, profile } = useAuth()
  const viewerId = user?.id ?? null
  const actions = useCommunityActions()
  const { isMember, isGuest, guard } = useMemberGuard()
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab') as FeedTab | null
  const tab: FeedTab = rawTab && TABS.some((t) => t.id === rawTab) && !(rawTab === 'following' && isGuest) ? rawTab : 'new'
  const rawKind = params.get('kind') as PostKind | null
  const kind = rawKind && KINDS.includes(rawKind) ? rawKind : null
  const tag = params.get('tag')?.trim().replace(/^#/, '').toLowerCase() || null
  const filters: FeedFilters = { tab, kind, tag }

  const query = useInfiniteQuery({
    queryKey: queryKeys.feed(filters, viewerId),
    queryFn: ({ pageParam }) => communityService.feed(filters, pageParam),
    initialPageParam: undefined as FeedCursor,
    getNextPageParam: (last, all): FeedCursor => {
      if (last.length < FEED_PAGE_SIZE) return undefined
      return tab === 'popular' ? { offset: all.length * FEED_PAGE_SIZE } : { before: last[last.length - 1]?.created_at }
    },
  })

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const compose = (k?: PostKind) => guard() && actions.compose({ mode: 'new', kind: k })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-[28px]">Сообщество</h1>
            <p className="mt-1 text-sm text-muted">Публикации, вопросы, события и проекты разработчиков и компаний.</p>
          </div>
        </div>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar src={profile?.avatar_url} name={profile?.display_name || profile?.first_name || profile?.username} size={40} />
            <button
              type="button"
              onClick={() => compose()}
              className="h-11 min-w-0 flex-1 truncate rounded-xl border border-border-strong bg-bg px-4 text-left text-[14.5px] text-subtle transition-colors hover:border-primary"
            >
              {isGuest ? 'Войдите, чтобы публиковать' : isMember ? 'Чем хотите поделиться?' : 'Заполните профиль, чтобы публиковать'}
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Лента" className="flex gap-1 rounded-xl bg-surface-2 p-1">
            {TABS.filter((t) => !(t.id === 'following' && isGuest)).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setParam('tab', t.id === 'new' ? null : t.id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-[13.5px] font-medium transition-colors',
                  tab === t.id ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            <KindChip active={!kind} onClick={() => setParam('kind', null)}>
              Все
            </KindChip>
            {KINDS.map((k) => (
              <KindChip key={k} active={kind === k} onClick={() => setParam('kind', kind === k ? null : k)}>
                {POST_KIND_PLURAL[k]}
              </KindChip>
            ))}
          </div>
        </div>

        {tag && (
          <div className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary-soft px-4 py-2.5 text-sm">
            <Hash className="size-4 text-primary" />
            <span className="flex-1">
              Публикации с тегом <b>#{tag}</b>
            </span>
            <button type="button" onClick={() => setParam('tag', null)} aria-label="Сбросить тег" className="grid size-7 place-items-center rounded-full hover:bg-surface">
              <X className="size-4" />
            </button>
          </div>
        )}

        <PostList
          query={query}
          empty={
            <EmptyState
              icon={<Newspaper className="size-5" />}
              title={tab === 'following' ? 'В ленте подписок пока пусто' : tab === 'popular' ? 'За неделю пока нет популярного' : 'Здесь пока пусто'}
              description={
                tab === 'following'
                  ? 'Подписывайтесь на разработчиков и компании в их профилях — их публикации появятся здесь.'
                  : 'Станьте первым — поделитесь проектом, задайте вопрос или анонсируйте событие.'
              }
              action={
                !isGuest && (
                  <Button size="sm" onClick={() => compose(kind ?? undefined)}>
                    <PenSquare className="size-4" /> Написать
                  </Button>
                )
              }
            />
          }
        />
      </div>

      <aside className="hidden space-y-4 lg:block">
        <div className="sticky top-[calc(var(--header-h)+1.5rem)] space-y-4">
          <PopularTags active={tag} />
          <Card className="p-2">
            <Link to={ROUTES.communityEvents} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
              <CalendarDays className="size-4 text-primary" /> События и хакатоны
            </Link>
            <Link to={ROUTES.communityGroups} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
              <UsersRound className="size-4 text-primary" /> Группы
            </Link>
            {!isGuest && (
              <Link to={ROUTES.communitySaved} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                <Bookmark className="size-4 text-primary" /> Закладки
              </Link>
            )}
          </Card>
        </div>
      </aside>
    </div>
  )
}

function KindChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1 text-[13px] font-medium transition-colors',
        active ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted hover:border-border-strong hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

function PopularTags({ active }: { active: string | null }) {
  const query = useQuery({ queryKey: queryKeys.popularTags(), queryFn: () => communityService.popularTags(), staleTime: 5 * 60_000 })
  if (!query.data?.length) return null
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-sm font-semibold">Популярные теги</h2>
      <div className="flex flex-wrap gap-1.5">
        {query.data.map((t) => (
          <Link
            key={t.tag}
            to={ROUTES.communityTag(t.tag)}
            className={cn(
              'rounded-md px-2 py-0.5 text-[12.5px] font-medium transition-colors',
              active === t.tag ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted hover:bg-primary-soft hover:text-primary',
            )}
          >
            #{t.tag} <span className="opacity-60">{t.count}</span>
          </Link>
        ))}
      </div>
    </Card>
  )
}
