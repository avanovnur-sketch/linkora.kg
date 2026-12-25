import type { ReactNode } from 'react'
import { LogOut } from 'lucide-react'
import { AnimatedWaves } from '@/components/ui/AnimatedWaves'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/AuthProvider'
import { Logo } from './Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ThemeToggle } from './ThemeToggle'

export function OnboardingLayout({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  const { signOut } = useAuth()
  return (
    <div className="min-h-dvh">
      <AnimatedWaves variant="ambient" className="fixed inset-x-0 bottom-0 -z-10 h-[38vh]" />
      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={() => signOut()}>
              <LogOut className="size-4" /> <span className="hidden sm:inline">Выйти</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8 animate-fade-in">
          <h1 className="text-[26px] font-extrabold sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
        </div>
        {children}
      </main>
    </div>
  )
}
