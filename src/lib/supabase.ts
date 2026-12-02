import { createClient } from '@supabase/supabase-js'
import { storageKey } from '@/constants/brand'
import type { Database } from '@/types/database'
import { env } from './env'

/**
 * Единственный экземпляр клиента Supabase.
 * Сессия хранится и обновляется средствами Supabase Auth (PKCE, автообновление токена).
 */
export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: storageKey('auth'),
  },
})
