import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Save, Wallet, X } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Switch, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminAction, useAdminList } from '@/features/admin/hooks'
import { formatDate } from '@/features/admin/labels'
import { formatDay, formatKgs, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/features/billing/format'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { UserLine } from '@/features/public-profile/SocialProof'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { billingService } from '@/services/billing.service'
import type { AdminBillingOrder, AdminBillingSettings, BillingOrderStatus } from '@/types/billing'

const TABS: Array<{ id: BillingOrderStatus; label: string }> = [
  { id: 'pending_review', label: 'На проверке' },
  { id: 'awaiting_payment', label: 'Ждут оплаты' },
  { id: 'paid', label: 'Оплачены' },
  { id: 'rejected', label: 'Отклонены' },
  { id: 'cancelled', label: 'Отменены' },
]

export default function AdminBillingPage() {
  const [status, setStatus] = useState<BillingOrderStatus>('pending_review')
  const { q, items, count } = useAdminList('billing', status, (offset) => billingService.orders(status, offset))
  const [rejecting, setRejecting] = useState<AdminBillingOrder | null>(null)

  return (
    <>
      <PageHeader
        title="Оплаты"
        description="Платное закрепление вакансий. Платёжной системы нет: компания платит по вашим реквизитам и сообщает об оплате, вы проверяете поступление и подтверждаете."
      />
      <Settings />
      <h2 className="mb-3 mt-8 text-[15px] font-semibold">Заявки</h2>
      <SegmentTabs label="Статус заявок" className="mb-4 w-fit max-w-full overflow-x-auto" tabs={TABS} value={status} onChange={setStatus} />
      <AdminListView
        q={q}
        items={items}
        count={count}
        emptyIcon={<Wallet className="size-5" />}
        empty={status === 'pending_review' ? 'Нет заявок на проверку' : 'Здесь пока пусто'}
        render={(o) => <OrderCard key={o.id} o={o} onReject={() => setRejecting(o)} />}
      />
      <RejectDialog order={rejecting} onClose={() => setRejecting(null)} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Настройки: реквизиты и цены
// ---------------------------------------------------------------------------

function Settings() {
  const q = useQuery({ queryKey: queryKeys.adminBillingSettings(), queryFn: billingService.settings })
  if (q.isPending) return <SkeletonCard />
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  const enabled = !!q.data.payment_instructions?.trim() && q.data.products.some((p) => p.is_active)
  return (
    <div className="space-y-4">
      {enabled ? (
        <Alert tone="success">
          Оплата включена: компании видят кнопку «Закрепить» и цены на странице <Link to={ROUTES.business}>«Для бизнеса»</Link>.
        </Alert>
      ) : (
        <Alert tone="warning" title="Оплата выключена">
          Чтобы компании могли заказывать закрепление, заполните реквизиты, укажите цену и включите хотя бы одну услугу.
        </Alert>
      )}
      <InstructionsCard key={q.data.payment_instructions ?? ''} initial={q.data.payment_instructions ?? ''} />
      <Card className="p-5 sm:p-6">
        <h3 className="text-[15px] font-semibold">Услуги и цены</h3>
        <div className="mt-4 divide-y divide-border">
          {q.data.products.map((p) => (
            <ProductRow key={`${p.code}-${p.price_kgs}-${p.is_active}`} p={p} />
          ))}
        </div>
      </Card>
    </div>
  )
}

function InstructionsCard({ initial }: { initial: string }) {
  const { run, busy } = useAdminAction()
  const qc = useQueryClient()
  const [text, setText] = useState(initial)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run('instructions', () => billingService.setInstructions(text), 'Реквизиты сохранены')
    if (ok) await qc.invalidateQueries({ queryKey: queryKeys.billingAll() })
  }
  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={save} className="space-y-3">
        <Field
          label="Реквизиты и порядок оплаты"
          htmlFor="billing-instructions"
          hint={`Компания видит этот текст после создания заявки. Пустое поле — оплата выключена. ${text.trim().length} / 2000`}
        >
          <Textarea
            id="billing-instructions"
            rows={5}
            maxLength={2000}
            value={text}
            placeholder={'Например:\nПеревод на карту … (получатель …)\nили на счёт ИП … в банке …\nВ назначении укажите номер заявки.'}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <Button type="submit" size="sm" loading={busy === 'instructions'} disabled={text === initial}>
          <Save className="size-4" /> Сохранить
        </Button>
      </form>
    </Card>
  )
}

function ProductRow({ p }: { p: AdminBillingSettings['products'][number] }) {
  const { run, busy } = useAdminAction()
  const qc = useQueryClient()
  const [price, setPrice] = useState(p.price_kgs ? String(p.price_kgs) : '')
  const [active, setActive] = useState(p.is_active)
  const parsed = price.trim() ? Number(price) : null
  const invalid = parsed !== null && (!Number.isInteger(parsed) || parsed < 1 || parsed > 10_000_000)
  const changed = parsed !== p.price_kgs || active !== p.is_active

  const save = async () => {
    const ok = await run(p.code, () => billingService.updateProduct(p.code, parsed, active), 'Услуга сохранена')
    if (ok) await qc.invalidateQueries({ queryKey: queryKeys.billingAll() })
  }

  return (
    <div className="flex flex-wrap items-end gap-4 py-4 first:pt-0 last:pb-0">
      <div className="min-w-48 flex-1">
        <p className="text-sm font-medium">{p.title}</p>
        <p className="text-[12.5px] text-muted">{p.duration_days} дней первой в каталоге</p>
      </div>
      <Field label="Цена, сом" htmlFor={`price-${p.code}`} error={invalid ? 'Целое число от 1 до 10 000 000' : undefined} className="w-40">
        <Input id={`price-${p.code}`} inputMode="numeric" value={price} placeholder="Не задана" onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} />
      </Field>
      <div className="pb-2">
        <Switch checked={active} onChange={setActive} label="Включена" disabled={parsed === null && !active} />
      </div>
      <Button size="sm" loading={busy === p.code} disabled={!changed || invalid || (active && parsed === null)} onClick={save}>
        <Save className="size-4" /> Сохранить
      </Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Заявки
// ---------------------------------------------------------------------------

function OrderCard({ o, onReject }: { o: AdminBillingOrder; onReject: () => void }) {
  const confirm = useConfirm()
  const { run, busy } = useAdminAction()
  const pending = busy === o.id
  const open = o.status === 'awaiting_payment' || o.status === 'pending_review'

  const approve = async () => {
    const ok = await confirm({
      title: `Подтвердить оплату ${formatKgs(o.amount_kgs)}?`,
      description: `Подтверждайте, только если деньги поступили. Вакансия «${o.job_title}» сразу будет закреплена на ${o.duration_days} дн., компания получит уведомление.`,
      confirmLabel: 'Деньги получены',
      tone: 'primary',
    })
    if (ok) await run(o.id, () => billingService.confirmOrder(o.id), 'Оплата подтверждена, вакансия закреплена')
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <UserLine user={o.company} />
        <div className="flex flex-col items-end gap-1">
          <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          <span className="text-[15px] font-semibold">{formatKgs(o.amount_kgs)}</span>
        </div>
      </div>

      <dl className="mt-4 space-y-1.5 text-[13px]">
        <div className="flex gap-2">
          <dt className="w-36 shrink-0 text-subtle">Заявка</dt>
          <dd>
            №{o.number} · {o.title} · создана {formatDate(o.created_at)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-36 shrink-0 text-subtle">Вакансия</dt>
          <dd className="min-w-0 break-words">
            {o.job_id ? (
              <Link to={ROUTES.jobDetail(o.job_id)} className="text-primary hover:underline">
                {o.job_title}
              </Link>
            ) : (
              `${o.job_title ?? '—'} (удалена)`
            )}
          </dd>
        </div>
        {o.payer_note && (
          <div className="flex gap-2">
            <dt className="w-36 shrink-0 text-subtle">Как оплатили</dt>
            <dd className="min-w-0 whitespace-pre-line break-words">
              {o.payer_note}
              <span className="text-subtle"> · {formatDate(o.submitted_at)}</span>
            </dd>
          </div>
        )}
        {o.status === 'paid' && (
          <div className="flex gap-2">
            <dt className="w-36 shrink-0 text-subtle">Закрепление</dt>
            <dd>
              {formatDay(o.active_from)} — {formatDay(o.active_until)}
            </dd>
          </div>
        )}
        {o.admin_note && (
          <div className="flex gap-2">
            <dt className="w-36 shrink-0 text-subtle">Причина отказа</dt>
            <dd className="min-w-0 break-words">{o.admin_note}</dd>
          </div>
        )}
        {o.decided_at && (
          <div className="flex gap-2">
            <dt className="w-36 shrink-0 text-subtle">Решение</dt>
            <dd>
              {formatDate(o.decided_at)}
              {o.decided_by ? ` · ${o.decided_by.name || `@${o.decided_by.username}`}` : o.status === 'cancelled' ? ' · компанией' : ''}
            </dd>
          </div>
        )}
      </dl>

      {open && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <Button size="sm" loading={pending} disabled={!o.job_id} onClick={approve}>
            <Check className="size-4" /> Деньги получены
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={onReject}>
            <X className="size-4" /> Отклонить
          </Button>
          {o.status === 'awaiting_payment' && (
            <p className="w-full text-[12.5px] text-muted">Компания ещё не сообщила об оплате. Подтверждайте, только если платёж точно пришёл.</p>
          )}
        </div>
      )}
    </Card>
  )
}

function RejectDialog({ order, onClose }: { order: AdminBillingOrder | null; onClose: () => void }) {
  const { run, busy } = useAdminAction()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if ((order?.id ?? null) !== openedFor) {
    setOpenedFor(order?.id ?? null)
    setNote('')
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!order) return
    if (note.trim().length < 5) return setError('Напишите причину — компания увидит её в уведомлении.')
    const ok = await run(order.id, () => billingService.rejectOrder(order.id, note), 'Заявка отклонена')
    if (ok) onClose()
  }

  return (
    <Modal
      open={!!order}
      onClose={onClose}
      title={order ? `Отклонить заявку №${order.number}` : 'Отклонить заявку'}
      description="Компания получит уведомление с причиной. Если деньги всё-таки пришли — верните их или подтвердите заявку."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="reject-billing-form" variant="danger" loading={!!order && busy === order.id}>
            Отклонить
          </Button>
        </>
      }
    >
      <form id="reject-billing-form" onSubmit={submit} className="space-y-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Причина" htmlFor="reject-billing-note" required hint={`${note.trim().length} / 1000`}>
          <Textarea
            id="reject-billing-note"
            rows={4}
            maxLength={1000}
            value={note}
            placeholder="Например: платёж с такими данными не найден. Пришлите номер чека в чат."
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  )
}
