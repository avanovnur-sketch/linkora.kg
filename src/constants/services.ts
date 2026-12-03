import type { Enums } from '@/types/database'
import type { Tone } from './jobs'

/** Совпадает с check-ограничением service_offers.category */
export const SERVICE_CATEGORIES = [
  'web_dev', 'mobile_dev', 'design', 'branding', 'bots', 'integrations', 'devops', 'qa', 'marketing', 'content', 'consulting', 'templates', 'other',
] as const

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  web_dev: 'Разработка сайтов',
  mobile_dev: 'Мобильные приложения',
  design: 'UI/UX-дизайн',
  branding: 'Логотипы и брендинг',
  bots: 'Чат-боты',
  integrations: 'Интеграции и API',
  devops: 'Серверы и DevOps',
  qa: 'Тестирование',
  marketing: 'SEO и реклама',
  content: 'Тексты и контент',
  consulting: 'Консультации',
  templates: 'Шаблоны и исходники',
  other: 'Другое',
}

export function serviceCategoryLabel(c: string) {
  return SERVICE_CATEGORY_LABELS[c as ServiceCategory] ?? c
}

export const SERVICE_KIND_LABELS: Record<Enums<'service_kind'>, string> = {
  service: 'Услуга',
  product: 'Цифровой товар',
}

export const PRICE_TYPE_LABELS: Record<Enums<'service_price_type'>, string> = {
  fixed: 'Фиксированная цена',
  from: 'Цена «от» — итог после обсуждения',
  hourly: 'Почасовая оплата',
}

export const ORDER_STATUS_LABELS: Record<Enums<'order_status'>, string> = {
  pending: 'Ждёт подтверждения',
  in_progress: 'В работе',
  delivered: 'Работа сдана',
  completed: 'Завершён',
  cancelled: 'Отменён',
}

export const ORDER_STATUS_TONES: Record<Enums<'order_status'>, Tone> = {
  pending: 'warning',
  in_progress: 'primary',
  delivered: 'primary',
  completed: 'success',
  cancelled: 'neutral',
}

export const OFFER_STATUS_LABELS: Record<Enums<'listing_status'>, string> = {
  draft: 'Черновик',
  published: 'В продаже',
  sold: 'Продано',
  archived: 'Снята с продажи',
}
