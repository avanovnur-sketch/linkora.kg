import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { AppNotification } from '@/types/notifications'

export const NOTIFICATIONS_PAGE = 20

/** Курсор подгрузки: время и id последнего уведомления на странице */
export type NotificationsCursor = { before: string; beforeId: string }

export const notificationsService = {
  async list(cursor?: NotificationsCursor, unreadOnly = false, limit = NOTIFICATIONS_PAGE): Promise<AppNotification[]> {
    const { data, error } = await supabase.rpc('list_notifications', {
      p_before: cursor?.before,
      p_before_id: cursor?.beforeId,
      p_limit: limit,
      p_unread_only: unreadOnly,
    })
    if (error) throw new AppError(getErrorMessage(error))
    return (data as unknown as AppNotification[]) ?? []
  },

  async unreadCount(): Promise<number> {
    const { data, error } = await supabase.rpc('unread_notifications_count')
    if (error) throw new AppError(getErrorMessage(error))
    return data ?? 0
  },

  /** Без ids — отметить прочитанными все */
  async markRead(ids?: string[]): Promise<number> {
    const { data, error } = await supabase.rpc('mark_notifications_read', ids ? { p_ids: ids } : {})
    if (error) throw new AppError(getErrorMessage(error))
    return data ?? 0
  },
}
