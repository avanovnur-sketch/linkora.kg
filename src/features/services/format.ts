import type { Enums } from '@/types/database'
import type { ServiceFilters } from '@/types/services'
import { pluralize } from '@/utils/format'
import { INTL_LOCALE } from '@/i18n/locale'

const nf = new Intl.NumberFormat(INTL_LOCALE)

export function formatAmount(amount: number, currency: string) {
  return `${nf.format(amount)} ${currency}`
}

/** «1 500 USD», «от 1 500 USD», «20 USD / час», «Бесплатно» */
export function formatServicePrice(p: { price: number; currency: string; price_type: Enums<'service_price_type'> }) {
  if (p.price === 0) return 'Бесплатно'
  const amount = formatAmount(p.price, p.currency)
  if (p.price_type === 'from') return `от ${amount}`
  if (p.price_type === 'hourly') return `${amount} / час`
  return amount
}

/** «Срок: 3 дня», «Сразу после согласования» */
export function formatDelivery(days: number) {
  if (days === 0) return 'Сразу после согласования'
  return `${days} ${pluralize(days, ['день', 'дня', 'дней'])}`
}

export function quantityLabel(priceType: Enums<'service_price_type'>, n: number) {
  return priceType === 'hourly' ? `${n} ${pluralize(n, ['час', 'часа', 'часов'])}` : `${n} шт.`
}

export function countActiveServiceFilters(f: ServiceFilters) {
  return (
    f.categories.length +
    (f.kind ? 1 : 0) +
    (f.priceMax != null ? 1 : 0) +
    (f.deliveryMax != null ? 1 : 0) +
    (f.ratingMin != null ? 1 : 0)
  )
}
