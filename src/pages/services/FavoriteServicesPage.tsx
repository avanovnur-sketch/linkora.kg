import { Link } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { ServiceCardItem } from '@/features/services/ServiceCardItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService, SERVICES_PAGE_SIZE } from '@/services/market.service'

export default function FavoriteServicesPage() {
  const { user } = useAuth()
  const results = useInfiniteQuery({
    queryKey: queryKeys.servicesFavorites(user!.id),
    queryFn: ({ pageParam }) => marketService.search({ favoritesOnly: true }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === SERVICES_PAGE_SIZE ? loaded : undefined
    },
  })
  const items = results.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <>
      <PageHeader title="Избранные услуги" description="Услуги и товары, которые вы отметили сердечком." />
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
          description="Нажмите на сердечко у услуги, чтобы вернуться к ней позже."
          action={
            <Link to={ROUTES.services}>
              <Button size="sm">Смотреть услуги</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((s) => (
              <ServiceCardItem key={s.id} service={s} />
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
