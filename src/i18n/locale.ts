import { storageKey } from '@/constants/brand'

/** Языки интерфейса. Русский — исходный язык текста в коде. */
export type Locale = 'ru' | 'ky' | 'en'

export const LOCALES: { value: Locale; label: string; short: string }[] = [
  { value: 'ky', label: 'Кыргызча', short: 'KG' },
  { value: 'ru', label: 'Русский', short: 'RU' },
  { value: 'en', label: 'English', short: 'EN' },
]

const KEY = storageKey('locale')

function readStored(): Locale {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'ru' || v === 'ky' || v === 'en') return v
  } catch {
    /* хранилище недоступно — язык по умолчанию */
  }
  return 'ru'
}

/** Язык выбирается один раз при загрузке страницы; смена языка перезагружает страницу. */
export const CURRENT_LOCALE: Locale = readStored()

/** Локаль для дат и чисел (Intl). */
export const INTL_LOCALE = { ru: 'ru-RU', ky: 'ky-KG', en: 'en-GB' }[CURRENT_LOCALE]

export function changeLocale(l: Locale) {
  if (l === CURRENT_LOCALE) return
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* без хранилища язык не запомнится */
  }
  window.location.reload()
}
