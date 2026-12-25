import { INTL_LOCALE } from '@/i18n/locale'

const monthYear = new Intl.DateTimeFormat(INTL_LOCALE, { month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })

function parse(d: string) {
  // YYYY-MM-DD интерпретируем как локальную дату, без сдвига часового пояса
  const [y, m, day] = d.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, day || 1)
}

export function formatMonthYear(d: string | null | undefined) {
  return d ? monthYear.format(parse(d)) : ''
}

export function formatDate(d: string | null | undefined) {
  return d ? fullDate.format(parse(d)) : ''
}

export function formatPeriod(start?: string | null, end?: string | null, current?: boolean) {
  const s = formatMonthYear(start)
  const e = current ? 'по настоящее время' : formatMonthYear(end)
  if (!s && !e) return ''
  if (!s) return e
  return `${s} — ${e || '…'}`
}

export function formatMoney(min?: number | null, max?: number | null, currency?: string | null) {
  const nf = new Intl.NumberFormat(INTL_LOCALE)
  const c = currency ?? ''
  if (min != null && max != null) return `${nf.format(min)} – ${nf.format(max)} ${c}`
  if (min != null) return `от ${nf.format(min)} ${c}`
  if (max != null) return `до ${nf.format(max)} ${c}`
  return ''
}

export function pluralize(n: number, forms: [string, string, string]) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1]
  return forms[2]
}
