import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { profileService } from '@/services/profile.service'
import { useDebouncedValue } from './useDebouncedValue'

export type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'

const USERNAME_RE = /^[a-z0-9_]{3,30}$/

/** Проверка уникальности username с задержкой. Окончательная проверка — уникальный индекс в БД. */
export function useUsernameAvailability(username: string, current: string | null | undefined): UsernameStatus {
  const value = username.trim().toLowerCase()
  const debounced = useDebouncedValue(value, 450)
  const shouldCheck = !!value && value !== current && USERNAME_RE.test(value)

  const query = useQuery({
    queryKey: queryKeys.usernameAvailable(debounced),
    queryFn: () => profileService.isUsernameAvailable(debounced),
    enabled: shouldCheck && debounced === value,
    staleTime: 10_000,
    retry: false,
  })

  if (!value || value === current) return 'idle'
  if (!USERNAME_RE.test(value)) return 'invalid'
  if (debounced !== value || query.isFetching) return 'checking'
  if (query.isError) return 'error'
  if (query.data === undefined) return 'checking'
  return query.data ? 'available' : 'taken'
}
