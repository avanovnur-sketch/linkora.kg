import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, ProfileRow } from '@/types/database'
import type { ProfileStats, PublicProfile } from '@/types/public-profile'
import { storageService } from './storage.service'

type ProfileUpdate = Database['public']['Tables']['profiles']['Update']

export const profileService = {
  async getMyProfile(userId: string): Promise<ProfileRow | null> {
    return unwrap(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle())
  },

  async getMyRoles(userId: string): Promise<Enums<'app_role'>[]> {
    const rows = unwrap(await supabase.from('user_roles').select('role').eq('user_id', userId))
    return (rows ?? []).map((r) => r.role)
  },

  async updateProfile(userId: string, patch: Omit<ProfileUpdate, 'id' | 'account_type' | 'onboarding_completed'>) {
    return unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select('*').single())
  },

  async chooseAccountType(type: Enums<'account_type'>) {
    const { error } = await supabase.rpc('choose_account_type', { p_type: type })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async completeOnboarding(): Promise<{ ok: boolean; missing: string[] }> {
    const { data, error } = await supabase.rpc('complete_onboarding')
    if (error) throw new AppError(getErrorMessage(error))
    const res = data as { ok?: boolean; missing?: string[] } | null
    return { ok: !!res?.ok, missing: res?.missing ?? [] }
  },

  async getMissingFields(): Promise<string[]> {
    const { data, error } = await supabase.rpc('get_onboarding_missing_fields')
    if (error) throw new AppError(getErrorMessage(error))
    return data ?? []
  },

  async isUsernameAvailable(username: string): Promise<boolean> {
    const { data, error } = await supabase.rpc('is_username_available', { p_username: username })
    if (error) throw new AppError(getErrorMessage(error))
    return !!data
  },

  async getPublicProfile(username: string): Promise<PublicProfile | null> {
    const { data, error } = await supabase.rpc('get_public_profile', { p_username: username })
    if (error) throw new AppError(getErrorMessage(error))
    return (data as unknown as PublicProfile) ?? null
  },

  async getProfileStats(username: string): Promise<ProfileStats | null> {
    const { data, error } = await supabase.rpc('get_profile_stats', { p_username: username })
    if (error) throw new AppError(getErrorMessage(error))
    return (data as unknown as ProfileStats) ?? null
  },

  coverUrl(path: string) {
    return storageService.publicUrl('avatars', path)
  },

  /**
   * Загружает новую обложку (или убирает её при file = null).
   * Старый файл удаляется после успешного сохранения; новый — если сохранить не удалось.
   */
  async setCover(userId: string, file: File | null): Promise<string | null> {
    const path = file ? await storageService.uploadPath('avatars', userId, file) : null
    const { data, error } = await supabase.rpc('set_profile_cover', { p_path: path })
    if (error) {
      if (path) await storageService.removePaths('avatars', userId, [path]).catch(() => undefined)
      throw new AppError(getErrorMessage(error))
    }
    const res = data as { cover_path: string | null; old_path: string | null }
    if (res.old_path) await storageService.removePaths('avatars', userId, [res.old_path]).catch(() => undefined)
    return res.cover_path
  },

  async deleteMyAccount() {
    const { error } = await supabase.rpc('delete_my_account')
    if (error) throw new AppError(getErrorMessage(error))
  },
}
