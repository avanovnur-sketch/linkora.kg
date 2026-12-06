import { useCallback, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { queryKeys } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { notificationsService } from '@/services/notifications.service'

/** Число непрочитанных: Realtime + страховочный опрос раз в минуту */
export function useUnreadNotifications() {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: queryKeys.notificationsUnread(user?.id ?? ''),
    queryFn: () => notificationsService.unreadCount(),
    enabled: !!user,
    staleTime: 15_000,
    refetchInterval: 60_000,
  })
  return user ? (data ?? 0) : 0
}

/**
 * Живые уведомления: сервер присылает только свои строки (RLS),
 * по событию обновляем счётчик и списки.
 */
export function useNotificationsRealtime() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const uid = user?.id

  useEffect(() => {
    if (!uid) return
    const channel = supabase
      .channel(`notifications:${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.notificationsAll() })
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [uid, queryClient])
}

/** Отметить прочитанными (без ids — все) и обновить счётчик и списки */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()
  return useCallback(
    async (ids?: string[]) => {
      if (ids && ids.length === 0) return
      await notificationsService.markRead(ids)
      await queryClient.invalidateQueries({ queryKey: queryKeys.notificationsAll() })
    },
    [queryClient],
  )
}
