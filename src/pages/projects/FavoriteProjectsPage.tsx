import { Link } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { ProjectCardItem } from '@/features/projects/ProjectCardItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { PROJECTS_PAGE_SIZE, projectsService } from '@/services/projects.service'

export default function FavoriteProjectsPage() {
  const { user } = useAuth()
  const results = useInfiniteQuery({
    queryKey: queryKeys.projectsFavorites(user!.id),
    queryFn: ({ pageParam }) => projectsService.search({ favoritesOnly: true }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === PROJECTS_PAGE_SIZE ? loaded : undefined
    },
  })
  const items = results.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <>
      <PageHeader title="Избранные проекты" description="Проекты, которые вы отметили сердечком." />
      {results.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : results.isError ? (
        <ErrorState description={getErrorMessage(results.error)} onRetry={() => results.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Heart className="size-5" />}
          title="В избранном пусто"
          description="Нажмите на сердечко у проекта, чтобы вернуться к нему позже."
          action={
            <Link to={ROUTES.projects}>
              <Button size="sm">Смотреть проекты</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((p) => (
              <ProjectCardItem key={p.id} project={p} />
            ))}
          </div>
          {results.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                Показать ещё
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
