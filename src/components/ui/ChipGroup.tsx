import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

type Option<T extends string> = { value: T; label: string; description?: string }

/** Мультивыбор в виде «чипов» (или одиночный выбор при single) */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  single,
  max,
  className,
  invalid,
}: {
  options: Option<T>[]
  value: T[]
  onChange: (next: T[]) => void
  single?: boolean
  max?: number
  className?: string
  invalid?: boolean
}) {
  const toggle = (v: T) => {
    if (single) return onChange([v])
    if (value.includes(v)) onChange(value.filter((x) => x !== v))
    else if (!max || value.length < max) onChange([...value, v])
  }
  return (
    <div className={cn('flex flex-wrap gap-2', className)} role="group" aria-invalid={invalid || undefined}>
      {options.map((o) => {
        const active = value.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => toggle(o.value)}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all duration-150',
              active
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-border-strong bg-surface text-muted hover:border-subtle hover:text-fg',
              invalid && !active && 'border-danger/50',
            )}
          >
            {active && <Check className="size-3.5" aria-hidden />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Карточки с чекбоксами для крупных вариантов */
export function OptionCards<T extends string>({
  options,
  value,
  onChange,
  columns = 2,
}: {
  options: Option<T>[]
  value: T[]
  onChange: (next: T[]) => void
  columns?: 2 | 3
}) {
  return (
    <div className={cn('grid gap-2.5 sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {options.map((o) => {
        const active = value.includes(o.value)
        return (
          <button
            type="button"
            key={o.value}
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((x) => x !== o.value) : [...value, o.value])}
            className={cn(
              'flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all duration-150',
              active ? 'border-primary bg-primary-soft/60 ring-1 ring-primary' : 'border-border-strong bg-surface hover:border-subtle',
            )}
          >
            <span
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded-md border transition-colors',
                active ? 'border-primary bg-primary text-primary-fg' : 'border-border-strong',
              )}
            >
              {active && <Check className="size-3.5" />}
            </span>
            <span className="font-medium">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
