import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft, Check, CircleAlert, PartyPopper } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, ProgressBar, Spinner } from '@/components/ui/display'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { profileService } from '@/services/profile.service'
import { MISSING_FIELD_LABELS, developerCompleteness, loadDeveloperCounts, type DeveloperCounts } from '@/utils/completeness'
import { useStep } from '../context'

export function FinishStep() {
  const { t } = useI18n()
  const { profile, dev, userId, mode, goTo } = useStep()
  const { refreshProfile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [counts, setCounts] = useState<DeveloperCounts | null>(null)
  const [missing, setMissing] = useState<string[] | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([loadDeveloperCounts(userId), profileService.getMissingFields()])
      .then(([c, m]) => {
        if (cancelled) return
        setCounts(c)
        setMissing(m)
      })
      .catch((e) => toast.error(getErrorMessage(e)))
    return () => {
      cancelled = true
    }
  }, [userId, toast])

  if (!counts || !missing) return <Spinner label={t.common.loading} />

  const { percent, items } = developerCompleteness(profile, dev, counts)

  const finish = () =>
    run(async () => {
      try {
        const res = await profileService.completeOnboarding()
        if (!res.ok) {
          setMissing(res.missing)
          toast.error('Заполните обязательные поля')
          return
        }
        await refreshProfile()
        toast.success('Профиль сохранён! Добро пожаловать в личный кабинет')
        navigate(ROUTES.dashboard, { replace: true })
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <div className="space-y-7">
      <div className="rounded-2xl border border-border bg-bg/60 p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-muted">Заполненность профиля</p>
            <p className="font-display text-4xl font-extrabold">{percent}%</p>
          </div>
          <PartyPopper className="size-9 text-primary" />
        </div>
        <ProgressBar value={percent} className="mt-4" />
      </div>

      {missing.length > 0 ? (
        <Alert tone="warning" title="Не заполнены обязательные поля">
          <ul className="mt-1 space-y-1">
            {missing.map((m) => {
              const info = MISSING_FIELD_LABELS[m]
              return (
                <li key={m}>
                  {info?.step ? (
                    <button type="button" className="text-primary underline" onClick={() => goTo(info.step!)}>
                      {info.label}
                    </button>
                  ) : (
                    (info?.label ?? m)
                  )}
                </li>
              )
            })}
          </ul>
        </Alert>
      ) : (
        <Alert tone="success" title="Все обязательные поля заполнены">
          {mode === 'onboarding' ? 'Можно сохранить профиль и перейти в личный кабинет.' : 'Профиль в порядке.'}
        </Alert>
      )}

      <div>
        <h3 className="mb-3 text-[15px] font-semibold">Что ещё можно улучшить</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((i) => (
            <li key={i.key}>
              <button
                type="button"
                onClick={() => i.step && goTo(i.step)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors',
                  i.done ? 'border-border text-muted' : 'border-border-strong hover:border-primary',
                )}
              >
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', i.done ? 'bg-success text-white' : 'bg-warning-soft text-warning')}>
                  {i.done ? <Check className="size-3.5" strokeWidth={3} /> : <CircleAlert className="size-3.5" />}
                </span>
                <span className={cn(i.done && 'line-through decoration-border-strong')}>{i.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="sticky bottom-[var(--content-bottom)] z-10 -mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/95 px-5 py-3.5 backdrop-blur sm:-mx-7 sm:px-7">
        <Button variant="ghost" onClick={() => goTo(9)}>
          <ArrowLeft className="size-4" /> {t.common.back}
        </Button>
        {mode === 'onboarding' ? (
          <Button onClick={finish} loading={pending} disabled={missing.length > 0}>
            Сохранить профиль и перейти в кабинет
          </Button>
        ) : (
          <Button variant="outline" onClick={() => navigate(ROUTES.dashboard)}>
            В обзор кабинета
          </Button>
        )}
      </div>
    </div>
  )
}
