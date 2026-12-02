import { useMemo } from 'react'
import { useLocation } from 'react-router'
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
 * Значения счётчиков в меню. Источники данных (уведомления, непрочитанные сообщения)
 * появятся вместе с мессенджером и системой уведомлений; до этого счётчиков нет.
 */
export function useNavBadges(): Partial<Record<BadgeKey, number>> {
  return {}
}
