import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { ru, type Dictionary } from './locales/ru'
import { CURRENT_LOCALE, changeLocale, type Locale } from './locale'
import { translateString } from './domTranslate'

/**
 * Языки интерфейса: русский (исходный), кыргызский и английский.
 * Словарь ru — эталон; для ky и en его строки переводятся тем же словарём,
 * что и остальной интерфейс (src/i18n/dom/*.json), см. domTranslate.ts.
 */
export type { Locale } from './locale'
export { LOCALES } from './locale'

type I18nContextValue = {
  locale: Locale
  t: Dictionary
  setLocale: (l: Locale) => void
  format: (template: string, vars: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function translateDeep<T>(value: T): T {
  if (typeof value === 'string') return (translateString(value)?.trim() ?? value) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translateDeep(v)])) as T
  }
  return value
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = CURRENT_LOCALE
  const t = useMemo(() => (locale === 'ru' ? ru : translateDeep(ru)), [locale])

  const setLocale = useCallback((l: Locale) => changeLocale(l), [])

  const format = useCallback(
    (template: string, vars: Record<string, string | number>) =>
      template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)),
    [],
  )

  const value = useMemo(() => ({ locale, t, setLocale, format }), [locale, t, setLocale, format])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n должен использоваться внутри I18nProvider')
  return ctx
}
