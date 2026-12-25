import type { ProjectCard, ProjectFilters } from '@/types/projects'
import { INTL_LOCALE } from '@/i18n/locale'

const nf = new Intl.NumberFormat(INTL_LOCALE)

/** «1 500 USD», «Бесплатно», «Цена договорная», «от 1 500 USD · торг» */
export function formatPrice(p: Pick<ProjectCard, 'price' | 'currency' | 'price_negotiable' | 'license'>) {
  if (p.license === 'open_source' || p.price === 0) return 'Бесплатно'
  if (p.price == null) return 'Цена договорная'
  return `${nf.format(p.price)} ${p.currency}${p.price_negotiable ? ' · торг' : ''}`
}

export function formatOffer(price: number, currency: string) {
  return `${nf.format(price)} ${currency}`
}

export function countActiveProjectFilters(f: ProjectFilters) {
  return f.categories.length + f.technologies.length + f.licenses.length + (f.priceMax != null ? 1 : 0)
}
