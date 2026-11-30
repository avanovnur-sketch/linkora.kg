import { useEffect, useState } from 'react'
import { profileService } from '@/services/profile.service'

export type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'

/** Проверка уникальности username с задержкой (debounce) */
export function useUsernameAvailability(username: string, current: string | null | undefined) {
  const [status, setStatus] = useState<UsernameStatus>('idle')

  useEffect(() => {
    const value = username.trim().toLowerCase()
    if (!value || value === current) {
      setStatus('idle')
      return
    }
    if (!/^[a-z0-9_]{3,30}$/.test(value)) {
      setStatus('invalid')
      return
    }
    setStatus('checking')
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const ok = await profileService.isUsernameAvailable(value)
        if (!cancelled) setStatus(ok ? 'available' : 'taken')
      } catch {
        if (!cancelled) setStatus('error')
      }
    }, 450)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [username, current])

  return status
}
