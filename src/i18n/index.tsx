import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { storageKey } from '@/constants/brand'
import { ru, type Dictionary } from './locales/ru'

/**
 * Минимальная i18n-архитектура без внешних зависимостей.
 * Чтобы добавить кыргызский или английский:
 *   1. создайте src/i18n/locales/ky.ts (или en.ts) с объектом типа Dictionary;
 *   2. добавьте его в DICTIONARIES ниже и в SUPPORTED_LOCALES.
 */
export const SUPPORTED_LOCALES = ['ru'] as const
export type Locale = 'ru' | 'ky' | 'en'

const DICTIONARIES: Partial<Record<Locale, Dictionary>> = { ru }

type I18nContextValue = {
  locale: Locale
  t: Dictionary
  setLocale: (l: Locale) => void
  format: (template: string, vars: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem(storageKey('locale')) as Locale | null
    return saved && DICTIONARIES[saved] ? saved : 'ru'
  })

  const setLocale = useCallback((l: Locale) => {
    if (!DICTIONARIES[l]) return
    localStorage.setItem(storageKey('locale'), l)
    document.documentElement.lang = l
    setLocaleState(l)
  }, [])

  const format = useCallback(
    (template: string, vars: Record<string, string | number>) =>
      template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)),
    [],
  )

  const value = useMemo(
    () => ({ locale, t: DICTIONARIES[locale] ?? ru, setLocale, format }),
    [locale, setLocale, format],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n должен использоваться внутри I18nProvider')
  return ctx
}
