import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'

type Star = { x: number; y: number; r: number; a: number; speed: number; phase: number; drift: number; tint: boolean }
type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number }
type Palette = { star: string; tint: string; alpha: number }

function hexToRgb(value: string, fallback: string) {
  const m = value.trim().match(/^#([0-9a-f]{6})$/i)
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
}

function readPalette(): Palette {
  const root = document.documentElement
  const cs = getComputedStyle(root)
  const dark = root.classList.contains('dark')
  return {
    star: dark ? '255,255,255' : hexToRgb(cs.getPropertyValue('--fg'), '22,22,26'),
    tint: hexToRgb(cs.getPropertyValue('--primary'), '111,129,255'),
    alpha: dark ? 0.95 : 0.5,
  }
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

/**
 * Анимированный звёздный фон: мерцающие звёзды, медленный дрейф и редкие падающие звёзды.
 * Лежит под контентом, не перехватывает клики. При «уменьшении движения» рисуется статично,
 * на скрытой вкладке анимация останавливается.
 */
export function StarField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let palette = readPalette()
    let w = 0
    let h = 0
    let stars: Star[] = []
    let meteors: Meteor[] = []
    let raf = 0
    let last = 0
    let clock = 0
    let nextMeteor = rand(1.5, 4)

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(260, Math.round((w * h) / 6500))
      stars = Array.from({ length: count }, () => {
        const big = Math.random() < 0.08
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: big ? rand(1.3, 2) : rand(0.4, 1.2),
          a: rand(0.35, 1),
          speed: rand(0.6, 2.2),
          phase: Math.random() * Math.PI * 2,
          drift: rand(2, 9),
          tint: Math.random() < 0.25,
        }
      })
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(clock * s.speed + s.phase)
        const alpha = s.a * twinkle * palette.alpha
        const rgb = s.tint ? palette.tint : palette.star
        if (s.r > 1.25) {
          ctx.fillStyle = `rgba(${rgb},${alpha * 0.18})`
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r * 3.2, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = `rgba(${rgb},${alpha})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const m of meteors) {
        const k = m.life / m.max
        const fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85
        const tx = m.x - m.vx * 0.16
        const ty = m.y - m.vy * 0.16
        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty)
        grad.addColorStop(0, `rgba(${palette.star},${palette.alpha * fade})`)
        grad.addColorStop(1, `rgba(${palette.tint},0)`)
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(m.x, m.y)
        ctx.lineTo(tx, ty)
        ctx.stroke()
      }
    }

    const step = (dt: number) => {
      clock += dt
      for (const s of stars) {
        s.y -= s.drift * dt
        if (s.y < -4) {
          s.y = h + 4
          s.x = Math.random() * w
        }
      }
      if (clock >= nextMeteor) {
        nextMeteor = clock + rand(3.5, 8)
        const angle = rand(Math.PI * 0.72, Math.PI * 0.8)
        const speed = rand(650, 900)
        meteors.push({ x: rand(w * 0.3, w * 1.05), y: rand(-20, h * 0.35), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0, max: rand(0.8, 1.2) })
      }
      for (const m of meteors) {
        m.life += dt
        m.x += m.vx * dt
        m.y += m.vy * dt
      }
      meteors = meteors.filter((m) => m.life < m.max)
    }

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
      last = now
      step(dt)
      draw()
      raf = requestAnimationFrame(frame)
    }

    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
    }
    const start = () => {
      stop()
      if (motion.matches) {
        meteors = []
        draw()
      } else if (!document.hidden) {
        raf = requestAnimationFrame(frame)
      }
    }

    const onResize = () => {
      resize()
      if (!raf) draw()
    }
    const onVisibility = () => (document.hidden ? stop() : start())
    const themeObserver = new MutationObserver(() => {
      palette = readPalette()
      if (!raf) draw()
    })

    resize()
    start()
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)
    motion.addEventListener('change', start)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      stop()
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      motion.removeEventListener('change', start)
      themeObserver.disconnect()
    }
  }, [])

  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-0 -z-10', className)}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--primary-soft),transparent_65%)] opacity-70" />
      <canvas ref={ref} className="absolute inset-0 size-full" />
    </div>
  )
}
