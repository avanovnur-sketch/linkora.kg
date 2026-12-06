import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { queryKeys } from '@/lib/queryKeys'
import { profileService } from '@/services/profile.service'

/** Статистика профиля из реальных данных; видимость зависит от зрителя */
export function useProfileStats(username: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.profileStats(username, user?.id ?? null),
    queryFn: () => profileService.getProfileStats(username),
    enabled: !!username,
    staleTime: 60_000,
  })
}
