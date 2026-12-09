import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { getErrorMessage } from '@/lib/errors'

type ListQuery = {
  isPending: boolean
  isError: boolean
  error: unknown
  refetch: () => unknown
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => unknown
}

/** Состояния списка панели: загрузка, ошибка, пусто, элементы и «Показать ещё» */
export function AdminListView<T>({
  q,
  items,
  count,
  empty,
  emptyIcon,
  render,
}: {
  q: ListQuery
  items: T[]
  count: number
  empty: string
  emptyIcon: ReactNode
  render: (item: T) => ReactNode
}) {
  if (q.isPending)
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  if (!items.length) return <EmptyState icon={emptyIcon} title={empty} />
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted">Всего: {count}</p>
      {items.map(render)}
      {q.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Показать ещё
          </Button>
        </div>
      )}
    </div>
  )
}
