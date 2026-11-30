import type { Provider, UserIdentity } from '@supabase/supabase-js'
import { ROUTES } from '@/constants/routes'
import { env } from '@/lib/env'
import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'

const callbackUrl = (next?: string) => {
  const url = new URL(ROUTES.authCallback, env.siteUrl)
  if (next) url.searchParams.set('next', next)
  return url.toString()
}

export type SignUpResult = { needsConfirmation: boolean; alreadyRegistered: boolean }

export const authService = {
  async signUp(input: { email: string; password: string; firstName: string; lastName: string }): Promise<SignUpResult> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: callbackUrl(ROUTES.onboarding),
        data: {
          first_name: input.firstName,
          last_name: input.lastName,
          full_name: `${input.firstName} ${input.lastName}`,
        },
      },
    })
    if (error) {
      if (/already registered/i.test(error.message)) return { needsConfirmation: false, alreadyRegistered: true }
      throw new AppError(getErrorMessage(error))
    }
    // При включённом подтверждении email Supabase не раскрывает существование аккаунта,
    // но возвращает пользователя без identities — значит, email уже занят.
    const alreadyRegistered = !!data.user && (data.user.identities?.length ?? 0) === 0
    return { needsConfirmation: !data.session && !alreadyRegistered, alreadyRegistered }
  },

  async signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async signInWithOAuth(provider: Extract<Provider, 'google' | 'github'>, next?: string) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callbackUrl(next),
        scopes: provider === 'github' ? 'read:user user:email' : undefined,
      },
    })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async resendConfirmation(email: string) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: callbackUrl(ROUTES.onboarding) },
    })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async sendPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl(ROUTES.resetPassword),
    })
    // Не раскрываем, существует ли аккаунт: ошибки лимитов показываем, остальные — нет
    if (error && /rate limit|security purposes/i.test(error.message)) throw new AppError(getErrorMessage(error))
  },

  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async updateEmail(email: string) {
    const { error } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: callbackUrl(ROUTES.dashboardAccount) },
    )
    if (error) throw new AppError(getErrorMessage(error))
  },

  async signOut(scope: 'local' | 'global' = 'local') {
    const { error } = await supabase.auth.signOut({ scope })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async getIdentities(): Promise<UserIdentity[]> {
    const { data, error } = await supabase.auth.getUserIdentities()
    if (error) throw new AppError(getErrorMessage(error))
    return data?.identities ?? []
  },

  /** Привязать внешний аккаунт к текущему пользователю (требует включённого Manual Linking) */
  async linkIdentity(provider: Provider, opts: { scopes?: string; next?: string } = {}) {
    const { error } = await supabase.auth.linkIdentity({
      provider,
      options: { redirectTo: callbackUrl(opts.next ?? ROUTES.dashboardConnections), scopes: opts.scopes },
    })
    if (error) throw new AppError(getErrorMessage(error))
  },

  async unlinkIdentity(identity: UserIdentity) {
    const { error } = await supabase.auth.unlinkIdentity(identity)
    if (error) throw new AppError(getErrorMessage(error))
  },
}
