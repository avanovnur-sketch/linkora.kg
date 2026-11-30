import { useCallback, useRef, useState } from 'react'

/**
 * Защита от повторной отправки: пока действие выполняется, повторные вызовы игнорируются
 * (даже если кнопка ещё не успела стать disabled после двойного клика).
 */
export function useSubmitLock() {
  const lock = useRef(false)
  const [pending, setPending] = useState(false)

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (lock.current) return undefined
    lock.current = true
    setPending(true)
    try {
      return await fn()
    } finally {
      lock.current = false
      setPending(false)
    }
  }, [])

  return { run, pending }
}
