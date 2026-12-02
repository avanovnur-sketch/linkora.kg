import { useCallback, useState } from 'react'
import { storageKey } from '@/constants/brand'

/** Состояние, которое переживает перезагрузку страницы (localStorage). */
export function useLocalStorageState<T>(key: string, initial: T) {
  const fullKey = storageKey(key)
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(fullKey)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        try {
          localStorage.setItem(fullKey, JSON.stringify(resolved))
        } catch {
          /* приватный режим / переполнение — состояние останется только в памяти */
        }
        return resolved
      })
    },
    [fullKey],
  )

  return [value, update] as const
}
