import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BellPlus, BellRing } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobAlertsService } from '@/services/jobAlerts.service'
import type { Json } from '@/types/database'
import type { JobFilters } from '@/types/jobs'
import { alertFromFilters, alertTitleFromFilters } from './alerts'

/** Ключ для сравнения фильтров без учёта порядка и регистра — так же нормализует база */
function filtersKey(raw: Json | Record<string, unknown>): string {
  const obj = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>
  return JSON.stringify(
    Object.keys(obj)
      .sort()
      .map((k) => {
        const v = obj[k]
        return [k, Array.isArray(v) ? v.map((x) => String(x).trim().toLowerCase()).sort() : String(v).trim().toLowerCase()]
      }),
  )
}

/** «Подписаться на этот поиск»: сохраняет фильтры, база присылает уведомление о новых вакансиях */
export function SubscribeToSearchButton({ filters, size = 'sm' }: { filters: JobFilters; size?: 'sm' | 'md' }) {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)

  const alerts = useQuery({
    queryKey: queryKeys.jobAlerts(user?.id ?? ''),
    queryFn: () => jobAlertsService.list(user!.id),
    enabled: !!user,
    staleTime: 60_000,
  })

  const payload = alertFromFilters(filters)
  const key = filtersKey(payload)
  const existing = useMemo(() => alerts.data?.find((a) => filtersKey(a.filters) === key), [alerts.data, key])

  if (!user) {
    return (
      <Link to={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.jobs)}`}>
        <Button variant="outline" size={size}>
          <BellPlus className="size-4" /> Подписаться на поиск
        </Button>
      </Link>
    )
  }

  if (existing) {
    return (
      <Link to={ROUTES.jobsAlerts}>
        <Button variant="ghost" size={size} title="Этот поиск уже сохранён — управлять подписками">
          <BellRing className="size-4 text-primary" /> Вы подписаны
        </Button>
      </Link>
    )
  }

  const subscribe = async () => {
    setBusy(true)
    try {
      await jobAlertsService.create(user.id, alertTitleFromFilters(filters, t.options), payload)
      toast.success('Подписка сохранена. Пришлём уведомление, когда появится подходящая вакансия.')
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobAlerts(user.id) })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="outline" size={size} loading={busy} onClick={subscribe} title="Уведомлять о новых вакансиях по этим фильтрам">
      <BellPlus className="size-4" /> Подписаться на поиск
    </Button>
  )
}
