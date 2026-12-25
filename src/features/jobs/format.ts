import { formatMoney } from '@/utils/format'
import type { JobCard, JobFilters } from '@/types/jobs'
import { INTL_LOCALE } from '@/i18n/locale'

/** Сколько фильтров выбрано (без поиска и сортировки) */
export function countActiveFilters(f: JobFilters) {
  return (
    f.specializations.length +
    f.employment.length +
    f.experience.length +
    f.formats.length +
    f.skills.length +
    (f.city ? 1 : 0) +
    (f.salaryFrom ? 1 : 0)
  )
}

export function formatSalary(job: Pick<JobCard, 'salary_min' | 'salary_max' | 'salary_currency'>) {
  return formatMoney(job.salary_min, job.salary_max, job.salary_currency) || 'Зарплата по договорённости'
}

export function formatLocation(job: Pick<JobCard, 'city' | 'country' | 'work_format'>) {
  const place = [job.city, job.country].filter(Boolean).join(', ')
  if (job.work_format === 'remote') return place ? `Удалённо · ${place}` : 'Удалённо'
  return place
}

const dayMs = 24 * 60 * 60 * 1000
const dateFmt = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'long' })
const dateTimeFmt = new Intl.DateTimeFormat(INTL_LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** «сегодня», «вчера», «3 дня назад» или дата */
export function formatPublished(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(new Date()) - start(d)) / dayMs)
  if (days <= 0) return 'сегодня'
  if (days === 1) return 'вчера'
  if (days < 7) return `${days} ${days < 5 ? 'дня' : 'дней'} назад`
  return dateFmt.format(d)
}

export function formatDateTime(iso: string | null) {
  return iso ? dateTimeFmt.format(new Date(iso)) : ''
}

/** Значение для <input type="datetime-local"> из ISO */
export function toDateTimeLocal(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
