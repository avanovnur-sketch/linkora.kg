import { Star } from 'lucide-react'
import { cn } from '@/lib/cn'
import { pluralize } from '@/utils/format'

/** «★ 4.8 (12 отзывов)» или «Нет отзывов» */
export function RatingSummary({ rating, count, className }: { rating: number | null; count: number; className?: string }) {
  if (!count || rating == null) return <span className={cn('text-subtle', className)}>Нет отзывов</span>
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <Star className="size-3.5 fill-warning text-warning" aria-hidden />
      <span className="font-semibold text-fg">{Number(rating).toFixed(1)}</span>
      <span className="text-muted">
        ({count} {pluralize(count, ['отзыв', 'отзыва', 'отзывов'])})
      </span>
    </span>
  )
}

/** Пять звёзд: только просмотр или выбор оценки */
export function Stars({
  value,
  onChange,
  size = 'sm',
}: {
  value: number
  onChange?: (v: number) => void
  size?: 'sm' | 'lg'
}) {
  const cls = size === 'lg' ? 'size-7' : 'size-4'
  if (!onChange) {
    return (
      <span className="inline-flex gap-0.5" aria-label={`Оценка ${value} из 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn(cls, i <= value ? 'fill-warning text-warning' : 'text-border-strong')} aria-hidden />
        ))}
      </span>
    )
  }
  return (
    <span className="inline-flex gap-1" role="radiogroup" aria-label="Оценка">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} из 5`}
          onClick={() => onChange(i)}
          className="rounded transition-transform hover:scale-110"
        >
          <Star className={cn(cls, i <= value ? 'fill-warning text-warning' : 'text-border-strong')} />
        </button>
      ))}
    </span>
  )
}
