import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Building2, Check, Code2, LogOut } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { profileService } from '@/services/profile.service'
import type { Enums } from '@/types/database'

export default function AccountTypePage() {
  const { t } = useI18n()
  const { profile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Enums<'account_type'> | null>(profile?.account_type ?? null)
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()
  const c = t.onboarding.chooseType

  const options = [
    { value: 'developer' as const, Icon: Code2, title: c.developerTitle, text: c.developerText, points: c.developerPoints },
    { value: 'company' as const, Icon: Building2, title: c.companyTitle, text: c.companyText, points: c.companyPoints },
  ]

  const submit = () =>
    run(async () => {
      if (!selected) return
      setError(null)
      try {
        await profileService.chooseAccountType(selected)
        await refreshProfile()
        navigate(selected === 'developer' ? ROUTES.onboardingDeveloper : ROUTES.onboardingCompany, { replace: true })
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <Logo />
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            <LogOut className="size-4" /> {t.nav.signOut}
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-6 sm:pt-12">
        <div className="animate-slide-up text-center">
          <p className="text-sm font-medium text-primary">
            {profile?.first_name ? `Добро пожаловать, ${profile.first_name}!` : 'Добро пожаловать!'}
          </p>
          <h1 className="mt-2 text-[28px] font-extrabold leading-tight sm:text-[34px]">{c.title}</h1>
          <p className="mx-auto mt-2 max-w-lg text-muted">{c.subtitle}</p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2" role="radiogroup">
          {options.map(({ value, Icon, title, text, points }, i) => {
            const active = selected === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelected(value)}
                style={{ animationDelay: `${80 + i * 70}ms` }}
                className={cn(
                  'group relative flex animate-slide-up flex-col rounded-2xl border bg-surface p-6 text-left transition-all duration-200',
                  active ? 'border-primary shadow-[0_0_0_3px_var(--ring)]' : 'border-border hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lg',
                )}
              >
                <span
                  className={cn(
                    'absolute right-5 top-5 grid size-6 place-items-center rounded-full border-2 transition-all',
                    active ? 'border-primary bg-primary text-primary-fg' : 'border-border-strong',
                  )}
                >
                  {active && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className={cn('grid size-12 place-items-center rounded-xl transition-colors', active ? 'bg-primary text-primary-fg' : 'bg-primary-soft text-primary')}>
                  <Icon className="size-6" />
                </span>
                <h2 className="mt-5 text-xl font-bold">{title}</h2>
                <p className="mt-1.5 text-sm text-muted">{text}</p>
                <ul className="mt-5 space-y-2 border-t border-border pt-4">
                  {points.map((p) => (
                    <li key={p} className="flex items-center gap-2 text-[13px]">
                      <Check className="size-4 text-success" /> {p}
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
        </div>

        {error && <Alert tone="danger" className="mt-6">{error}</Alert>}

        <div className="mt-8 flex justify-center">
          <Button size="lg" className="min-w-56" disabled={!selected} loading={pending} onClick={submit}>
            {c.continue}
          </Button>
        </div>
        <p className="mt-4 text-center text-[12.5px] text-subtle">
          Права администратора назначаются только администрацией платформы.
        </p>
      </main>
    </div>
  )
}
