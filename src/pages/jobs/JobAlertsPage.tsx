import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, Search, Trash2 } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Switch } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { describeAlert, filtersFromAlert } from '@/features/jobs/alerts'
import { formatPublished } from '@/features/jobs/format'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobAlertsService } from '@/services/jobAlerts.service'
import type { JobAlertRow } from '@/types/database'

const MAX_ALERTS = 10

export default function JobAlertsPage() {
  const { user } = useAuth()
  const alerts = useQuery({ queryKey: queryKeys.jobAlerts(user!.id), queryFn: () => jobAlertsService.list(user!.id) })

  return (
    <>
      <PageHeader
        title="Подписки на вакансии"
        description="Сохраните поиск в каталоге — когда появится подходящая вакансия, придёт уведомление в колокольчик."
        action={
          <Link to={ROUTES.jobs}>
            <Button variant="outline">
              <Search className="size-4" /> К вакансиям
            </Button>
          </Link>
        }
      />
      {alerts.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : alerts.isError ? (
        <ErrorState description={getErrorMessage(alerts.error)} onRetry={() => alerts.refetch()} />
      ) : alerts.data.length === 0 ? (
        <EmptyState
          icon={<BellRing className="size-5" />}
          title="Подписок пока нет"
          description="Откройте каталог, выберите фильтры и нажмите «Подписаться на поиск»."
          action={
            <Link to={ROUTES.jobs}>
              <Button size="sm">
                <Search className="size-4" /> Перейти к вакансиям
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {alerts.data.length} из {MAX_ALERTS} подписок
          </p>
          {alerts.data.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </>
  )
}

function AlertCard({ alert }: { alert: JobAlertRow }) {
  const { t } = useI18n()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const filters = filtersFromAlert(alert.filters)
  const parts = describeAlert(filters, t.options)

  const act = async (fn: () => Promise<void>, success?: string) => {
    setBusy(true)
    try {
      await fn()
      if (success) toast.success(success)
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobAlerts(alert.user_id) })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    const ok = await confirm({ title: 'Удалить подписку?', description: `Уведомления по подписке «${alert.title}» больше не будут приходить.` })
    if (ok) await act(() => jobAlertsService.remove(alert.id), 'Подписка удалена')
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold">{alert.title}</h2>
            {!alert.is_active && <Badge>На паузе</Badge>}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {parts.length ? (
              parts.map((p) => (
                <span key={p} className="rounded-md bg-surface-2 px-2 py-0.5 text-[13px] text-muted">
                  {p}
                </span>
              ))
            ) : (
              <span className="text-[13px] text-muted">Все новые вакансии без фильтров</span>
            )}
          </div>
          <p className="mt-2 text-[13px] text-subtle">
            {alert.last_notified_at ? `Последнее уведомление — ${formatPublished(alert.last_notified_at)}` : 'Подходящих новых вакансий пока не было'}
          </p>
        </div>
        <Switch
          checked={alert.is_active}
          disabled={busy}
          onChange={(v) => act(() => jobAlertsService.setActive(alert.id, v), v ? 'Уведомления включены' : 'Подписка на паузе')}
          label={<span className="sr-only">Присылать уведомления</span>}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate(ROUTES.jobs, { state: { filters } })}>
          <Search className="size-4" /> Открыть поиск
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={remove} className="text-danger">
          <Trash2 className="size-4" /> Удалить
        </Button>
      </div>
    </Card>
  )
}
