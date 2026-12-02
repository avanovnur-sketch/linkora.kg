import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Check } from 'lucide-react'
import { Card, ProgressBar, Spinner } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { developerService } from '@/services/developer.service'
import type { DeveloperProfileRow } from '@/types/database'
import { DevWizardContext, type StepContext, type WizardMode } from './context'
import { STEP_COMPONENTS, TOTAL_STEPS } from './steps'

export function DeveloperProfileEditor({ mode, basePath }: { mode: WizardMode; basePath: string }) {
  const { t, format } = useI18n()
  const { user, profile, refreshProfile } = useAuth()
  const params = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const userId = user!.id
  const stepParam = Number(params.step)
  const step = Number.isInteger(stepParam) && stepParam >= 1 && stepParam <= TOTAL_STEPS ? stepParam : null

  const queryClient = useQueryClient()
  const devKey = useMemo(() => queryKeys.developerProfile(userId), [userId])
  const devQuery = useQuery({ queryKey: devKey, queryFn: () => developerService.getProfile(userId) })
  const dev = devQuery.data ?? null
  const setDev = useCallback((row: DeveloperProfileRow | null) => queryClient.setQueryData(devKey, row), [queryClient, devKey])
  const loadDev = useCallback(() => queryClient.invalidateQueries({ queryKey: devKey }), [queryClient, devKey])

  const goTo = useCallback(
    (s: number) => {
      navigate(`${basePath}/${Math.min(TOTAL_STEPS, Math.max(1, s))}`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [navigate, basePath],
  )

  const ctx = useMemo<StepContext | null>(() => {
    if (!dev || !profile || !step) return null
    return {
      mode,
      step,
      totalSteps: TOTAL_STEPS,
      userId,
      profile,
      dev,
      reload: async () => {
        await Promise.all([loadDev(), refreshProfile()])
      },
      complete: async (andNext: boolean) => {
        try {
          const updated = await developerService.markStep(userId, step, dev.completed_steps)
          setDev(updated)
          if (andNext && step < TOTAL_STEPS) goTo(step + 1)
          else toast.success(mode === 'onboarding' ? t.onboarding.wizard.progressSaved : t.common.saved)
        } catch (e) {
          toast.error(getErrorMessage(e))
        }
      },
      goTo,
    }
  }, [dev, profile, step, mode, userId, loadDev, setDev, refreshProfile, goTo, toast, t])

  if (devQuery.isError) return <ErrorState description={getErrorMessage(devQuery.error)} onRetry={() => devQuery.refetch()} />
  if (!dev || !profile) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner label={t.common.loading} />
      </div>
    )
  }
  if (!step) {
    const resume = mode === 'onboarding' ? dev.current_step : 1
    return <Navigate to={`${basePath}/${resume}`} replace />
  }

  const StepComponent = STEP_COMPONENTS[step - 1]
  const done = new Set(dev.completed_steps)
  const progress = (done.size / TOTAL_STEPS) * 100

  return (
    <DevWizardContext.Provider value={ctx}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
        {/* Навигация по шагам */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="mb-4 hidden lg:block">
            <div className="mb-2 flex items-center justify-between text-[12.5px] text-muted">
              <span>Заполнено шагов</span>
              <span className="font-medium text-fg">
                {done.size}/{TOTAL_STEPS}
              </span>
            </div>
            <ProgressBar value={progress} />
          </div>
          <ol className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible">
            {t.dev.steps.map((s, i) => {
              const n = i + 1
              const active = n === step
              const isDone = done.has(n)
              return (
                <li key={n} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => goTo(n)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors',
                      active ? 'bg-surface font-semibold text-fg shadow-sm ring-1 ring-border' : 'text-muted hover:bg-surface-2 hover:text-fg',
                    )}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-full text-[11.5px] font-semibold transition-colors',
                        isDone ? 'bg-success text-white' : active ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted ring-1 ring-border',
                      )}
                    >
                      {isDone ? <Check className="size-3.5" strokeWidth={3} /> : n}
                    </span>
                    <span className="whitespace-nowrap lg:whitespace-normal">
                      <span className="lg:hidden">{s.short}</span>
                      <span className="hidden lg:inline">{s.title}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </aside>

        <Card key={step} className="animate-slide-up px-5 pt-6 sm:px-7 sm:pt-7">
          <p className="text-[12.5px] font-medium uppercase tracking-wider text-primary">
            {format(t.onboarding.wizard.stepOf, { n: step, total: TOTAL_STEPS })}
          </p>
          <h2 className="mt-1 text-2xl font-bold">{t.dev.steps[step - 1].title}</h2>
          <div className="mt-6">
            <StepComponent />
          </div>
        </Card>
      </div>
    </DevWizardContext.Provider>
  )
}
