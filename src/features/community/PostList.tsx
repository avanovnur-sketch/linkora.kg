import type { ReactNode } from 'react'
import type { UseInfiniteQueryResult, InfiniteData } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { getErrorMessage } from '@/lib/errors'
import type { Post } from '@/types/community'
import { PostCard } from './PostCard'

export function PostSkeleton() {
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3.5 w-4/5" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </Card>
  )
}

/** Лента публикаций с подгрузкой по кнопке */
export function PostList({
  query,
  empty,
  hideGroup,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Post[], unknown>, Error>
  empty: ReactNode
  /** Не показывать «в группе …» (лента самой группы) */
  hideGroup?: boolean
}) {
  if (query.isPending) {
    return (
      <div className="space-y-4">
        <PostSkeleton />
        <PostSkeleton />
      </div>
    )
  }
  if (query.isError) {
    return <ErrorState title="Не удалось загрузить публикации" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  }
  const posts = query.data.pages.flat()
  if (posts.length === 0) return <>{empty}</>
  return (
    <div className="space-y-4">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} hideGroup={hideGroup} />
      ))}
      {query.hasNextPage ? (
        <div className="flex justify-center pt-2">
          <Button variant="outline" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Показать ещё
          </Button>
        </div>
      ) : (
        posts.length > 5 && <p className="py-4 text-center text-[13px] text-subtle">Вы всё посмотрели</p>
      )}
    </div>
  )
}
