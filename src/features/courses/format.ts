import type { CourseFilters } from '@/types/courses'
import { formatAmount } from '@/features/services/format'
import { pluralize } from '@/utils/format'

export function formatCoursePrice(c: { price: number; currency: string }) {
  return c.price === 0 ? 'Бесплатно' : formatAmount(c.price, c.currency)
}

export function formatHours(h: number | null | undefined) {
  if (h == null || h === 0) return null
  return `${h} ${pluralize(h, ['час', 'часа', 'часов'])}`
}

export function formatLessons(n: number) {
  return `${n} ${pluralize(n, ['урок', 'урока', 'уроков'])}`
}

export function formatMinutes(m: number | null | undefined) {
  if (!m) return null
  return `${m} мин`
}

export function countActiveCourseFilters(f: CourseFilters) {
  return f.directions.length + f.levels.length + f.formats.length + (f.freeOnly ? 1 : 0)
}

const YT_ID = /^[\w-]{6,20}$/

/**
 * Ссылка для встраивания видео. Поддерживаются YouTube и Vimeo;
 * для остальных ссылок возвращается null — плеер покажет обычную ссылку.
 */
export function videoEmbedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^www\.|^m\./, '')

  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else {
      const m = url.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/)
      id = m?.[2] ?? null
    }
  }
  if (id && YT_ID.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = url.pathname.match(/(\d{5,12})/)
    if (m) return `https://player.vimeo.com/video/${m[1]}`
  }
  return null
}

/** Разбивает текст урока на абзацы и блоки кода (```...```) */
export function splitLessonContent(text: string): { type: 'text' | 'code'; value: string }[] {
  const parts: { type: 'text' | 'code'; value: string }[] = []
  const re = /```[^\n]*\n?([\s\S]*?)```/g
  let last = 0
  for (const m of text.matchAll(re)) {
    const before = text.slice(last, m.index).trim()
    if (before) parts.push({ type: 'text', value: before })
    parts.push({ type: 'code', value: m[1].replace(/\n$/, '') })
    last = (m.index ?? 0) + m[0].length
  }
  const rest = text.slice(last).trim()
  if (rest) parts.push({ type: 'text', value: rest })
  return parts
}
