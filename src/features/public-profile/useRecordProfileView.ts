import { useEffect } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { socialProofService } from '@/services/socialProof.service'

const recorded = new Set<string>()

/**
 * Отмечает просмотр чужого профиля один раз за сеанс вкладки.
 * База сама пропускает гостей, свой профиль, скрытые профили и повторы за день.
 */
export function useRecordProfileView(username: string, enabled: boolean) {
  const { user } = useAuth()
  const uid = user?.id
  useEffect(() => {
    if (!enabled || !uid) return
    const key = `${uid}:${username.toLowerCase()}`
    if (recorded.has(key)) return
    recorded.add(key)
    socialProofService.recordView(username).catch(() => {
      // Просмотр не обязателен для работы страницы
    })
  }, [enabled, uid, username])
}
