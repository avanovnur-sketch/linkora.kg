import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pin } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Spinner } from '@/components/ui/display'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { billingService } from '@/services/billing.service'
import { formatDay, formatKgs, isFeaturedNow } from './format'

type Props = {
  job: { id: string; title: string; featured_until: string | null } | null
  onClose: () => void
}

/** Выбор услуги закрепления для вакансии → заявка → страница оплаты */
export function PromoteDialog({ job, onClose }: Props) {
  const navigate = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const catalog = useQuery({ queryKey: queryKeys.billingCatalog(), queryFn: billingService.catalog, enabled: !!job })
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const products = catalog.data?.products ?? []
  const code = picked ?? products[0]?.code ?? null
  const ready = !!catalog.data?.payments_enabled && products.length > 0
  const featuredNow = isFeaturedNow(job?.featured_until)

  const submit = async () => {
    if (!job || !code) return
    setBusy(true)
    try {
      await billingService.createOrder(code, job.id)
      await qc.invalidateQueries({ queryKey: queryKeys.billingAll() })
      toast.success('Заявка создана — осталось оплатить')
      onClose()
      navigate(ROUTES.jobsPromotion)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={!!job}
      onClose={onClose}
      title="Закрепить вакансию"
      description={job ? `«${job.title}» будет стоять первой в каталоге с меткой «Закреплено».` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          {ready && (
            <Button loading={busy} disabled={!code} onClick={submit}>
              Перейти к оплате
            </Button>
          )}
        </>
      }
    >
      {catalog.isPending ? (
        <div className="grid place-items-center py-8">
          <Spinner />
        </div>
      ) : catalog.isError ? (
        <Alert tone="danger">{getErrorMessage(catalog.error)}</Alert>
      ) : !ready ? (
        <Alert tone="info" title="Оплата пока не настроена">
          Платное продвижение скоро появится. Все остальные возможности для компаний работают бесплатно.
        </Alert>
      ) : (
        <div className="space-y-3">
          {featuredNow && (
            <Alert tone="success">Вакансия уже закреплена до {formatDay(job?.featured_until)}. Новый срок добавится к текущему.</Alert>
          )}
          <div role="radiogroup" aria-label="Срок закрепления" className="space-y-2">
            {products.map((p) => {
              const active = p.code === code
              return (
                <button
                  key={p.code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPicked(p.code)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                    active ? 'border-primary bg-primary-soft/60 ring-1 ring-primary' : 'border-border-strong hover:border-subtle',
                  )}
                >
                  <Pin className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-subtle')} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{p.title}</span>
                    {p.description && <span className="block text-[12.5px] text-muted">{p.description}</span>}
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{formatKgs(p.price_kgs)}</span>
                </button>
              )
            })}
          </div>
          <p className="text-[12.5px] text-muted">
            На следующем шаге вы увидите реквизиты. Закрепление включится после того, как администратор подтвердит оплату.
          </p>
        </div>
      )}
    </Modal>
  )
}
