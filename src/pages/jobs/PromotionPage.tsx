import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, Pin, Wallet } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDay, formatKgs, ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '@/features/billing/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { billingService } from '@/services/billing.service'
import type { BillingOrder } from '@/types/billing'

export default function PromotionPage() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: queryKeys.myBillingOrders(user!.id), queryFn: billingService.myOrders })

  return (
    <>
      <PageHeader
        title="Продвижение вакансий"
        description="Заявки на платное закрепление. Вакансия встаёт первой в каталоге, как только администратор подтвердит оплату."
        action={
          <Link to={ROUTES.business}>
            <Button variant="outline">Цены и условия</Button>
          </Link>
        }
      />
      {q.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : q.isError ? (
        <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <EmptyState
          icon={<Pin className="size-5" />}
          title="Заявок пока нет"
          description="Закрепить вакансию можно в разделе «Мои вакансии» — кнопка «Закрепить» у опубликованной вакансии."
          action={
            <Link to={ROUTES.jobsMy}>
              <Button size="sm">
                <ClipboardList className="size-4" /> Мои вакансии
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {q.data.items.map((o) => (
            <OrderCard key={o.id} order={o} instructions={q.data.payment_instructions} />
          ))}
        </div>
      )}
    </>
  )
}

function OrderCard({ order: o, instructions }: { order: BillingOrder; instructions: string | null }) {
  const toast = useToast()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(success)
      await qc.invalidateQueries({ queryKey: queryKeys.billingAll() })
      return true
    } catch (e) {
      toast.error(getErrorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (note.trim().length < 3) return setError('Напишите, как вы оплатили: способ, дата, номер перевода или чека.')
    setError(null)
    await act(() => billingService.submitPayment(o.id, note), 'Отправлено на проверку — мы пришлём уведомление')
  }

  const cancel = async () => {
    const ok = await confirm({
      title: 'Отменить заявку?',
      description:
        o.status === 'pending_review'
          ? 'Если вы уже заплатили, не отменяйте — дождитесь проверки. Отменённую заявку нельзя вернуть.'
          : 'Заявка будет отменена. Создать новую можно в «Моих вакансиях».',
      confirmLabel: 'Отменить заявку',
    })
    if (ok) await act(() => billingService.cancelOrder(o.id), 'Заявка отменена')
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-subtle">
            Заявка №{o.number} · {formatDay(o.created_at)}
          </p>
          <p className="mt-0.5 text-[16px] font-semibold">{o.title}</p>
          <p className="mt-1 text-sm text-muted">
            Вакансия:{' '}
            {o.job_id ? (
              <Link to={ROUTES.jobDetail(o.job_id)} className="text-fg hover:text-primary">
                {o.job_title}
              </Link>
            ) : (
              <span>{o.job_title ?? '—'} (удалена)</span>
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          <span className="text-[15px] font-semibold">{formatKgs(o.amount_kgs)}</span>
        </div>
      </div>

      {o.status === 'awaiting_payment' && (
        <div className="mt-4 space-y-4">
          {instructions ? (
            <div className="rounded-xl bg-surface-2 p-4">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-subtle">
                <Wallet className="size-3.5" /> Как оплатить
              </p>
              <p className="mt-1 whitespace-pre-line text-[13.5px]">{instructions}</p>
              <p className="mt-2 text-[12.5px] text-muted">
                Сумма: <b className="text-fg">{formatKgs(o.amount_kgs)}</b>. В назначении платежа укажите «Заявка №{o.number}».
              </p>
            </div>
          ) : (
            <Alert tone="warning">Реквизиты временно недоступны. Не оплачивайте, пока они не появятся здесь.</Alert>
          )}
          <form onSubmit={submit} className="space-y-3">
            <Field
              label="После оплаты: как вы оплатили"
              htmlFor={`note-${o.id}`}
              error={error ?? undefined}
              hint="Например: MBank, 10 декабря, перевод № 123456. По этим данным администратор найдёт платёж."
            >
              <Textarea id={`note-${o.id}`} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" loading={busy}>
                Сообщить об оплате
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={cancel}>
                Отменить заявку
              </Button>
            </div>
          </form>
        </div>
      )}

      {o.status === 'pending_review' && (
        <div className="mt-4 space-y-3">
          <p className="text-[13px] text-muted">
            Отправлено {formatDay(o.submitted_at)}. Ваш комментарий: «{o.payer_note}». Обычно проверка занимает до одного рабочего дня.
          </p>
          <Button size="sm" variant="ghost" disabled={busy} onClick={cancel}>
            Отменить заявку
          </Button>
        </div>
      )}

      {o.status === 'paid' && (
        <p className="mt-4 text-[13px] text-muted">
          Оплата подтверждена {formatDay(o.decided_at)}. Закрепление с {formatDay(o.active_from)} по {formatDay(o.active_until)}.
        </p>
      )}

      {o.status === 'rejected' && (
        <Alert tone="danger" className="mt-4" title="Заявка отклонена">
          {o.admin_note}
        </Alert>
      )}

      {o.status === 'cancelled' &&<p className="mt-4 text-[13px] text-muted">Заявка отменена {formatDay(o.decided_at)}.</p>}
    </Card>
  )
}
