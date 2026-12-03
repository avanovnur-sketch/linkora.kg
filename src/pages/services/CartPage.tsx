import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ShoppingCart, Store, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Select, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAmount, formatServicePrice, quantityLabel } from '@/features/services/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { CartItem } from '@/types/services'

export default function CartPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [requirements, setRequirements] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const query = useQuery({ queryKey: queryKeys.cart(user!.id), queryFn: () => marketService.cart() })

  const items = query.data ?? []
  const unavailable = items.filter((i) => !i.available)
  const totals = new Map<string, number>()
  for (const i of items) {
    if (!i.available) continue
    totals.set(i.offer.currency, (totals.get(i.offer.currency) ?? 0) + i.offer.price * i.quantity)
  }
  const hasEstimate = items.some((i) => i.available && i.offer.price_type === 'from')
  const canCheckout = !!profile?.onboarding_completed

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })

  const checkout = () =>
    run(async () => {
      setError(null)
      try {
        const payload = Object.fromEntries(
          items.filter((i) => (requirements[i.offer.id] ?? '').trim()).map((i) => [i.offer.id, requirements[i.offer.id].trim()]),
        )
        const orders = await marketService.checkout(payload)
        await refresh()
        toast.success(orders.length === 1 ? `Заказ №${orders[0].number} оформлен` : `Оформлено заказов: ${orders.length}`)
        navigate(orders.length === 1 ? ROUTES.serviceOrder(orders[0].id) : `${ROUTES.servicesOrders}?tab=buyer`)
      } catch (e) {
        setError(getErrorMessage(e))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    })

  return (
    <>
      <PageHeader title="Корзина" description="Каждая позиция станет отдельным заказом у своего продавца." />
      {query.isPending ? (
        <SkeletonCard />
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="size-5" />}
          title="Корзина пуста"
          description="Добавьте услуги или цифровые товары из каталога."
          action={
            <Link to={ROUTES.services}>
              <Button size="sm">Перейти в каталог</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="space-y-4">
            {error && <Alert tone="danger">{error}</Alert>}
            {unavailable.length > 0 && (
              <Alert tone="warning" title="Некоторые позиции недоступны">
                Продавец снял их с продажи. Удалите их из корзины, чтобы оформить заказ.
              </Alert>
            )}
            {items.map((i) => (
              <CartRow
                key={i.offer.id}
                item={i}
                userId={user!.id}
                requirements={requirements[i.offer.id] ?? ''}
                onRequirements={(v) => setRequirements((r) => ({ ...r, [i.offer.id]: v }))}
                onChanged={refresh}
              />
            ))}
          </div>

          <aside className="lg:sticky lg:top-20">
            <Card className="space-y-4 p-5">
              <h2 className="text-[15px] font-semibold">Итого</h2>
              <ul className="space-y-1">
                {[...totals].map(([currency, sum]) => (
                  <li key={currency} className="text-xl font-bold">
                    {formatAmount(sum, currency)}
                  </li>
                ))}
              </ul>
              {hasEstimate && <p className="text-[12.5px] text-muted">Для цен «от» итоговую сумму продавец подтвердит при принятии заказа.</p>}
              {canCheckout ? (
                <Button size="lg" className="w-full" onClick={checkout} loading={pending} disabled={unavailable.length > 0}>
                  Оформить заказ
                </Button>
              ) : (
                <Alert tone="info" title="Заполните профиль">
                  Оформлять заказы можно после заполнения анкеты. <Link to={ROUTES.onboarding}>Перейти к анкете</Link>
                </Alert>
              )}
              <p className="text-[12px] text-subtle">
                Онлайн-оплаты на платформе пока нет. Продавец подтвердит заказ, способ оплаты вы согласуете в переписке по заказу. Не передавайте
                данные банковских карт в сообщениях.
              </p>
            </Card>
          </aside>
        </div>
      )}
    </>
  )
}

function CartRow({
  item: i,
  userId,
  requirements,
  onRequirements,
  onChanged,
}: {
  item: CartItem
  userId: string
  requirements: string
  onRequirements: (v: string) => void
  onChanged: () => Promise<unknown>
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const o = i.offer

  const act = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      await onChanged()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex gap-4">
        <Link to={ROUTES.serviceDetail(o.id)} className="hidden h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2 sm:block">
          {o.cover ? (
            <img src={o.cover} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-subtle">
              <Store className="size-6" />
            </div>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to={ROUTES.serviceDetail(o.id)} className="font-semibold hover:text-primary">
                {o.title}
              </Link>
              <p className="text-[13px] text-muted">
                {o.seller.name} · {formatServicePrice(o)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Удалить из корзины"
              disabled={busy}
              onClick={() => act(() => marketService.removeFromCart(userId, o.id))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>

          {i.available ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Select
                aria-label="Количество"
                value={i.quantity}
                disabled={busy}
                onChange={(e) => act(() => marketService.setQuantity(userId, o.id, Number(e.target.value)))}
                className="w-[130px]"
              >
                {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
                  <option key={n} value={n}>
                    {quantityLabel(o.price_type, n)}
                  </option>
                ))}
              </Select>
              <span className="text-sm font-semibold">{formatAmount(o.price * i.quantity, o.currency)}</span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-danger">Снято с продажи</p>
          )}
        </div>
      </div>

      {i.available && (
        <Field
          label="Описание задачи"
          htmlFor={`req-${o.id}`}
          optional
          hint={i.requirements_hint ? `Продавец просит: ${i.requirements_hint}` : 'Что нужно сделать, сроки, пожелания, ссылки на примеры'}
          className="mt-4"
        >
          <Textarea id={`req-${o.id}`} rows={3} maxLength={5000} value={requirements} onChange={(e) => onRequirements(e.target.value)} />
        </Field>
      )}
    </Card>
  )
}
