import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { AnimatedWaves } from '@/components/ui/AnimatedWaves'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { homeNavigation, type NavSection } from '@/config/navigation'
import { useMessengerRealtime } from '@/features/messenger/useMessengerRealtime'
import { useNotificationsRealtime } from '@/features/notifications/hooks'
import { useAppUpdate } from '@/hooks/useAppUpdate'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'
import { useNavigation } from '@/hooks/useNavigation'
import { cn } from '@/lib/cn'
import { Footer } from './Footer'
import { CommandPalette } from './header/CommandPalette'
import { GlobalHeader } from './header/GlobalHeader'
import { MainSidebar } from './navigation/MainSidebar'
import { MobileNavigation } from './navigation/MobileNavigation'
import { SectionSidebar } from './navigation/SectionSidebar'

type LayoutPrefs = { mainExpanded: boolean; sectionHidden: boolean }

/**
 * Общая оболочка приложения: шапка, главная панель разделов, панель текущего раздела,
 * контент и мобильная навигация. Панель раздела меняется автоматически при переходе.
 */
export function GlobalLayout() {
  const { current } = useNavigation()
  const { pathname } = useLocation()
  const [prefs, setPrefs] = useLocalStorageState<LayoutPrefs>('layout', { mainExpanded: false, sectionHidden: false })
  const [searchOpen, setSearchOpen] = useState(false)
  // Живые обновления чатов, уведомлений и счётчиков непрочитанных — на всех страницах
  useMessengerRealtime()
  useNotificationsRealtime()
  // После деплоя открытая вкладка сама перейдёт на новую версию при следующем переходе
  useAppUpdate()

  const openSearch = useCallback(() => setSearchOpen(true), [])
  const closeSearch = useCallback(() => setSearchOpen(false), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  const showSection = !!current && current.id !== homeNavigation.id && current.groups.length > 0

  return (
    <div className="app-shell min-h-dvh">
      {/* Фоновые волны внизу экрана — на всех страницах, под контентом */}
      <AnimatedWaves variant="ambient" className="fixed inset-x-0 bottom-0 -z-10 h-[38vh]" />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-toast focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg"
      >
        Перейти к содержимому
      </a>
      <GlobalHeader onOpenSearch={openSearch} />
      <div className="flex">
        <MainSidebar
          expanded={prefs.mainExpanded}
          onToggleExpanded={() => setPrefs((p) => ({ ...p, mainExpanded: !p.mainExpanded }))}
          sectionHidden={prefs.sectionHidden}
          onShowSection={() => setPrefs((p) => ({ ...p, sectionHidden: false }))}
        />
        {showSection && current && !prefs.sectionHidden && (
          <SectionSidebar section={current} onCollapse={() => setPrefs((p) => ({ ...p, sectionHidden: true }))} />
        )}
        <div className="flex min-w-0 flex-1 flex-col pb-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom))] lg:pb-0">
          {showSection && current && <SectionTabs section={current} />}
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
            <ErrorBoundary resetKey={pathname}>
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </main>
          <Footer />
        </div>
      </div>
      <MobileNavigation />
      <CommandPalette open={searchOpen} onClose={closeSearch} />
    </div>
  )
}

/** Пункты текущего раздела в виде вкладок — на телефонах и планшетах */
function SectionTabs({ section }: { section: NavSection }) {
  const links = section.groups.flatMap((g) => g.items).filter((i) => i.to)
  const navRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  // Активная вкладка должна быть видна, даже если она за краем экрана
  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname])

  if (links.length < 2) return null
  return (
    <nav ref={navRef} aria-label={section.label} className="scrollbar-thin overflow-x-auto border-b border-border bg-surface/60 lg:hidden">
      <ul className="flex gap-1 px-4 py-2 sm:px-6">
        {links.map((i) => (
          <li key={i.id} className="shrink-0">
            <NavLink
              to={i.to!}
              end={i.end}
              className={({ isActive }) =>
                cn(
                  'block rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                  isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
                )
              }
            >
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
