import { unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, Json, ProfileVisibilityRow, UserPreferencesRow } from '@/types/database'

export const settingsService = {
  async getPreferences(userId: string): Promise<UserPreferencesRow | null> {
    return unwrap(await supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle())
  },

  async updatePreferences(userId: string, patch: Omit<Database['public']['Tables']['user_preferences']['Update'], 'user_id'>) {
    return unwrap(await supabase.from('user_preferences').update(patch).eq('user_id', userId).select('*').single())
  },

  async getVisibility(userId: string): Promise<ProfileVisibilityRow | null> {
    return unwrap(await supabase.from('profile_visibility').select('*').eq('user_id', userId).maybeSingle())
  },

  async updateVisibility(
    userId: string,
    patch: { profile_level?: Enums<'visibility_level'>; field_levels?: Record<string, Enums<'visibility_level'>> },
  ) {
    return unwrap(
      await supabase
        .from('profile_visibility')
        .update({ profile_level: patch.profile_level, field_levels: patch.field_levels as Json | undefined })
        .eq('user_id', userId)
        .select('*')
        .single(),
    )
  },
}
