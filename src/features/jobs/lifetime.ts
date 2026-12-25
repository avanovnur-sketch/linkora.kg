import type { JobRow } from '@/types/database'
import { INTL_LOCALE } from '@/i18n/locale'

const DAY = 24 * 60 * 60 * 1000
const dateFmt = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/**
 * Срок жизни опубликованной вакансии — те же правила, что в базе (extend_job / bump_job):
 * продлить можно, когда осталось 25 дней или меньше; поднимать — раз в сутки.
 */
export function jobLifetime(job: Pick<JobRow, 'status' | 'published_at' | 'expires_at' | 'bumped_at'>, now = Date.now()) {
  if (job.status !== 'published' || !job.expires_at) return null
  const expires = new Date(job.expires_at).getTime()
  const msLeft = expires - now
  const daysLeft = Math.max(0, Math.ceil(msLeft / DAY))
  const last = Math.max(job.published_at ? new Date(job.published_at).getTime() : 0, job.bumped_at ? new Date(job.bumped_at).getTime() : 0)
  const nextBump = last + DAY
  return {
    expiresLabel: dateFmt.format(expires),
    daysLeft,
    expired: msLeft <= 0,
    soon: msLeft > 0 && msLeft <= 3 * DAY,
    canExtend: msLeft <= 25 * DAY,
    canBump: msLeft > 0 && now >= nextBump,
    nextBumpLabel: timeFmt.format(nextBump),
  }
}
