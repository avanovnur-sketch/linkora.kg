import { useMemo } from 'react'
import { useLocation } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  filterSection,
  findSectionByPath,
  PERSONAL_SECTIONS,
  PLATFORM_SECTIONS,
  type BadgeKey,
  type NavSection,
  type Viewer,
} from '@/config/navigation'
import { useAuth } from '@/features/auth/AuthProvider'
import { useUnreadNotifications } from '@/features/notifications/hooks'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'

/** Навигация, отфильтрованная по ролям текущего пользователя, и текущий раздел */
export function useNavigation() {
  const { session, roles } = useAuth()
  const { pathname } = useLocation()

  return useMemo(() => {
    const viewer: Viewer = { authenticated: !!session, roles }
    const keep = (s: NavSection) => filterSection(s, viewer)
    const platform = PLATFORM_SECTIONS.map(keep).filter((s): s is NavSection => !!s)
    const personal = PERSONAL_SECTIONS.map(keep).filter((s): s is NavSection => !!s)
    const raw = findSectionByPath(pathname)
    const current = raw ? keep(raw) : null
    return { viewer, platform, personal, current, pathname }
  }, [session, roles, pathname])
}

/**
 * Значения счётчиков в меню: непрочитанные сообщения и уведомления
 * (обновляются через Realtime, плюс страховочный опрос раз в минуту).
 */
export function useNavBadges(): Partial<Record<BadgeKey, number>> {
  const { user } = useAuth()
  const { data } = useQuery({
    queryKey: queryKeys.unreadTotal(user?.id ?? ''),
    queryFn: () => messengerService.unreadTotal(),
    enabled: !!user,
    staleTime: 15_000,
    refetchInterval: 60_000,
  })
  const notifications = useUnreadNotifications()
  return useMemo(() => ({ messages: user ? (data ?? 0) : 0, notifications }), [data, user, notifications])
}
