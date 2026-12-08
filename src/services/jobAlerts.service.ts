import { unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { JobAlertFilters } from '@/features/jobs/alerts'
import type { JobAlertRow } from '@/types/database'

/** Подписки на вакансии. Проверки (лимит 10, формат фильтров) делает база. */
export const jobAlertsService = {
  async list(userId: string): Promise<JobAlertRow[]> {
    const rows = unwrap(
      await supabase
        .from('job_alerts')
        .select('id, user_id, title, filters, is_active, last_notified_at, created_at, updated_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    )
    return (rows ?? []) as JobAlertRow[]
  },

  async create(userId: string, title: string, filters: JobAlertFilters) {
    unwrap(await supabase.from('job_alerts').insert({ user_id: userId, title, filters }).select('id').single())
  },

  async setActive(id: string, isActive: boolean) {
    unwrap(await supabase.from('job_alerts').update({ is_active: isActive }).eq('id', id).select('id').single())
  },

  async rename(id: string, title: string) {
    unwrap(await supabase.from('job_alerts').update({ title }).eq('id', id).select('id').single())
  },

  async remove(id: string) {
    unwrap(await supabase.from('job_alerts').delete().eq('id', id))
  },
}
