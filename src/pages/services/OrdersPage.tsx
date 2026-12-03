import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBag, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { formatAmount } from '@/features/services/format'
import { OrderStatusBadge } from '@/features/services/OrderStatusBadge'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { OrderRole, OrderSummary } from '@/types/services'

type StatusFilter = 'active' | 'completed' | 'cancelled' | 'all'

const STATUS_FILTERS: [StatusFilter, string][] = [
  ['active', 'Активные'],
  ['completed', 'Завершённые'],
  ['cancelled', 'Отменённые'],
  ['all', 'Все'],
]

const matches = (o: OrderSummary, f: StatusFilter) =>
  f === 'all' ||
  (f === 'active' && ['pending', 'in_progress', 'delivered'].includes(o.status)) ||
  (f === 'completed' && o.status === 'completed') ||
  (f === 'cancelled' && o.status === 'cancelled')

/** Покупки и продажи: история заказов со статусами */
export default function OrdersPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab: OrderRole = params.get('tab') === 'seller' ? 'seller' : 'buyer'
  const status = (STATUS_FILTERS.find(([id]) => id === params.get('status'))?.[0] ?? 'active') as StatusFilter
  const query = useQuery({
    queryKey: queryKeys.orders(user!.id),
    queryFn: () => marketService.myOrders(),
    refetchInterval: 30_000,
  })

  const all = query.data ?? []
  const byRole = all.filter((o) => o.role === tab)
  const list = byRole.filter((o) => matches(o, status))
  const unread = (r: OrderRole) => all.filter((o) => o.role === r && o.unread).length
  const set = (patch: Record<string, string>) => setParams((p) => ({ ...Object.fromEntries(p), ...patch }), { replace: true })

  return (
    <>
      <PageHeader title="Заказы" description="Ваши покупки и продажи: статусы, переписка и история." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-border bg-surface p-1" role="tablist">
          {(
            [
              ['buyer', 'Покупки'],
              ['seller', 'Продажи'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => set({ tab: id })}
              className={cn('rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors', tab === id ? 'bg-primary-soft text-primary' : 'text-muted hover:text-fg')}
            >
              {label}
              {unread(id) > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[11px] text-white">{unread(id)}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Статус">
          {STATUS_FILTERS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={status === id}
              onClick={() => set({ status: id })}
              className={cn(
                'rounded-full border px-3 py-1 text-[13px] font-medium transition-colors',
                status === id ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted hover:text-fg',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {query.isPending ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="size-5" />}
          title={byRole.length === 0 ? (tab === 'buyer' ? 'Вы ещё ничего не заказывали' : 'Заказов пока нет') : 'Здесь пусто'}
          description={
            byRole.length === 0
              ? tab === 'buyer'
                ? 'Выберите услугу в каталоге и оформите заказ — он появится здесь.'
                : 'Когда покупатели закажут ваши услуги, заказы появятся здесь.'
              : 'Попробуйте другой фильтр.'
          }
          action={
            byRole.length === 0 ? (
              <Link to={tab === 'buyer' ? ROUTES.services : ROUTES.servicesMy}>
                <Button size="sm">{tab === 'buyer' ? 'Перейти в каталог' : 'Мои услуги'}</Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {list.map((o) => (
            <OrderRow key={o.id} order={o} />
          ))}
        </Card>
      )}
    </>
  )
}

function OrderRow({ order: o }: { order: OrderSummary }) {
  const m = o.last_message
  return (
    <Link to={ROUTES.serviceOrder(o.id)} className={cn('flex gap-3.5 px-4 py-4 transition-colors hover:bg-surface-2 sm:px-5', o.unread && 'bg-primary-soft/40')}>
      <div className="relative shrink-0">
        <div className="size-12 overflow-hidden rounded-lg border border-border bg-surface-2">
          {o.cover ? (
            <img src={o.cover} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-subtle">
              <Store className="size-5" />
            </div>
          )}
        </div>
        <Avatar
          src={o.counterpart.avatar_url}
          name={o.counterpart.name}
          size={22}
          square={o.counterpart.account_type === 'company'}
          className="absolute -bottom-1.5 -right-1.5 ring-2 ring-surface"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn('truncate text-[15px]', o.unread ? 'font-semibold' : 'font-medium')}>
            №{o.number} · {o.title}
          </p>
          <span className="shrink-0 text-[12px] text-subtle">{formatPublished(o.last_message_at)}</span>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <OrderStatusBadge status={o.status} />
          <span>{formatAmount(o.total, o.currency)}</span>
          <span className="truncate">
            · {o.role === 'buyer' ? 'Продавец' : 'Покупатель'}: {o.counterpart.name}
          </span>
        </p>
        {m && (
          <p className={cn('mt-0.5 truncate text-[13px]', o.unread ? 'text-fg' : 'text-subtle')}>
            {m.kind === 'message' && m.is_mine && 'Вы: '}
            {m.body}
          </p>
        )}
      </div>
      {o.unread && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Непрочитано" />}
    </Link>
  )
}
