import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/cn'

/**
 * Всплывающая панель, привязанная к кнопке. Закрывается по Escape и клику вне.
 * trigger получает props для кнопки (aria-атрибуты и обработчик).
 */
export function Popover({
  trigger,
  children,
  align = 'end',
  className,
  role = 'dialog',
  label,
  side = 'bottom',
}: {
  trigger: (props: {
    onClick: (e: ReactMouseEvent<HTMLElement>) => void
    'aria-expanded': boolean
    'aria-haspopup': 'dialog' | 'menu'
    'aria-controls': string
  }) => ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  align?: 'start' | 'end'
  className?: string
  role?: 'dialog' | 'menu'
  label?: string
  /** 'auto' — открыть вверх, если кнопка в нижней части экрана */
  side?: 'bottom' | 'top' | 'auto'
}) {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(side === 'top')
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  const toggle = (e: ReactMouseEvent<HTMLElement>) => {
    if (!open && side === 'auto') {
      const rect = e.currentTarget.getBoundingClientRect()
      setUp(rect.bottom > window.innerHeight * 0.55)
    }
    setOpen((v) => !v)
  }

  // Панель не должна вылезать за края экрана: на телефоне сдвигаем её по горизонтали.
  // Считаем от кнопки и ширины панели, а не от getBoundingClientRect — на нём искажает анимация масштаба.
  useLayoutEffect(() => {
    const panel = panelRef.current
    const root = rootRef.current
    if (!open || !panel || !root) return
    const place = () => {
      const margin = 8
      // Границы: экран, а если кнопка внутри прокручиваемого блока (лента чата) — ещё и он, он обрезает панель
      let minX = margin
      let maxX = document.documentElement.clientWidth - margin
      for (let el = root.parentElement; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).overflowX !== 'visible') {
          const r = el.getBoundingClientRect()
          minX = Math.max(minX, r.left + 4)
          maxX = Math.min(maxX, r.right - 4)
          break
        }
      }
      const anchor = root.getBoundingClientRect()
      const width = panel.offsetWidth
      const left = align === 'end' ? anchor.right - width : anchor.left
      let dx = 0
      if (width >= maxX - minX || left < minX) dx = minX - left
      else if (left + width > maxX) dx = maxX - (left + width)
      panel.style.translate = dx ? `${Math.round(dx)}px 0` : ''
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        rootRef.current?.querySelector<HTMLElement>('[aria-controls]')?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      {trigger({ onClick: toggle, 'aria-expanded': open, 'aria-haspopup': role, 'aria-controls': id })}
      {open && (
        <div
          ref={panelRef}
          id={id}
          role={role}
          aria-label={label}
          className={cn(
            'absolute z-popover min-w-56 animate-scale-in overflow-hidden rounded-xl border border-border bg-surface shadow-popover',
            up ? 'bottom-full mb-2' : 'top-full mt-2',
            align === 'end' ? (up ? 'right-0 origin-bottom-right' : 'right-0 origin-top-right') : up ? 'left-0 origin-bottom-left' : 'left-0 origin-top-left',
            className,
          )}
        >
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}

export type MenuItem =
  | { type?: 'item'; label: ReactNode; icon?: ReactNode; onSelect: () => void; danger?: boolean; hint?: ReactNode }
  | { type: 'separator' }
  | { type: 'label'; label: ReactNode }

/** Меню действий с клавиатурной навигацией (стрелки, Home/End, Escape) */
export function DropdownMenu({
  trigger,
  items,
  header,
  align = 'end',
  label,
  side,
}: {
  trigger: Parameters<typeof Popover>[0]['trigger']
  items: MenuItem[]
  header?: ReactNode
  align?: 'start' | 'end'
  label: string
  side?: 'bottom' | 'top' | 'auto'
}) {
  return (
    <Popover trigger={trigger} align={align} role="menu" label={label} side={side}>
      {(close) => <MenuList items={items} header={header} close={close} />}
    </Popover>
  )
}

function MenuList({ items, header, close }: { items: MenuItem[]; header?: ReactNode; close: () => void }) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    if (!buttons.length) return
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const targets: Record<string, number> = {
      ArrowDown: (idx + 1) % buttons.length,
      ArrowUp: (idx - 1 + buttons.length) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    }
    if (e.key in targets) {
      e.preventDefault()
      buttons[targets[e.key]]?.focus()
    }
  }

  return (
    <div ref={listRef} onKeyDown={onKeyDown} className="py-1.5">
      {header}
      {items.map((item, i) => {
        if (item.type === 'separator') return <div key={i} role="separator" className="my-1.5 h-px bg-border" />
        if (item.type === 'label')
          return (
            <p key={i} className="px-3.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">
              {item.label}
            </p>
          )
        return (
          <button
            key={i}
            type="button"
            role="menuitem"
            onClick={() => {
              close()
              item.onSelect()
            }}
            className={cn(
              'flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2',
              item.danger ? 'text-danger' : 'text-fg',
            )}
          >
            {item.icon && <span className="text-muted [&_svg]:size-4">{item.icon}</span>}
            <span className="flex-1">{item.label}</span>
            {item.hint && <span className="text-[12px] text-subtle">{item.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}
