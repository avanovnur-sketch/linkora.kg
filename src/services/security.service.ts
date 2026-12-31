import { supabase } from '@/lib/supabase'

export type SecurityEvent = {
  id: number
  kind: 'sign_in' | 'mfa_enabled' | 'mfa_disabled'
  ip: string | null
  user_agent: string | null
  created_at: string
}

// Таблица security_events появляется миграцией 20261231000001; типы базы будут
// перегенерированы после её применения, до тех пор — узкий нетипизированный запрос.
type Untyped = {
  from: (t: string) => {
    select: (c: string) => {
      order: (c: string, o: { ascending: boolean }) => {
        limit: (n: number) => Promise<{ data: unknown; error: { code?: string; message: string } | null }>
      }
    }
  }
}

export const securityService = {
  /** Последние события безопасности текущего пользователя. null — журнал ещё не включён в базе. */
  async recentEvents(limit = 20): Promise<SecurityEvent[] | null> {
    const { data, error } = await (supabase as unknown as Untyped)
      .from('security_events')
      .select('id, kind, ip, user_agent, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return null
      throw new Error(error.message)
    }
    return (data ?? []) as SecurityEvent[]
  },

  async totpFactors() {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) throw error
    return data.all.filter((f) => f.factor_type === 'totp')
  },

  /** Начать подключение приложения-аутентификатора. Незавершённые попытки удаляются. */
  async enrollTotp() {
    const all = await this.totpFactors()
    for (const f of all.filter((x) => x.status !== 'verified')) {
      await supabase.auth.mfa.unenroll({ factorId: f.id })
    }
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Linkora ${Date.now()}` })
    if (error) throw error
    return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
  },

  async verifyTotp(factorId: string, code: string) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (error) throw new Error(/invalid|code/i.test(error.message) ? 'Неверный или устаревший код' : error.message)
  },

  async disableTotp(factorId: string) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId })
    if (error) throw error
    // Уровень сессии после отключения обновляется только с новым токеном
    await supabase.auth.refreshSession()
  },
}
