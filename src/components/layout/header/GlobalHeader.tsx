import { Link } from 'react-router'
import { MessagesSquare, Search } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { Button } from '@/components/ui/Button'
import { Kbd } from '@/components/ui/Tooltip'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useNavBadges } from '@/hooks/useNavigation'
import { AccountMenu } from './AccountMenu'
import { NotificationsButton } from './NotificationsButton'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function GlobalHeader({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { session, initializing } = useAuth()
  const unread = useNavBadges().messages ?? 0

  return (
    <header className="sticky top-0 z-header h-[var(--header-h)] border-b border-border bg-bg/85 backdrop-blur-md">
      <div className="flex h-full items-center gap-3 px-4 sm:px-5">
        <Logo className="shrink-0" />

        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-border-strong bg-surface px-3 text-sm text-subtle transition-colors hover:border-subtle md:flex"
          >
            <Search className="size-4" />
            <span className="flex-1 text-left">Поиск по Linkora…</span>
            <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
            <Kbd>K</Kbd>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Поиск"
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg md:hidden"
          >
            <Search className="size-[18px]" />
          </button>

          <LanguageSwitcher />
          {initializing ? null : session ? (
            <>
              <Link
                to={ROUTES.messages}
                aria-label="Мессенджер"
                className="relative hidden size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg sm:grid"
              >
                <MessagesSquare className="size-[18px]" />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-bg" />}
              </Link>
              <NotificationsButton />
              <span className="ml-1">
                <AccountMenu />
              </span>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Link to={ROUTES.login} className="hidden sm:block">
                <Button size="sm" variant="ghost">
                  Войти
                </Button>
              </Link>
              <Link to={ROUTES.register}>
                <Button size="sm">Регистрация</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
