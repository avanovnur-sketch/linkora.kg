import type { BillingOrderStatus } from '@/types/billing'
import { INTL_LOCALE } from '@/i18n/locale'

export const formatKgs = (n: number) => `${n.toLocaleString(INTL_LOCALE)} сом`

export const formatDay = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(INTL_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'

/** Закрепление ещё действует */
export const isFeaturedNow = (until: string | null | undefined, now = Date.now()) => !!until && new Date(until).getTime() > now

export const ORDER_STATUS_LABEL: Record<BillingOrderStatus, string> = {
  awaiting_payment: 'Ждёт оплаты',
  pending_review: 'Оплата на проверке',
  paid: 'Оплачено',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
}

export const ORDER_STATUS_TONE = {
  awaiting_payment: 'warning',
  pending_review: 'primary',
  paid: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
} as const satisfies Record<BillingOrderStatus, 'neutral' | 'primary' | 'success' | 'warning' | 'danger'>
