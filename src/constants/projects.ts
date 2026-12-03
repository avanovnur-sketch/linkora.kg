import type { Enums } from '@/types/database'
import type { Tone } from './jobs'

/** Совпадает с check-ограничением project_listings.category */
export const PROJECT_LISTING_CATEGORIES = [
  'ecommerce', 'landing', 'corporate', 'saas', 'crm', 'web_app', 'mobile', 'template', 'ui_kit', 'bot', 'game', 'other',
] as const

export type ProjectListingCategory = (typeof PROJECT_LISTING_CATEGORIES)[number]

export const PROJECT_CATEGORY_LABELS: Record<ProjectListingCategory, string> = {
  ecommerce: 'Интернет-магазины',
  landing: 'Лендинги',
  corporate: 'Корпоративные сайты',
  saas: 'SaaS',
  crm: 'CRM и админки',
  web_app: 'Веб-приложения',
  mobile: 'Мобильные приложения',
  template: 'Шаблоны',
  ui_kit: 'UI-киты и дизайн',
  bot: 'Боты',
  game: 'Игры',
  other: 'Другое',
}

export function categoryLabel(c: string) {
  return PROJECT_CATEGORY_LABELS[c as ProjectListingCategory] ?? c
}

export const LISTING_LICENSES: Enums<'listing_license'>[] = ['personal', 'commercial', 'extended', 'exclusive', 'open_source']

export const LICENSE_LABELS: Record<Enums<'listing_license'>, string> = {
  personal: 'Личная',
  commercial: 'Коммерческая',
  extended: 'Расширенная',
  exclusive: 'Эксклюзивная',
  open_source: 'Open Source',
}

export const LICENSE_HINTS: Record<Enums<'listing_license'>, string> = {
  personal: 'Для одного личного некоммерческого проекта.',
  commercial: 'Для одного коммерческого проекта покупателя.',
  extended: 'Для нескольких проектов, в том числе для клиентов покупателя.',
  exclusive: 'Полная передача прав: после продажи проект больше не продаётся.',
  open_source: 'Бесплатно, по открытой лицензии.',
}

export const LISTING_STATUS_LABELS: Record<Enums<'listing_status'>, string> = {
  draft: 'Черновик',
  published: 'В продаже',
  sold: 'Продан',
  archived: 'Снят с продажи',
}

export const LISTING_STATUS_TONES: Record<Enums<'listing_status'>, Tone> = {
  draft: 'neutral',
  published: 'success',
  sold: 'primary',
  archived: 'warning',
}

/** Категория портфолио (свободный текст) → категория каталога */
export const PORTFOLIO_TO_LISTING_CATEGORY: Record<string, ProjectListingCategory> = {
  'Веб-сайт': 'corporate',
  'Веб-приложение': 'web_app',
  'Мобильное приложение': 'mobile',
  'Интернет-магазин': 'ecommerce',
  'Лендинг': 'landing',
  'Дизайн / UI-kit': 'ui_kit',
  'API / Backend': 'web_app',
  'Бот': 'bot',
  'Игра': 'game',
}
