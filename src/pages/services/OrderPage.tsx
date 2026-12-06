import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Clock, PackageCheck, RefreshCw, Send, ShoppingBag, Store, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { PRICE_TYPE_LABELS } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime } from '@/features/jobs/format'
import { formatAmount, formatDelivery, quantityLabel } from '@/features/services/format'
import { OrderStatusBadge } from '@/features/services/OrderStatusBadge'
import { Stars } from '@/features/services/RatingStars'
import { ReviewItem } from '@/features/services/ReviewItem'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { OrderAction, OrderDetail } from '@/types/services'

const UUID = /^[0-9a-f-]{36}$/i

export default function OrderPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.order(id),
    queryFn: () => marketService.openOrder(id),
    enabled: UUID.test(id),
    refetchInterval: 10_000,
  })
  usePageTitle(query.data && `Заказ №${query.data.number}`)

  // Открытие помечает заказ прочитанным — обновим список
  const loaded = !!query.data
  useEffect(() => {
    if (loaded) void queryClient.invalidateQueries({ queryKey: queryKeys.orders(user!.id) })
  }, [loaded, queryClient, user])

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-5" />}
        title="Заказ не найден"
        action={
          <Link to={ROUTES.servicesOrders}>
            <Button variant="outline" size="sm">
              Все заказы
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <OrderView order={query.data} />
}

type ActionConfig = {
  action: OrderAction
  title: string
  description: string
  confirm: string
  note?: { label: string; required: boolean; hint?: string }
  withTotal?: boolean
  danger?: boolean
}

function actionsFor(o: OrderDetail): ActionConfig[] {
  const seller = o.role === 'seller'
  const list: ActionConfig[] = []
  if (seller && o.status === 'pending') {
    list.push({
      action: 'accept',
      title: 'Принять заказ в работу',
      description: 'Покупатель увидит, что заказ в работе, и срок сдачи.',
      confirm: 'Принять',
      withTotal: true,
      note: { label: 'Сообщение покупателю', required: false, hint: 'Например, как и когда удобно оплатить' },
    })
  }
  if (seller && o.status === 'in_progress') {
    list.push({
      action: 'deliver',
      title: 'Сдать работу',
      description: 'Покупатель проверит результат и примет заказ или попросит доработку.',
      confirm: 'Сдать работу',
      note: { label: 'Результат', required: true, hint: 'Опишите, что сделано, и приложите ссылки (репозиторий, макеты, файлы)' },
    })
  }
  if (!seller && o.status === 'delivered') {
    list.push({
      action: 'complete',
      title: 'Принять работу',
      description: 'Заказ будет завершён. После этого можно оставить отзыв.',
      confirm: 'Принять работу',
    })
    if (o.revisions_used < o.revisions) {
      list.push({
        action: 'revision',
        title: 'Попросить доработку',
        description: `Осталось доработок: ${o.revisions - o.revisions_used} из ${o.revisions}.`,
        confirm: 'Отправить на доработку',
        note: { label: 'Что нужно доработать', required: true },
      })
    }
  }
  if (o.status === 'pending' || o.status === 'in_progress') {
    list.push({
      action: 'cancel',
      title: 'Отменить заказ',
      description: 'Отмену нельзя отозвать. Другая сторона увидит причину.',
      confirm: 'Отменить заказ',
      danger: true,
      note: { label: 'Причина', required: o.status === 'in_progress' },
    })
  }
  return list
}

const ACTION_ICONS: Record<OrderAction, typeof Send> = {
  accept: CheckCircle2,
  deliver: PackageCheck,
  complete: CheckCircle2,
  revision: RefreshCw,
  cancel: XCircle,
}

