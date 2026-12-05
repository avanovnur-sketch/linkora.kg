import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/cn'
import { spawnRipple } from '@/lib/ripple'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-primary-fg shadow-[0_1px_0_0_rgb(255_255_255/0.15)_inset,0_1px_2px_0_rgb(0_0_0/0.15)] hover:brightness-110 active:brightness-95',
  secondary: 'bg-surface-2 text-fg hover:bg-border/70',
  outline: 'border border-border-strong bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger text-white hover:brightness-110',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'size-9 rounded-lg',
}

const base =
  'relative inline-flex select-none items-center justify-center font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.96] active:duration-75'

/** Пустой слой, в котором рисуется волна от нажатия */
function RippleHost() {
  return <span data-ripple-host aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, disabled, children, type = 'button', onPointerDown, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        spawnRipple(e)
      }}
      className={cn(
        base,
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      <RippleHost />
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
})

export type ButtonAnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: Size }

/** Ссылка, которая выглядит и ведёт себя как кнопка (tel:, mailto:, внешние сайты) */
export function ButtonAnchor({ className, variant = 'primary', size = 'md', children, onPointerDown, ...props }: ButtonAnchorProps) {
  return (
    <a
      onPointerDown={(e) => {
        onPointerDown?.(e)
        spawnRipple(e)
      }}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      <RippleHost />
      {children}
    </a>
  )
}
