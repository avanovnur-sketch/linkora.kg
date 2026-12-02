import { useEffect, useState } from 'react'
import { NavLink } from 'react-router'
import { Briefcase, GraduationCap, House, Layers, Menu, MessagesSquare, X } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { homeNavigation } from '@/config/navigation'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useNavigation } from '@/hooks/useNavigation'
import { cn } from '@/lib/cn'
import { SectionNav } from './SectionSidebar'

/**
 * Навигация на телефонах и планшетах:
 *  - нижняя панель с основными разделами;
 *  - выдвижное меню «Ещё» со всеми разделами и пунктами текущего раздела.
 */
export function MobileNavigation() {
  const { session } = useAuth()
  const { platform, personal, current } = useNavigation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const tabs = [
    { to: ROUTES.home, label: 'Главная', Icon: House, end: true },
    { to: ROUTES.jobs, label: 'Вакансии', Icon: Briefcase },
    { to: ROUTES.projects, label: 'Проекты', Icon: Layers },
    session
      ? { to: ROUTES.messages, label: 'Чаты', Icon: MessagesSquare }
      : { to: ROUTES.courses, label: 'Курсы', Icon: GraduationCap },
  ]

  return (
    <>
      <nav
        aria-label="Основная навигация"
        className="fixed inset-x-0 bottom-0 z-header border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="grid h-[var(--mobile-nav-h)] grid-cols-5">
          {tabs.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn('flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-primary' : 'text-muted')
                }
              >
                <Icon className="size-5" />
                {label}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="mobile-drawer"
              className={cn('flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium', open ? 'text-primary' : 'text-muted')}
            >
              <Menu className="size-5" />
              Ещё
            </button>
          </li>
        </ul>
      </nav>

      {open && (
        <div className="fixed inset-0 z-drawer lg:hidden" id="mobile-drawer" role="dialog" aria-modal="true" aria-label="Меню">
          <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] animate-slide-up flex-col bg-surface shadow-modal">
            <div className="flex h-[var(--header-h)] items-center justify-between border-b border-border px-4">
              <Logo />
              <button onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2" aria-label="Закрыть меню">
                <X className="size-5" />
              </button>
            </div>
            <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4">
              {current && current.id !== homeNavigation.id && current.groups.length > 0 && (
                <div>
                  <p className="mb-2 px-3 font-display text-[15px] font-bold">{current.label}</p>
                  <SectionNav section={current} onNavigate={() => setOpen(false)} />
                </div>
              )}
              <DrawerSectionList title="Разделы" sections={platform} onNavigate={() => setOpen(false)} />
              {personal.length > 0 && <DrawerSectionList title="Моё" sections={personal} onNavigate={() => setOpen(false)} />}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function DrawerSectionList({
  title,
  sections,
  onNavigate,
}: {
  title: string
  sections: ReturnType<typeof useNavigation>['platform']
  onNavigate: () => void
}) {
  return (
    <div>
      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</p>
      <ul className="space-y-0.5">
        {sections.map((s) => {
          const Icon = s.icon
          return (
            <li key={s.id}>
              <NavLink
                to={s.to}
                end={s.id === homeNavigation.id}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                    isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
                  )
                }
              >
                <Icon className="size-[18px]" />
                {s.label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
