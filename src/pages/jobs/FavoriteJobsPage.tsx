import { Link } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { JobCardItem } from '@/features/jobs/JobCardItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { JOBS_PAGE_SIZE, jobsService } from '@/services/jobs.service'

export default function FavoriteJobsPage() {
  const { user } = useAuth()
  const results = useInfiniteQuery({
    queryKey: queryKeys.jobsFavorites(user!.id),
    queryFn: ({ pageParam }) => jobsService.search({ favoritesOnly: true }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === JOBS_PAGE_SIZE ? loaded : undefined
    },
  })
  const items = results.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <>
      <PageHeader title="Избранные вакансии" description="Вакансии, которые вы отметили сердечком." />
      <div className="space-y-4">
        {results.isPending ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : results.isError ? (
          <ErrorState description={getErrorMessage(results.error)} onRetry={() => results.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-5" />}
            title="В избранном пусто"
            description="Нажмите на сердечко у вакансии, чтобы вернуться к ней позже."
            action={
              <Link to={ROUTES.jobs}>
                <Button size="sm">Найти вакансии</Button>
              </Link>
            }
          />
        ) : (
          <>
            {items.map((job) => (
              <JobCardItem key={job.id} job={job} />
            ))}
            {results.hasNextPage && (
              <div className="flex justify-center">
                <Button variant="outline" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                  Показать ещё
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
