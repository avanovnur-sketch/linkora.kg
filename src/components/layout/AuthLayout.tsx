import type { ReactNode } from 'react'
import { AnimatedWaves } from '@/components/ui/AnimatedWaves'
import { BRAND } from '@/constants/brand'
import { BadgeCheck, Layers, ShieldCheck } from 'lucide-react'
import { Logo } from './Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ThemeToggle } from './ThemeToggle'

const YEAR = new Date().getFullYear()

const POINTS = [
  { Icon: Layers, title: 'Единый профессиональный профиль', text: 'Навыки, опыт, образование и портфолио — в одном месте.' },
  { Icon: ShieldCheck, title: 'Приватность под контролем', text: 'Вы решаете, кто видит каждый раздел профиля.' },
  { Icon: BadgeCheck, title: 'Подтверждённые аккаунты', text: 'Подключайте GitHub и другие сервисы через OAuth.' },
]

export function AuthLayout({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,black,transparent_85%)]"
        />
        <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 size-[420px] rounded-full bg-primary/15 blur-3xl" />
        <AnimatedWaves variant="ambient" className="absolute inset-x-0 bottom-0 h-1/2" />
        <Logo className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-[34px] font-extrabold leading-[1.1]">
            Профессиональная платформа для IT-специалистов и бизнеса
          </h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-bg text-primary">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[13px] text-subtle">© {YEAR} {BRAND.name}</p>
      </aside>

      <main className="relative flex flex-col">
        <AnimatedWaves variant="ambient" className="fixed inset-x-0 bottom-0 -z-10 h-[30vh] lg:hidden" />
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Logo className="lg:invisible" />
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8">
          <div className="w-full max-w-[420px] animate-slide-up">
            <div className="mb-7">
              <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
              {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
