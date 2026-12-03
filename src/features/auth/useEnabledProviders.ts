import { useQuery } from '@tanstack/react-query'
import { env } from '@/lib/env'

/** Ответ публичного эндпоинта Supabase Auth /auth/v1/settings (только нужная часть) */
type AuthSettings = { external?: Record<string, boolean> }

async function fetchEnabledProviders(): Promise<Record<string, boolean>> {
  const res = await fetch(`${env.supabaseUrl.replace(/\/$/, '')}/auth/v1/settings`, {
    headers: { apikey: env.supabaseKey },
  })
  if (!res.ok) throw new Error(`auth settings: ${res.status}`)
  const data = (await res.json()) as AuthSettings
  return data.external ?? {}
}

/**
 * Какие способы входа включены в Supabase (Authentication → Sign In / Providers).
 * Кнопки выключенных провайдеров не показываем: иначе браузер уходит на Supabase
 * и пользователь видит сырую ошибку «provider is not enabled».
 * Если настройки не загрузились — ничего не скрываем, чтобы не сломать вход.
 */
export function useEnabledProviders() {
  const query = useQuery({
    queryKey: ['auth', 'enabled-providers'],
    queryFn: fetchEnabledProviders,
    staleTime: 5 * 60_000,
    retry: 1,
  })

  const isEnabled = (provider: string) => (query.data ? query.data[provider] === true : query.isError)

  return { isEnabled, loading: query.isPending }
}
