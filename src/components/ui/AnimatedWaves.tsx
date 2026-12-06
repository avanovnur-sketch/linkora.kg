import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Волна с периодом 1200 по ширине: в SVG помещаются ровно четыре периода,
 * поэтому сдвиг слоя на половину своей ширины даёт бесшовный бесконечный цикл,
 * а на широком экране волны не растягиваются в плоскую линию.
 */
const PERIOD = 1200
const VIEW_W = PERIOD * 4
const VIEW_H = 200

function wavePath(y: number, a: number) {
  const q = PERIOD / 6
  let d = `M0 ${y} C${q} ${y - a} ${2 * q} ${y - a} ${PERIOD / 2} ${y}`
  for (let x = PERIOD / 2; x < VIEW_W; x += PERIOD / 2) {
    const sign = (x / (PERIOD / 2)) % 2 === 1 ? 1 : -1
    d += ` S${x + 2 * q} ${y + sign * a} ${x + PERIOD / 2} ${y}`
  }
  return d
}

const filled = (y: number, a: number) => `${wavePath(y, a)} L${VIEW_W} ${VIEW_H} L0 ${VIEW_H} Z`

const BACK = filled(72, 58)
const MIDDLE = filled(110, -48)
const FRONT = filled(148, 32)
// Тонкие «шёлковые» линии с разной амплитудой — перекрещиваются, как на световых волнах
const RIBBONS = Array.from({ length: 11 }, (_, i) => wavePath(48 + i * 9, (i % 2 ? -1 : 1) * (34 + i * 7)))

function WaveLayer({ duration, className, children }: { duration: string; className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="none"
      className={cn('waves-layer absolute inset-y-0 left-0 h-full', className)}
      style={{ animationDuration: duration }}
    >
      {children}
    </svg>
  )
}

type Variant = 'cover' | 'hero' | 'ambient'

/**
 * Живые волны: несколько слоёв SVG плавно текут слева направо с разной скоростью.
 * Только CSS-анимация (transform) — без JS-циклов, видео и библиотек.
 * Декор не перехватывает клики; при «уменьшении движения» волны неподвижны.
 *
 * - cover   — обложка карточки (профиль, группа): свой фон и затухание к поверхности карточки
 * - hero    — фон большого первого экрана: затухание к фону страницы
 * - ambient — без фона, мягкая полоса волн, которая растворяется кверху
 */
export function AnimatedWaves({ variant = 'cover', className }: { variant?: Variant; className?: string }) {
  const id = useId().replace(/:/g, '')
  const g = (name: string) => `${id}-${name}`

  return (
    <div aria-hidden className={cn('waves pointer-events-none overflow-hidden', `waves-${variant}`, className)}>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={g('back')} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--wave-blue)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--wave-violet)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--wave-blue)' }} />
          </linearGradient>
          <linearGradient id={g('mid')} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--wave-violet)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--wave-cyan)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--wave-violet)' }} />
          </linearGradient>
          <linearGradient id={g('front')} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--wave-deep)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--wave-deep)', stopOpacity: 0.2 }} />
          </linearGradient>
          <linearGradient id={g('line')} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--wave-cyan)' }} />
            <stop offset="25%" style={{ stopColor: 'var(--wave-blue)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--wave-violet)' }} />
            <stop offset="75%" style={{ stopColor: 'var(--wave-blue)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--wave-cyan)' }} />
          </linearGradient>
        </defs>
      </svg>

      {variant !== 'ambient' && <div className="waves-glow absolute inset-0" />}

      <WaveLayer duration="46s" className="opacity-[var(--wave-back-o)]">
        <path d={BACK} fill={`url(#${g('back')})`} />
      </WaveLayer>
      <WaveLayer duration="30s" className="waves-lines opacity-[var(--wave-line-o)]">
        <g fill="none" stroke={`url(#${g('line')})`} strokeWidth="1.2" vectorEffect="non-scaling-stroke">
          {RIBBONS.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </WaveLayer>
      <WaveLayer duration="24s" className="opacity-[var(--wave-mid-o)]">
        <path d={MIDDLE} fill={`url(#${g('mid')})`} />
      </WaveLayer>
      {variant !== 'ambient' && (
        <WaveLayer duration="17s" className="opacity-[var(--wave-front-o)]">
          <path d={FRONT} fill={`url(#${g('front')})`} />
        </WaveLayer>
      )}

      {variant === 'cover' && <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-surface/70 to-transparent" />}
      {variant === 'hero' && <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-bg to-transparent" />}
    </div>
  )
}

/** Обложка профиля и группы, когда своей картинки нет */
export function AnimatedProfileCover({ className }: { className?: string }) {
  return <AnimatedWaves variant="cover" className={cn('relative', className)} />
}
