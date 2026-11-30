import { unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { CompanyProfileRow, Database } from '@/types/database'

type CompanyUpdate = Omit<Database['public']['Tables']['company_profiles']['Update'], 'user_id' | 'is_verified' | 'verified_at'>

export const companyService = {
  async getProfile(userId: string): Promise<CompanyProfileRow | null> {
    return unwrap(await supabase.from('company_profiles').select('*').eq('user_id', userId).maybeSingle())
  },

  async updateProfile(userId: string, patch: CompanyUpdate) {
    return unwrap(await supabase.from('company_profiles').update(patch).eq('user_id', userId).select('*').single())
  },
}
