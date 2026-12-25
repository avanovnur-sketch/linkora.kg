import { Link, useParams } from 'react-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ArrowLeft, BadgeCheck, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { RatingSummary } from '@/features/services/RatingStars'
import { ReviewItem } from '@/features/services/ReviewItem'
import { ServiceCardItem } from '@/features/services/ServiceCardItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService, SERVICES_PAGE_SIZE } from '@/services/market.service'
import { INTL_LOCALE } from '@/i18n/locale'

const monthYear = new Intl.DateTimeFormat(INTL_LOCALE, { month: 'long', year: 'numeric' })

/** Витрина продавца: услуги, рейтинг и отзывы */
export default function ServiceSellerPage() {
  const { username = '' } = useParams()
  const { user } = useAuth()
  const seller = useQuery({
    queryKey: queryKeys.servicesSeller(username, user?.id ?? null),
    queryFn: () => marketService.seller(username),
    enabled: !!username,
  })
  usePageTitle(seller.data?.seller.name)
  const offers = useInfiniteQuery({
    queryKey: [...queryKeys.servicesSeller(username, user?.id ?? null), 'offers'],
    queryFn: ({ pageParam }) => marketService.search({ sellerUsername: username }, pageParam),
    initialPageParam: 0,
    enabled: !!seller.data,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === SERVICES_PAGE_SIZE ? loaded : undefined
    },
  })

  if (seller.data === null) {
    return (
      <EmptyState
        icon={<Store className="size-5" />}
        title="Продавец не найден"
        description="У этого пользователя нет услуг в продаже."
        action={
          <Link to={ROUTES.services}>
            <Button variant="outline" size="sm">
              Все услуги
            </Button>
          </Link>
        }
      />
    )
  }
  if (seller.isPending) return <SkeletonCard />
  if (seller.isError) return <ErrorState description={getErrorMessage(seller.error)} onRetry={() => seller.refetch()} />

  const s = seller.data
  const items = offers.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div className="space-y-6">
      <Link to={ROUTES.services} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все услуги
      </Link>

      <Card className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
        <Avatar src={s.seller.avatar_url} name={s.seller.name} size={72} square={s.seller.account_type === 'company'} />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <span className="truncate">{s.seller.name}</span>
            {s.seller.is_verified && <BadgeCheck className="size-5 shrink-0 text-primary" aria-label="Подтверждён" />}
          </h1>
          {s.seller.headline && <p className="mt-0.5 text-muted">{s.seller.headline}</p>}
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <RatingSummary rating={s.rating} count={s.reviews_count} />
            <span className="text-muted">Выполнено заказов: {s.completed_orders}</span>
            <span className="text-muted">На платформе с {monthYear.format(new Date(s.member_since))}</span>
          </div>
        </div>
        {s.seller.username && (
          <Link to={ROUTES.publicProfile(s.seller.username)} className="shrink-0">
            <Button variant="outline">Профиль</Button>
          </Link>
        )}
      </Card>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Услуги и товары · {s.offers_count}</h2>
        {offers.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : offers.isError ? (
          <ErrorState description={getErrorMessage(offers.error)} onRetry={() => offers.refetch()} />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">Сейчас нет услуг в продаже.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((o) => (
                <ServiceCardItem key={o.id} service={o} />
              ))}
            </div>
            {offers.hasNextPage && (
              <div className="flex justify-center">
                <Button variant="outline" loading={offers.isFetchingNextPage} onClick={() => offers.fetchNextPage()}>
                  Показать ещё
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      <Card className="p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Отзывы покупателей</h2>
        {s.reviews.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Отзывов пока нет.</p>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {s.reviews.map((r) => (
              <ReviewItem key={r.id} review={r} showOffer canReply={user?.id === s.seller.id} />
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
