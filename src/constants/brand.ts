/** Единый источник названия и домена платформы */
export const BRAND = {
  name: 'Linkora',
  domain: 'linkora.kg',
  tagline: 'Работа, проекты, обучение и общение для IT и бизнеса',
  /** префикс ключей localStorage */
  storagePrefix: 'lk',
} as const

export const storageKey = (key: string) => `${BRAND.storagePrefix}-${key}`
