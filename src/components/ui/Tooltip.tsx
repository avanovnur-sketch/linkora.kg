import { useId, type ReactElement, type ReactNode } from 'react'
import { cloneElement } from 'react'
import { cn } from '@/lib/cn'

/**
 * Лёгкая подсказка на CSS: показывается при наведении и фокусе.
 * Текст связан с элементом через aria-describedby, поэтому доступен скринридерам.
 */
export function Tooltip({
  content,
  children,
  side = 'right',
  disabled,
}: {
  content: ReactNode
  children: ReactElement<{ 'aria-describedby'?: string }>
  side?: 'right' | 'bottom' | 'top'
  disabled?: boolean
}) {
  const id = useId()
  if (disabled) return children
  return (
    <span className="group/tt relative inline-flex">
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        role="tooltip"
        id={id}
        className={cn(
          'pointer-events-none absolute z-popover whitespace-nowrap rounded-md bg-fg px-2 py-1 text-[12px] font-medium text-bg opacity-0 shadow-popover transition-opacity duration-150',
          'group-hover/tt:opacity-100 group-has-[:focus-visible]/tt:opacity-100',
          side === 'right' && 'left-full top-1/2 ml-2 -translate-y-1/2',
          side === 'bottom' && 'left-1/2 top-full mt-2 -translate-x-1/2',
          side === 'top' && 'bottom-full left-1/2 mb-2 -translate-x-1/2',
        )}
      >
        {content}
      </span>
    </span>
  )
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded border border-border-strong bg-surface-2 px-1 font-sans text-[11px] font-medium text-muted', className)}>
      {children}
    </kbd>
  )
}
