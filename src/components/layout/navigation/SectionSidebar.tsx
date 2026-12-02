import { PanelLeftClose } from 'lucide-react'
import type { NavSection } from '@/config/navigation'
import { useNavBadges } from '@/hooks/useNavigation'
import { NavItemLink } from './NavItemLink'

/** Список групп и пунктов раздела — общий для десктопной панели и мобильного меню */
export function SectionNav({ section, onNavigate }: { section: NavSection; onNavigate?: () => void }) {
  const badges = useNavBadges()
  return (
    <nav aria-label={section.label} className="space-y-5">
      {section.groups.map((group) => (
        <div key={group.id}>
          {group.label && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-subtle">{group.label}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.id}>
                <NavItemLink item={item} badges={badges} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** Боковая панель текущего раздела (десктоп) */
export function SectionSidebar({ section, onCollapse }: { section: NavSection; onCollapse: () => void }) {
  const Icon = section.icon
  return (
    <aside className="sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-[var(--sidebar-section-w)] shrink-0 animate-fade-in flex-col border-r border-border bg-surface/60 lg:flex">
      <div className="flex h-14 items-center justify-between gap-2 px-4">
        <p className="flex min-w-0 items-center gap-2 font-display text-[15px] font-bold">
          <Icon className="size-[18px] shrink-0 text-primary" />
          <span className="truncate">{section.label}</span>
        </p>
        <button
          type="button"
          onClick={onCollapse}
          className="grid size-8 place-items-center rounded-lg text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label="Скрыть меню раздела"
          title="Скрыть меню раздела"
        >
          <PanelLeftClose className="size-4" />
        </button>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-6">
        <SectionNav section={section} />
      </div>
    </aside>
  )
}
