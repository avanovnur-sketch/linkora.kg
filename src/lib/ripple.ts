import type { PointerEvent } from 'react'

/**
 * Круговая «волна» от точки нажатия. Элементу нужен пустой дочерний
 * `<span data-ripple-host>` с `absolute inset-0 overflow-hidden` — волна рисуется в нём.
 */
export function spawnRipple(e: PointerEvent<HTMLElement>) {
  if (e.button !== 0) return
  const el = e.currentTarget
  if (el instanceof HTMLButtonElement && el.disabled) return
  const host = el.querySelector<HTMLElement>(':scope > [data-ripple-host]')
  if (!host) return
  const rect = host.getBoundingClientRect()
  const size = Math.max(rect.width, rect.height) * 2.2
  const dot = document.createElement('span')
  dot.className = 'ripple-dot'
  dot.style.width = `${size}px`
  dot.style.height = `${size}px`
  dot.style.left = `${e.clientX - rect.left - size / 2}px`
  dot.style.top = `${e.clientY - rect.top - size / 2}px`
  dot.addEventListener('animationend', () => dot.remove(), { once: true })
  host.appendChild(dot)
}
