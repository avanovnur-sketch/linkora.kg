import { EMPLOYMENT_LABELS, EXPERIENCE_LABELS } from '@/constants/jobs'
import type { Dictionary } from '@/i18n/locales/ru'
import type { Enums, Json } from '@/types/database'
import { EMPTY_JOB_FILTERS, type JobFilters } from '@/types/jobs'
import { INTL_LOCALE } from '@/i18n/locale'

/** Фильтры подписки в том виде, как их хранит база (пустые поля не сохраняются) */
export type JobAlertFilters = {
  query?: string
  specializations?: string[]
  employment?: Enums<'employment_type'>[]
  experience?: Enums<'experience_level'>[]
  formats?: string[]
  city?: string
  salary_from?: number
  currency?: string
  skills?: string[]
}

/** Текущие фильтры каталога → фильтры подписки (сортировка не нужна) */
export function alertFromFilters(f: JobFilters): JobAlertFilters {
  const out: JobAlertFilters = {}
  if (f.query.trim()) out.query = f.query.trim()
  if (f.specializations.length) out.specializations = f.specializations
  if (f.employment.length) out.employment = f.employment
  if (f.experience.length) out.experience = f.experience
  if (f.formats.length) out.formats = f.formats
  if (f.city.trim()) out.city = f.city.trim()
  if (f.salaryFrom && f.salaryFrom > 0) {
    out.salary_from = f.salaryFrom
    out.currency = f.currency
  }
  if (f.skills.length) out.skills = f.skills
  return out
}

/** Фильтры подписки → фильтры каталога (чтобы открыть подписку как поиск) */
export function filtersFromAlert(raw: Json): JobFilters {
  const a = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as JobAlertFilters
  return {
    ...EMPTY_JOB_FILTERS,
    query: a.query ?? '',
    specializations: a.specializations ?? [],
    employment: a.employment ?? [],
    experience: a.experience ?? [],
    formats: a.formats ?? [],
    city: a.city ?? '',
    salaryFrom: a.salary_from ?? null,
    currency: a.currency ?? EMPTY_JOB_FILTERS.currency,
    skills: a.skills ?? [],
  }
}

type Labels = Pick<Dictionary['options'], 'specializations' | 'workFormat'>

const label = <K extends string>(map: Partial<Record<K, string>>, key: string) => map[key as K] ?? key

/** Короткое описание фильтров: «React · Удалённо · Middle · от 100 000 KGS» */
export function describeAlert(f: JobFilters, t: Labels): string[] {
  const parts: string[] = []
  if (f.query) parts.push(`«${f.query}»`)
  parts.push(...f.skills)
  parts.push(...f.specializations.map((s) => label(t.specializations, s)))
  parts.push(...f.formats.map((s) => label(t.workFormat, s)))
  parts.push(...f.experience.map((s) => EXPERIENCE_LABELS[s] ?? s))
  parts.push(...f.employment.map((s) => EMPLOYMENT_LABELS[s] ?? s))
  if (f.city) parts.push(f.city)
  if (f.salaryFrom) parts.push(`от ${f.salaryFrom.toLocaleString(INTL_LOCALE)} ${f.currency}`)
  return parts
}

/** Название подписки по умолчанию — из первых условий поиска */
export function alertTitleFromFilters(f: JobFilters, t: Labels): string {
  const parts = describeAlert(f, t)
  if (!parts.length) return 'Все новые вакансии'
  const title = parts.slice(0, 3).join(', ')
  return title.length > 80 ? `${title.slice(0, 77)}…` : title
}
