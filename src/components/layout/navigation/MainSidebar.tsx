import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { ChevronsLeft, ChevronsRight, PanelLeftOpen } from 'lucide-react'
import { Tooltip } from '@/components/ui/Tooltip'
import { homeNavigation, type NavSection } from '@/config/navigation'
import { useNavigation } from '@/hooks/useNavigation'
import { cn } from '@/lib/cn'

/**
 * Главная панель: переходы между разделами платформы и личными разделами.
 * Свёрнутый режим — только иконки (с подсказками), развёрнутый — иконки с подписями.
 */
export function MainSidebar({
  expanded,
  onToggleExpanded,
  sectionHidden,
  onShowSection,
}: {
  expanded: boolean
  onToggleExpanded: () => void
  sectionHidden: boolean
  onShowSection: () => void
}) {
  const { platform, personal, current } = useNavigation()

  return (
    <aside
      className={cn(
        'sticky top-[var(--header-h)] z-sidebar hidden h-[calc(100dvh-var(--header-h))] shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex',
        expanded ? 'w-56' : 'w-[var(--sidebar-main-w)]',
      )}
    >
      <nav
        aria-label="Разделы платформы"
        // в свёрнутом режиме подсказки выходят за край панели, поэтому без обрезки
        className={cn('flex-1 px-2.5 py-3', expanded ? 'scrollbar-thin overflow-y-auto overflow-x-hidden' : 'overflow-visible')}
      >
        <SectionList sections={platform} current={current} expanded={expanded} />
        {personal.length > 0 && (
          <>
            <div className="mx-2 my-3 h-px bg-border" />
            {expanded && <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">Моё</p>}
            <SectionList sections={personal} current={current} expanded={expanded} />
          </>
        )}
      </nav>

      <div className="space-y-1 border-t border-border p-2.5">
        {sectionHidden && current && current.groups.length > 0 && (
          <RailButton expanded={expanded} label="Показать меню раздела" onClick={onShowSection} icon={<PanelLeftOpen className="size-[18px]" />} />
        )}
        <RailButton
          expanded={expanded}
          label={expanded ? 'Свернуть панель' : 'Развернуть панель'}
          onClick={onToggleExpanded}
          icon={expanded ? <ChevronsLeft className="size-[18px]" /> : <ChevronsRight className="size-[18px]" />}
        />
      </div>
    </aside>
  )
}

function SectionList({ sections, current, expanded }: { sections: NavSection[]; current: NavSection | null; expanded: boolean }) {
  return (
    <ul className="space-y-1">
      {sections.map((s) => {
        const Icon = s.icon
        const active = current?.id === s.id
        const link = (
          <NavLink
            to={s.to}
            end={s.id === homeNavigation.id}
            aria-current={active ? 'page' : undefined}
            aria-label={expanded ? undefined : s.label}
            className={cn(
              'flex items-center rounded-xl text-[13.5px] font-medium transition-colors',
              expanded ? 'gap-3 px-3 py-2' : 'size-11 justify-center',
              active ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            <Icon className="size-5 shrink-0" />
            {expanded && <span className="truncate">{s.label}</span>}
          </NavLink>
        )
        return (
          <li key={s.id} className={cn(!expanded && 'flex justify-center')}>
            {expanded ? link : <Tooltip content={s.label}>{link}</Tooltip>}
          </li>
        )
      })}
    </ul>
  )
}

function RailButton({ expanded, label, onClick, icon }: { expanded: boolean; label: string; onClick: () => void; icon: ReactNode }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex items-center rounded-xl text-[13px] text-subtle transition-colors hover:bg-surface-2 hover:text-fg',
        expanded ? 'w-full gap-3 px-3 py-2' : 'mx-auto size-11 justify-center',
      )}
    >
      {icon}
      {expanded && <span>{label}</span>}
    </button>
  )
  return expanded ? btn : <Tooltip content={label}>{btn}</Tooltip>
}
