import { Link } from 'react-router'
import { cn } from '@/lib/cn'

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5 font-display text-[17px] font-extrabold tracking-tight', className)}>
      <span className="grid size-8 place-items-center rounded-[10px] bg-primary text-primary-fg shadow-sm">
        <svg viewBox="0 0 32 32" className="size-5" aria-hidden>
          <path
            d="M11 10l-5 6 5 6M21 10l5 6-5 6M18 8l-4 16"
            stroke="currentColor"
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>
        Dev<span className="text-primary">Platform</span>
      </span>
    </Link>
  )
}
