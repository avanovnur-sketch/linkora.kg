import { Link } from 'react-router'
import { BRAND } from '@/constants/brand'
import { cn } from '@/lib/cn'

/** Знак Linkora: два связанных узла */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-fg shadow-sm', className)}>
      <svg viewBox="0 0 32 32" className="size-5" aria-hidden>
        <circle cx="11" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <circle cx="21" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      </svg>
    </span>
  )
}

export function Logo({ className, to = '/', compact }: { className?: string; to?: string; compact?: boolean }) {
  return (
    <Link
      to={to}
      aria-label={`${BRAND.name} — на главную`}
      className={cn('inline-flex items-center gap-2.5 font-display text-[18px] font-extrabold tracking-tight', className)}
    >
      <LogoMark />
      {!compact && (
        <span>
          Link<span className="text-primary">ora</span>
        </span>
      )}
    </Link>
  )
}
