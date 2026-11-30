import type { UserIdentity } from '@supabase/supabase-js'
import type { Brand } from '@/components/ui/BrandIcon'
import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Json, SocialAccountRow } from '@/types/database'

export type GithubRepo = {
  name: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  updated_at: string
  fork: boolean
}

export const socialService = {
  async list(userId: string): Promise<SocialAccountRow[]> {
    return unwrap(await supabase.from('social_accounts').select('*').eq('user_id', userId).order('provider')) ?? []
  },

  /** Ручное указание профиля (ссылка или Telegram username) — статус «не подтверждено» */
  async saveManual(userId: string, provider: Brand, value: { profileUrl?: string | null; username?: string | null }) {
    const res = await supabase
      .from('social_accounts')
      .upsert(
        {
          user_id: userId,
          provider,
          connection_type: 'manual',
          profile_url: value.profileUrl ?? null,
          username: value.username ?? null,
          external_id: null,
          avatar_url: null,
          display_name: null,
          data: {},
          scopes: [],
          last_synced_at: null,
        },
        { onConflict: 'user_id,provider' },
      )
      .select('*')
      .single()
    return unwrap(res)
  },

  /**
   * Сохраняет подключение по OAuth-идентичности.
   * Сервер (триггер verify_social_account) сам проверит, что идентичность
   * действительно привязана в auth.identities, и выставит is_verified.
   */
  async saveFromIdentity(userId: string, provider: Brand, identity: UserIdentity, extra: { data?: Json; scopes?: string[] } = {}) {
    const d = (identity.identity_data ?? {}) as Record<string, unknown>
    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
    const username = str(d.user_name) ?? str(d.preferred_username) ?? str(d.nickname)
    const profileUrl =
      provider === 'github' && username
        ? `https://github.com/${username}`
        : provider === 'gitlab' && username
          ? `https://gitlab.com/${username}`
          : null
    const avatar = str(d.avatar_url) ?? str(d.picture)
    const res = await supabase
      .from('social_accounts')
      .upsert(
        {
          user_id: userId,
          provider,
          connection_type: 'oauth',
          username,
          display_name: str(d.full_name) ?? str(d.name),
          profile_url: profileUrl,
          avatar_url: avatar && /^https?:\/\//.test(avatar) ? avatar : null,
          scopes: extra.scopes ?? [],
          data: extra.data ?? {},
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,provider' },
      )
      .select('*')
      .single()
    return unwrap(res)
  },

  async setShowOnProfile(id: string, show: boolean) {
    unwrap(await supabase.from('social_accounts').update({ show_on_profile: show }).eq('id', id).select('id').single())
  },

  async remove(userId: string, provider: Brand) {
    unwrap(await supabase.from('social_accounts').delete().eq('user_id', userId).eq('provider', provider))
  },

  /**
   * Публичные репозитории GitHub. Используем provider_token, если он есть
   * (он доступен сразу после OAuth), иначе — публичный API без токена.
   */
  async fetchGithubRepos(login: string, providerToken?: string | null): Promise<GithubRepo[]> {
    if (!/^[A-Za-z0-9-]{1,39}$/.test(login)) throw new AppError('Некорректный GitHub username')
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
    if (providerToken) headers.Authorization = `Bearer ${providerToken}`
    let res: Response
    try {
      res = await fetch(`https://api.github.com/users/${login}/repos?type=owner&sort=updated&per_page=30`, { headers })
    } catch (e) {
      throw new AppError(getErrorMessage(e, 'Не удалось связаться с GitHub'))
    }
    if (res.status === 403) throw new AppError('GitHub временно ограничил запросы. Попробуйте позже.')
    if (!res.ok) throw new AppError('Не удалось получить репозитории GitHub')
    const json = (await res.json()) as GithubRepo[]
    return json.map((r) => ({
      name: r.name,
      html_url: r.html_url,
      description: r.description ? r.description.slice(0, 300) : null,
      language: r.language,
      stargazers_count: r.stargazers_count,
      forks_count: r.forks_count,
      updated_at: r.updated_at,
      fork: r.fork,
    }))
  },
}
