import { useEffect, useState, type ComponentType } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Briefcase,
  Building2,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Plug,
  UserCog,
  UserRound,
  X,
} from 'lucide-react'
import { Avatar, Badge } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'

type NavItem = { to: string; label: string; Icon: ComponentType<{ className?: string }>; soon?: boolean; end?: boolean }

export function AppShell() {
  const { profile, user, signOut } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => setOpen(false), [location.pathname])

  const isDeveloper = profile?.account_type === 'developer'

  const main: NavItem[] = isDeveloper
    ? [
        { to: ROUTES.dashboard, label: t.nav.overview, Icon: LayoutDashboard, end: true },
        { to: ROUTES.dashboardProfile, label: t.nav.myProfile, Icon: UserRound },
        { to: ROUTES.dashboardPortfolio, label: t.nav.portfolio, Icon: FolderKanban },
        { to: ROUTES.dashboardProjects, label: t.nav.myProjects, Icon: Package, soon: true },
        { to: ROUTES.dashboardServices, label: t.nav.myServices, Icon: Briefcase, soon: true },
      ]
    : [
        { to: ROUTES.dashboard, label: t.nav.overview, Icon: LayoutDashboard, end: true },
        { to: ROUTES.dashboardCompany, label: t.nav.companyProfile, Icon: Building2 },
      ]

  const settings: NavItem[] = [
    { to: ROUTES.dashboardAccount, label: t.nav.account, Icon: UserCog },
    { to: ROUTES.dashboardConnections, label: t.nav.connections, Icon: Plug },
    { to: ROUTES.dashboardPrivacy, label: t.nav.privacy, Icon: Lock },
  ]

  const name = profile?.display_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || user?.email

  const handleSignOut = async () => {
    await signOut()
    navigate(ROUTES.login, { replace: true })
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo to={ROUTES.dashboard} />
        <button className="rounded-lg p-1.5 text-muted hover:bg-surface-2 lg:hidden" onClick={() => setOpen(false)} aria-label="Закрыть меню">
          <X className="size-5" />
        </button>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
        <NavSection items={main} />
        <p className="mb-1.5 mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-subtle">Настройки</p>
        <NavSection items={settings} />
      </nav>

      <div className="border-t border-border p-3">
        {profile?.username && (
          <NavLink
            to={ROUTES.publicProfile(profile.username)}
            className="mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-surface-2 hover:text-fg"
          >
            <ExternalLink className="size-4" /> {t.nav.publicProfile}
          </NavLink>
        )}
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar src={profile?.avatar_url} name={name} size={36} square={!isDeveloper} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-[12px] text-subtle">{profile?.username ? `@${profile.username}` : user?.email}</p>
          </div>
          <button
            onClick={handleSignOut}
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
            aria-label={t.nav.signOut}
            title={t.nav.signOut}
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[268px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-border bg-surface lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[85%] max-w-[300px] animate-slide-up border-r border-border bg-surface">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <button className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Открыть меню">
              <Menu className="size-5" />
            </button>
            <span className="text-sm text-muted">
              {isDeveloper ? 'Кабинет разработчика' : 'Кабинет компании / клиента'}
            </span>
          </div>
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function NavSection({ items }: { items: NavItem[] }) {
  const { t } = useI18n()
  return (
    <ul className="space-y-0.5">
      {items.map(({ to, label, Icon, soon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
              )
            }
          >
            <Icon className="size-[18px]" />
            <span className="flex-1">{label}</span>
            {soon && <Badge className="py-0 text-[10.5px]">{t.common.soon}</Badge>}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}
