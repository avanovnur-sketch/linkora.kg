import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { checkForUpdate, isUpdateAvailable, reloadForUpdate } from '@/lib/appVersion'

const POLL = 5 * 60_000

/**
 * Следит за выходом новой версии сайта.
 * Проверяет при открытии, раз в 5 минут и при возврате на вкладку.
 * Если версия устарела — перезагружает страницу при следующем переходе на другой адрес,
 * а не посреди работы (переключение вкладок внутри страницы не считается).
 */
export function useAppUpdate() {
  const { pathname } = useLocation()
  const first = useRef(true)

  useEffect(() => {
    void checkForUpdate()
    const timer = window.setInterval(() => void checkForUpdate(), POLL)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForUpdate()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (isUpdateAvailable()) {
      reloadForUpdate()
      return
    }
    // Проверка при переходе тоже не чаще раза в минуту
    void checkForUpdate().then((stale) => {
      if (stale) reloadForUpdate()
    })
  }, [pathname])
}
