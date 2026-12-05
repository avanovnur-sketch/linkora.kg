import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { CalendarDays, CalendarPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { Select } from '@/components/ui/inputs'
import { EVENT_TYPE_LABELS, FEED_PAGE_SIZE } from '@/constants/community'
import { useAuth } from '@/features/auth/AuthProvider'
import { CommunityProvider } from '@/features/community/CommunityProvider'
import { useCommunityActions, useMemberGuard } from '@/features/community/context'
import { PostList } from '@/features/community/PostList'
import { cn } from '@/lib/cn'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import type { EventType } from '@/types/community'

export default function EventsPage() {
  return (
    <CommunityProvider>
      <Events />
    </CommunityProvider>
  )
}

function Events() {
  const { user } = useAuth()
  const actions = useCommunityActions()
  const { guard, isGuest } = useMemberGuard()
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming')
  const [type, setType] = useState<EventType | null>(null)

  const query = useInfiniteQuery({
    queryKey: queryKeys.events(scope, type, user?.id ?? null),
    queryFn: ({ pageParam }) => communityService.events(scope, type, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < FEED_PAGE_SIZE ? undefined : all.length * FEED_PAGE_SIZE),
  })

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="События и хакатоны"
        description="Митапы, конференции, вебинары, хакатоны и конкурсы. Отмечайте «Пойду», чтобы не пропустить."
        action={
          !isGuest && (
            <Button onClick={() => guard() && actions.compose({ mode: 'new', kind: 'event' })}>
              <CalendarPlus className="size-4" /> Добавить событие
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 rounded-xl bg-surface-2 p-1">
          {(
            [
              ['upcoming', 'Предстоящие'],
              ['past', 'Прошедшие'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={scope === id}
              onClick={() => setScope(id)}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-[13.5px] font-medium transition-colors',
                scope === id ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Select
          aria-label="Тип события"
          value={type ?? ''}
          onChange={(e) => setType((e.target.value || null) as EventType | null)}
          className="h-9 w-auto py-0 text-[13.5px]"
        >
          <option value="">Все типы</option>
          {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((t) => (
            <option key={t} value={t}>
              {EVENT_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>
      </div>

      <PostList
        query={query}
        empty={
          <EmptyState
            icon={<CalendarDays className="size-5" />}
            title={scope === 'upcoming' ? 'Предстоящих событий пока нет' : 'Прошедших событий нет'}
            description={scope === 'upcoming' ? 'Организуете митап или хакатон? Расскажите о нём сообществу.' : undefined}
          />
        }
      />
    </div>
  )
}
