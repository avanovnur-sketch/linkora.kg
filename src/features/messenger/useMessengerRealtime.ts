import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { queryKeys } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'

type Row = { chat_id?: string }

/**
 * Живые обновления мессенджера через Supabase Realtime.
 * Сервер присылает только строки, которые пользователю разрешает RLS
 * (сообщения и участники его чатов). По событию обновляем нужные запросы.
 */
export function useMessengerRealtime() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const uid = user?.id

  useEffect(() => {
    if (!uid) return
    const refreshLists = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chats(uid) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.unreadTotal(uid) })
    }

    const channel = supabase
      .channel(`messenger:${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        const row = (payload.new ?? payload.old) as Row
        refreshLists()
        if (!row.chat_id) return
        void queryClient.invalidateQueries({ queryKey: queryKeys.chatMessages(row.chat_id) })
        // правка, закрепление, удаление — могли измениться закреплённые
        if (payload.eventType === 'UPDATE') void queryClient.invalidateQueries({ queryKey: queryKeys.chat(row.chat_id) })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_members' }, (payload) => {
        const row = (payload.new ?? payload.old) as Row
        refreshLists()
        // отметки о прочтении, роли и состав участников
        if (row.chat_id) void queryClient.invalidateQueries({ queryKey: queryKeys.chat(row.chat_id) })
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [uid, queryClient])
}
