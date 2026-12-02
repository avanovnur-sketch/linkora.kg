import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { Badge } from '@/components/ui/display'
import type { BadgeKey, NavItem } from '@/config/navigation'
import { cn } from '@/lib/cn'

function isWithin(pathname: string, to?: string) {
  return !!to && (pathname === to || pathname.startsWith(to + '/'))
}

/**
 * Пункт меню раздела. Поддерживает:
 *  - активное состояние,
 *  - вложенные пункты (раскрывающаяся группа),
 *  - счётчик,
 *  - будущие функции («Скоро» — без ссылки, aria-disabled).
 */
export function NavItemLink({
  item,
  badges,
  depth = 0,
  onNavigate,
}: {
  item: NavItem
  badges: Partial<Record<BadgeKey, number>>
  depth?: number
  onNavigate?: () => void
}) {
  const { pathname } = useLocation()
  const hasChildren = !!item.children?.length
  const childActive = hasChildren && item.children!.some((c) => isWithin(pathname, c.to))
  const [open, setOpen] = useState(childActive)
  const Icon = item.icon
  const count = item.badge ? badges[item.badge] : undefined
  const base = 'group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors'
  const pad = depth > 0 ? 'pl-9' : ''

  if (item.soon) {
    return (
      <div aria-disabled="true" title={`Появится: ${item.soon}`} className={cn(base, pad, 'cursor-default text-subtle')}>
        <Icon className="size-[18px] shrink-0 opacity-70" />
        <span className="flex-1 truncate">{item.label}</span>
        <Badge className="py-0 text-[10.5px]">Скоро</Badge>
      </div>
    )
  }

  if (hasChildren) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={cn(base, pad, childActive ? 'text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
        >
          <Icon className="size-[18px] shrink-0" />
          <span className="flex-1 truncate text-left">{item.label}</span>
          <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
        </button>
        {open && (
          <ul className="mt-0.5 space-y-0.5">
            {item.children!.map((c) => (
              <li key={c.id}>
                <NavItemLink item={c} badges={badges} depth={depth + 1} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <NavLink
      to={item.to!}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(base, pad, isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg')
      }
    >
      <Icon className="size-[18px] shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {count ? (
        <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] font-semibold leading-5 text-primary-fg">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </NavLink>
  )
}
