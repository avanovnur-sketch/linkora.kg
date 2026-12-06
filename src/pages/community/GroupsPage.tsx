import { useDeferredValue, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Plus, Search, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/inputs'
import { GROUPS_PAGE_SIZE } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMemberGuard } from '@/features/community/context'
import { GroupCard, GroupCardSkeleton } from '@/features/community/GroupCard'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'

type Scope = 'all' | 'mine'

export default function GroupsPage() {
  const { user } = useAuth()
  const { isGuest, guard } = useMemberGuard()
  const [params, setParams] = useSearchParams()
  const scope: Scope = params.get('tab') === 'mine' && !isGuest ? 'mine' : 'all'
  const [search, setSearch] = useState(params.get('q') ?? '')
  const q = useDeferredValue(search.trim())

  const query = useInfiniteQuery({
    queryKey: queryKeys.groups(scope, q, user?.id ?? null),
    queryFn: ({ pageParam }) => communityService.groups(scope, q, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length < GROUPS_PAGE_SIZE ? undefined : all.length * GROUPS_PAGE_SIZE),
  })

  const setScope = (s: Scope) => {
    const next = new URLSearchParams(params)
    if (s === 'all') next.delete('tab')
    else next.set('tab', s)
    setParams(next, { replace: true })
  }

  const createButton = (
    <Link
      to={ROUTES.communityGroupNew}
      onClick={(e) => {
        if (!guard()) e.preventDefault()
      }}
    >
      <Button>
        <Plus className="size-4" /> Создать группу
      </Button>
    </Link>
  )

  const groups = query.data?.pages.flat() ?? []

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Группы"
        description="Сообщества по технологиям, городам и интересам. Открытые — для всех, закрытые — по заявке."
        action={createButton}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SegmentTabs<Scope>
          label="Группы"
          value={scope}
          onChange={setScope}
          tabs={isGuest ? [{ id: 'all', label: 'Все группы' }] : [{ id: 'all', label: 'Все группы' }, { id: 'mine', label: 'Мои группы' }]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Название, описание или #тег"
            aria-label="Поиск групп"
            className="pl-9"
          />
        </div>
      </div>

      {query.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <GroupCardSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState title="Не удалось загрузить группы" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="size-5" />}
          title={q ? 'Ничего не нашлось' : scope === 'mine' ? 'Вы пока не состоите в группах' : 'Групп пока нет'}
          description={
            q
              ? 'Попробуйте другое название или тег.'
              : scope === 'mine'
                ? 'Найдите группу по интересам во вкладке «Все группы» или создайте свою.'
                : 'Создайте первую — по технологии, городу или профессии.'
          }
          action={!q && createButton}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <GroupCard key={g.id} group={g} />
            ))}
          </div>
          {query.hasNextPage && (
            <div className="flex justify-center pt-6">
              <Button variant="outline" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
                Показать ещё
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
