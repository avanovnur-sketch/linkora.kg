/**
 * Мониторинг ошибок через Sentry.
 * Включается, только если задана переменная VITE_SENTRY_DSN (DSN Sentry публичный, его можно держать в сборке).
 * Без неё ничего не грузится и никуда не отправляется.
 *
 * Личные данные не отправляем: ни email, ни IP, ни содержимое форм.
 */
import { setLogTransport } from './logger'

const DSN: string | undefined = import.meta.env.VITE_SENTRY_DSN

export async function startMonitoring() {
  if (!DSN || import.meta.env.DEV) return
  try {
    const Sentry = await import('@sentry/react')
    Sentry.init({
      dsn: DSN,
      release: import.meta.env.VITE_APP_VERSION,
      environment: import.meta.env.MODE,
      sendDefaultPii: false,
      // Только ошибки, без записи сессий и без трассировки — бесплатного тарифа хватит надолго
      tracesSampleRate: 0,
      beforeSend(event) {
        delete event.user
        if (event.request) {
          delete event.request.cookies
          delete event.request.headers
          delete event.request.data
        }
        return event
      },
    })
    setLogTransport((level, message, context) => {
      if (level !== 'error') return
      Sentry.captureMessage(message, { level: 'error', extra: sanitize(context) })
    })
  } catch {
    /* мониторинг не должен ломать сайт */
  }
}

const SECRET_KEY = /pass|token|secret|key|email|phone|authorization/i

/** Убираем из контекста поля, похожие на секреты и личные данные */
function sanitize(context?: Record<string, unknown>) {
  if (!context) return undefined
  return Object.fromEntries(Object.entries(context).map(([k, v]) => [k, SECRET_KEY.test(k) ? '[скрыто]' : v]))
}
