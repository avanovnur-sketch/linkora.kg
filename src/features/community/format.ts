import type { PostCore } from '@/types/community'
import { INTL_LOCALE } from '@/i18n/locale'

const dateTimeFmt = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const dateTimeYearFmt = new Intl.DateTimeFormat(INTL_LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const timeFmt = new Intl.DateTimeFormat(INTL_LOCALE, { hour: '2-digit', minute: '2-digit' })
const dayMonthFmt = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'short' })
const monthShortFmt = new Intl.DateTimeFormat(INTL_LOCALE, { month: 'short' })

/** «5 мин назад», «2 ч назад», «вчера в 14:05», «12 марта» */
export function formatAgo(iso: string, now = Date.now()) {
  const d = new Date(iso)
  const diff = (now - d.getTime()) / 1000
  if (diff < 60) return 'только что'
  if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`
  if (diff < 6 * 3600) return `${Math.floor(diff / 3600)} ч назад`
  const today = new Date(now)
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(today) - start(d)) / 86_400_000)
  if (days === 0) return `сегодня в ${timeFmt.format(d)}`
  if (days === 1) return `вчера в ${timeFmt.format(d)}`
  return d.getFullYear() === today.getFullYear() ? dayMonthFmt.format(d) : dateTimeYearFmt.format(d).split(' в ')[0]
}

export function formatEventDate(startIso: string, endIso: string | null) {
  const s = new Date(startIso)
  const sameYear = s.getFullYear() === new Date().getFullYear()
  const start = (sameYear ? dateTimeFmt : dateTimeYearFmt).format(s)
  if (!endIso) return start
  const e = new Date(endIso)
  const sameDay = s.toDateString() === e.toDateString()
  return sameDay ? `${start} – ${timeFmt.format(e)}` : `${start} – ${(sameYear ? dateTimeFmt : dateTimeYearFmt).format(e)}`
}

/** День и месяц для «листка календаря» на карточке события */
export function eventDayParts(iso: string) {
  const d = new Date(iso)
  return { day: d.getDate(), month: monthShortFmt.format(d).replace('.', '') }
}

export function formatCount(n: number) {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace('.0', '')} тыс.`
  return `${(n / 1_000_000).toFixed(1).replace('.0', '')} млн`
}

export function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

/**
 * Встраиваемое видео по ссылке: YouTube и Vimeo.
 * Возвращает адрес для iframe или null, если ссылка не видео.
 */
export function videoEmbedUrl(url: string | null): string | null {
  if (!url) return null
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const host = u.hostname.replace(/^www\.|^m\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0] || null
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v')
    else {
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/)
      id = m?.[1] ?? null
    }
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`
  if (host === 'vimeo.com') {
    const m = u.pathname.match(/^\/(\d{5,12})/)
    if (m) return `https://player.vimeo.com/video/${m[1]}`
  }
  return null
}

export function displayHost(url: string) {
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname : '')
  } catch {
    return url
  }
}

/** Короткий текст публикации — для подписи жалобы и ссылки в репосте */
export function postPreview(p: Pick<PostCore, 'title' | 'body' | 'kind'>) {
  const text = (p.title || p.body || '').replace(/\s+/g, ' ').trim()
  return text.length > 120 ? `${text.slice(0, 120)}…` : text || 'Публикация'
}
