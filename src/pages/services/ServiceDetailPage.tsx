import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BadgeCheck, Clock, MessagesSquare, Package, Pencil, RefreshCw, ShoppingBag, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { OFFER_STATUS_LABELS, PRICE_TYPE_LABELS, SERVICE_KIND_LABELS, serviceCategoryLabel } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { AddToCartButton } from '@/features/services/AddToCartButton'
import { formatDelivery, formatServicePrice } from '@/features/services/format'
import { RatingSummary } from '@/features/services/RatingStars'
import { ReviewItem } from '@/features/services/ReviewItem'
import { ServiceFavoriteButton } from '@/features/services/ServiceFavoriteButton'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { ServiceDetail } from '@/types/services'

const UUID = /^[0-9a-f-]{36}$/i

export default function ServiceDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.service(id, user?.id ?? null),
    queryFn: () => marketService.get(id),
    enabled: UUID.test(id),
  })
  usePageTitle(query.data?.title)

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<Store className="size-5" />}
        title="Услуга не найдена"
        description="Возможно, её сняли с продажи или ссылка неверна."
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
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <ServiceView service={query.data} />
}

function ServiceView({ service: s }: { service: ServiceDetail }) {
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  let action: ReactNode
  if (s.is_owner) {
    action = (
      <>
        <Link to={ROUTES.serviceEdit(s.id)} className="block">
          <Button className="w-full">
            <Pencil className="size-4" /> Редактировать
          </Button>
        </Link>
        <Link to={`${ROUTES.servicesOrders}?tab=seller`} className="block">
          <Button variant="outline" className="w-full">
            <ShoppingBag className="size-4" /> Активные заказы · {s.active_orders_count ?? 0}
          </Button>
        </Link>
      </>
    )
  } else if (s.status !== 'published') {
    action = <p className="text-sm text-muted">Услуга снята с продажи.</p>
  } else if (s.can_order) {
    action = (
      <>
        {s.active_order_id && (
          <Link to={ROUTES.serviceOrder(s.active_order_id)} className="block">
            <Button variant="outline" className="w-full">
              <ShoppingBag className="size-4" /> Ваш текущий заказ
            </Button>
          </Link>
        )}
        <AddToCartButton offerId={s.id} inCart={s.in_cart} goToCart label="Заказать" className="w-full" />
        {!s.in_cart && <AddToCartButton offerId={s.id} inCart={false} variant="outline" className="w-full" />}
      </>
    )
  } else if (!user) {
    action = (
      <Button size="lg" className="w-full" onClick={() => navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.serviceDetail(s.id))}`)}>
        <ShoppingBag className="size-4" /> Войти и заказать
      </Button>
    )
  } else if (!profile?.onboarding_completed) {
    action = (
      <Alert tone="info" title="Заполните профиль">
        Заказывать можно после заполнения анкеты. <Link to={ROUTES.onboarding}>Перейти к анкете</Link>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <Link to={ROUTES.services} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все услуги
      </Link>

      {s.is_owner && (
        <Alert tone="info" title="Это ваша услуга">
          Так её видят покупатели. <Link to={ROUTES.servicesMy}>Мои услуги</Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Gallery images={s.images} title={s.title} />

          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span>{serviceCategoryLabel(s.category)}</span>
              <span>· {SERVICE_KIND_LABELS[s.kind]}</span>
              {s.published_at && <span>· опубликовано {formatPublished(s.published_at)}</span>}
              {s.status !== 'published' && <Badge tone="warning">{OFFER_STATUS_LABELS[s.status]}</Badge>}
            </div>
            <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[28px]">{s.title}</h1>
            <p className="mt-2 text-[15px] text-muted">{s.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <RatingSummary rating={s.rating} count={s.reviews_count} />
              {s.orders_count > 0 && <span className="text-muted">Выполнено заказов: {s.orders_count}</span>}
            </div>
            {s.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {s.tags.map((t) => (
                  <li key={t} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-6 p-5 sm:p-7">
            <section>
              <h2 className="text-[15px] font-semibold">Описание</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-fg/90">{s.description}</p>
            </section>
            {s.requirements_hint && (
              <section className="rounded-xl bg-surface-2 px-4 py-3">
                <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Что понадобится от покупателя</p>
                <p className="mt-1 whitespace-pre-line text-sm">{s.requirements_hint}</p>
              </section>
            )}
          </Card>

          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold">Отзывы</h2>
              <RatingSummary rating={s.rating} count={s.reviews_count} className="text-sm" />
            </div>
            {s.reviews.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Отзывов пока нет. Их оставляют покупатели после завершения заказа.</p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {s.reviews.map((r) => (
                  <ReviewItem key={r.id} review={r} canReply={s.is_owner} />
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-4 p-5">
            <div>
              <p className="text-2xl font-bold">{formatServicePrice(s)}</p>
              <p className="mt-0.5 text-[13px] text-muted">{PRICE_TYPE_LABELS[s.price_type]}</p>
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <Clock className="size-4 text-subtle" /> Срок: {formatDelivery(s.delivery_days)}
              </li>
              {s.kind === 'service' && (
                <li className="flex items-center gap-2">
                  <RefreshCw className="size-4 text-subtle" /> Доработок: {s.revisions}
                </li>
              )}
              {s.kind === 'product' && (
                <li className="flex items-center gap-2">
                  <Package className="size-4 text-subtle" /> Цифровой товар
                </li>
              )}
            </ul>
            {action && <div className="space-y-2.5">{action}</div>}
            {!s.is_owner && <ServiceFavoriteButton key={String(s.is_favorite)} offerId={s.id} initial={s.is_favorite} withLabel className="w-full" />}
            <p className="border-t border-border pt-3 text-[12px] text-subtle">
              Онлайн-оплаты на платформе пока нет: после оформления заказа продавец подтвердит его, а способ оплаты вы согласуете в переписке.
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Продавец</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar src={s.seller.avatar_url} name={s.seller.name} size={48} square={s.seller.account_type === 'company'} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{s.seller.name}</span>
                  {s.seller.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Подтверждён" />}
                </p>
                {s.seller.headline && <p className="truncate text-[13px] text-muted">{s.seller.headline}</p>}
              </div>
            </div>
            {s.seller.username && (
              <div className="mt-4 grid gap-2">
                {user && !s.is_owner && (
                  <Link to={ROUTES.messageTo(s.seller.username)}>
                    <Button variant="secondary" size="sm" className="w-full">
                      <MessagesSquare className="size-4" /> Написать продавцу
                    </Button>
                  </Link>
                )}
                <Link to={ROUTES.serviceSeller(s.seller.username)}>
                  <Button variant="outline" size="sm" className="w-full">
                    Все услуги продавца
                  </Button>
                </Link>
                <Link to={ROUTES.publicProfile(s.seller.username)}>
                  <Button variant="ghost" size="sm" className="w-full">
                    Профиль
                  </Button>
                </Link>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}

function Gallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0)
  if (images.length === 0) {
    return (
      <div className="grid aspect-[16/9] place-items-center rounded-2xl border border-border bg-surface-2 text-subtle">
        <Store className="size-10" />
      </div>
    )
  }
  const current = images[Math.min(active, images.length - 1)]
  return (
    <div className="space-y-2.5">
      <a href={current} target="_blank" rel="noreferrer noopener" className="block overflow-hidden rounded-2xl border border-border bg-surface-2">
        <img src={current} alt={`${title} — изображение ${active + 1}`} className="aspect-[16/9] w-full object-contain" />
      </a>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Изображение ${i + 1}`}
              aria-pressed={i === active}
              className={cn(
                'h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors',
                i === active ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
