/**
 * Централизованное логирование.
 * Сейчас пишет в консоль (в production — только warn/error без лишних деталей).
 * Чтобы подключить внешний сервис (Sentry, Logtail и т.п.), достаточно реализовать
 * функцию-транспорт и передать её в setLogTransport — остальной код менять не нужно.
 */
type Level = 'debug' | 'info' | 'warn' | 'error'
type Context = Record<string, unknown>
type Transport = (level: Level, message: string, context?: Context) => void

const isDev = import.meta.env.DEV

let transport: Transport | null = null

export function setLogTransport(t: Transport | null) {
  transport = t
}

function write(level: Level, message: string, context?: Context) {
  if (!isDev && (level === 'debug' || level === 'info')) return
  const fn = level === 'debug' ? console.debug : level === 'info' ? console.info : level === 'warn' ? console.warn : console.error
  if (context) fn(`[linkora] ${message}`, context)
  else fn(`[linkora] ${message}`)
  try {
    transport?.(level, message, context)
  } catch {
    /* сбой транспорта не должен ломать приложение */
  }
}

export const logger = {
  debug: (m: string, c?: Context) => write('debug', m, c),
  info: (m: string, c?: Context) => write('info', m, c),
  warn: (m: string, c?: Context) => write('warn', m, c),
  error: (m: string, c?: Context) => write('error', m, c),
}
