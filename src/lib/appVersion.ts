/**
 * Проверка новой версии сайта.
 * Одностраничное приложение не обновляется само: вкладка, открытая до деплоя,
 * работает на старом коде. Сравниваем номер своей сборки с /version.json на сервере.
 */
const CURRENT: string | undefined = import.meta.env.VITE_APP_VERSION
const MIN_INTERVAL = 60_000

let stale = false
let lastCheck = 0

/** Вышла ли новая версия. Не чаще раза в минуту; в режиме разработки не проверяем. */
export async function checkForUpdate(): Promise<boolean> {
  if (!import.meta.env.PROD || !CURRENT || stale) return stale
  const now = Date.now()
  if (now - lastCheck < MIN_INTERVAL) return stale
  lastCheck = now
  try {
    const res = await fetch(`/version.json?t=${now}`, { cache: 'no-store' })
    if (res.ok) {
      const { version } = (await res.json()) as { version?: string }
      if (version && version !== CURRENT) stale = true
    }
  } catch {
    // Нет сети — проверим в следующий раз
  }
  return stale
}

export const isUpdateAvailable = () => stale

const RELOAD_KEY = 'linkora:reloaded-at'

/**
 * Перезагрузить страницу ради новой версии, но не чаще раза в 10 секунд —
 * чтобы не уйти в бесконечную перезагрузку, если что-то пошло не так.
 */
export function reloadForUpdate(): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
  if (Date.now() - last < 10_000) return false
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
  return true
}