function OrderView({ order: o }: { order: OrderDetail }) {
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<ActionConfig | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const lastId = o.messages.at(-1)?.id
  const actions = actionsFor(o)
  const isBuyer = o.role === 'buyer'

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [lastId])

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })

  const send = () =>
    run(async () => {
      setError(null)
      if (!body.trim()) return setError('Напишите сообщение')
      try {
        await marketService.sendMessage(o.id, body)
        setBody('')
        await queryClient.invalidateQueries({ queryKey: queryKeys.order(o.id) })
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  const readUpTo = new Date(o.counterpart_read_at).getTime()

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to={`${ROUTES.servicesOrders}?tab=${o.role}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все заказы
      </Link>

      <Card className="p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2">
            {o.offer?.cover ? (
              <img src={o.offer.cover} alt="" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-subtle">
                <Store className="size-5" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] text-muted">Заказ №{o.number}</p>
              <OrderStatusBadge status={o.status} />
            </div>
            {o.offer ? (
              <Link to={ROUTES.serviceDetail(o.offer.id)} className="block font-semibold hover:text-primary">
                {o.title}
              </Link>
            ) : (
              <p className="font-semibold">{o.title}</p>
            )}
            <p className="mt-0.5 text-[13px] text-muted">
              {formatAmount(o.total, o.currency)} · {quantityLabel(o.price_type, o.quantity)} · {PRICE_TYPE_LABELS[o.price_type]}
            </p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <div className="text-right">
              <p className="text-[12px] text-subtle">{isBuyer ? 'Продавец' : 'Покупатель'}</p>
              <p className="max-w-[160px] truncate text-sm font-medium">{o.counterpart.name}</p>
            </div>
            {o.counterpart.username ? (
              <Link to={ROUTES.publicProfile(o.counterpart.username)}>
                <Avatar src={o.counterpart.avatar_url} name={o.counterpart.name} size={36} square={o.counterpart.account_type === 'company'} />
              </Link>
            ) : (
              <Avatar src={o.counterpart.avatar_url} name={o.counterpart.name} size={36} square={o.counterpart.account_type === 'company'} />
            )}
          </div>
        </div>

        <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-border pt-4 text-[13px] sm:grid-cols-2">
          <Info label="Оформлен" value={formatDateTime(o.created_at)} />
          {o.due_at ? (
            <Info label="Срок сдачи" value={formatDateTime(o.due_at)} />
          ) : (
            <Info label="Срок выполнения" value={formatDelivery(o.delivery_days)} />
          )}
          {o.kind === 'service' && <Info label="Доработки" value={`${o.revisions_used} из ${o.revisions}`} />}
          {o.completed_at && <Info label="Завершён" value={formatDateTime(o.completed_at)} />}
          {o.cancelled_at && <Info label="Отменён" value={formatDateTime(o.cancelled_at)} />}
        </dl>

        {o.requirements && (
          <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3">
            <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Описание задачи</p>
            <p className="mt-1 whitespace-pre-line text-sm">{o.requirements}</p>
          </div>
        )}

        {actions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {actions.map((a) => {
              const Icon = ACTION_ICONS[a.action]
              return (
                <Button key={a.action} size="sm" variant={a.danger ? 'ghost' : a.action === 'revision' ? 'outline' : 'primary'} onClick={() => setModal(a)}>
                  <Icon className="size-4" /> {a.confirm}
                </Button>
              )
            })}
          </div>
        )}
        {o.status === 'pending' && isBuyer && (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
            <Clock className="size-4" /> Ждём, когда продавец подтвердит заказ. Оплату и детали обсудите в переписке ниже.
          </p>
        )}
        {o.status === 'delivered' && !isBuyer && (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
            <Clock className="size-4" /> Работа сдана. Ждём, когда покупатель примет её или попросит доработку.
          </p>
        )}
      </Card>

      {o.status === 'completed' && (
        <Card className="p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold">Отзыв</h2>
          {o.review ? (
            <div className="mt-3">
              <ReviewItem review={o.review} canReply={!isBuyer} />
            </div>
          ) : isBuyer ? (
            o.offer ? (
              <ReviewForm orderId={o.id} onDone={refresh} />
            ) : (
              <p className="mt-2 text-sm text-muted">Продавец удалил услугу — отзыв оставить нельзя.</p>
            )
          ) : (
            <p className="mt-2 text-sm text-muted">Покупатель ещё не оставил отзыв.</p>
          )}
        </Card>
      )}

      <Card className="p-4 sm:p-5">
        <ol className="max-h-[60vh] space-y-3 overflow-y-auto pr-1" aria-label="Переписка и события">
          {o.messages.map((m) =>
            m.kind === 'event' ? (
              <li key={m.id} className="flex justify-center">
                <p className="max-w-[90%] rounded-xl bg-surface-2 px-3 py-1.5 text-center text-[12.5px] text-muted">
                  {m.body}
                  <span className="ml-1.5 text-subtle">· {formatDateTime(m.created_at)}</span>
                </p>
              </li>
            ) : (
              <li key={m.id} className={cn('flex', m.is_mine ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14.5px]', m.is_mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-surface-2')}>
                  <p className="whitespace-pre-line break-words">{m.body}</p>
                  <p className={cn('mt-1 text-right text-[11px]', m.is_mine ? 'text-white/70' : 'text-subtle')}>
                    {formatDateTime(m.created_at)}
                    {m.is_mine && new Date(m.created_at).getTime() <= readUpTo && ' · прочитано'}
                  </p>
                </div>
              </li>
            ),
          )}
          <div ref={endRef} />
        </ol>
      </Card>

      <Card className="space-y-3 p-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Textarea
          aria-label="Сообщение"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Сообщение… (Ctrl + Enter — отправить)"
        />
        <div className="flex justify-end">
          <Button onClick={send} loading={pending}>
            <Send className="size-4" /> Отправить
          </Button>
        </div>
        <p className="text-[12px] text-subtle">
          Не передавайте пароли и данные банковских карт. Онлайн-оплата и безопасная сделка появятся после подключения платёжного провайдера.
        </p>
      </Card>

      {modal && <ActionModal key={modal.action} order={o} config={modal} onClose={() => setModal(null)} onDone={refresh} />}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 sm:block">
      <dt className="text-subtle">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}

function ActionModal({
  order: o,
  config: c,
  onClose,
  onDone,
}: {
  order: OrderDetail
  config: ActionConfig
  onClose: () => void
  onDone: () => Promise<unknown>
}) {
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [note, setNote] = useState('')
  const [total, setTotal] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () =>
    run(async () => {
      setError(null)
      if (c.note?.required && !note.trim()) return setError(`Заполните поле «${c.note.label}»`)
      const digits = total.replace(/\D/g, '')
      if (total.trim() && !/^\d{1,10}$/.test(digits)) return setError('Введите сумму цифрами')
      if (digits && Number(digits) > 1_000_000_000) return setError('Слишком большая сумма')
      try {
        await marketService.action(o.id, c.action, note, c.withTotal && digits ? Number(digits) : null)
        toast.success('Готово')
        onClose()
        await onDone()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  return (
    <Modal
      open
      onClose={onClose}
      title={c.title}
      description={c.description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Назад
          </Button>
          <Button variant={c.danger ? 'danger' : 'primary'} onClick={submit} loading={pending}>
            {c.confirm}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        {c.withTotal && (
          <Field
            label={`Итоговая стоимость, ${o.currency}`}
            htmlFor="order-total"
            optional
            hint={`Сейчас: ${formatAmount(o.total, o.currency)}. Укажите, если договорились о другой сумме.`}
          >
            <Input id="order-total" inputMode="numeric" maxLength={13} value={total} onChange={(e) => setTotal(e.target.value.replace(/[^\d\s]/g, ''))} />
          </Field>
        )}
        {c.note && (
          <Field label={c.note.label} htmlFor="order-note" required={c.note.required} optional={!c.note.required} hint={c.note.hint}>
            <Textarea id="order-note" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
      </div>
    </Modal>
  )
}

function ReviewForm({ orderId, onDone }: { orderId: string; onDone: () => Promise<unknown> }) {
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () =>
    run(async () => {
      setError(null)
      if (!rating) return setError('Поставьте оценку')
      try {
        await marketService.leaveReview(orderId, rating, body)
        toast.success('Спасибо за отзыв!')
        await onDone()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm text-muted">Расскажите, как прошёл заказ. Отзыв увидят все покупатели.</p>
      {error && <Alert tone="danger">{error}</Alert>}
      <Stars value={rating} onChange={setRating} size="lg" />
      <Textarea aria-label="Текст отзыва" rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Что понравилось, что можно улучшить" />
      <Button onClick={submit} loading={pending}>
        Опубликовать отзыв
      </Button>
    </div>
  )
}
