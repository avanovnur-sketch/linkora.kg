import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, ProfileRow } from '@/types/database'
import type { PublicProfile } from '@/types/public-profile'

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

  async deleteMyAccount() {
    const { error } = await supabase.rpc('delete_my_account')
    if (error) throw new AppError(getErrorMessage(error))
  },
}
