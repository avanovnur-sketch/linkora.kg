import { createContext, useCallback, useContext } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import type { ReportTargetState } from '@/features/messenger/dialogs'
import type { GroupBrief, Post, PostCore, PostKind } from '@/types/community'

export type ComposerRequest =
  | { mode: 'new'; kind?: PostKind; group?: GroupBrief }
  | { mode: 'edit'; post: Post }
  | { mode: 'repost'; post: PostCore }

export type CommunityActions = {
  compose: (r: ComposerRequest) => void
  report: (t: NonNullable<ReportTargetState>) => void
}

export const CommunityContext = createContext<CommunityActions | null>(null)

export function useCommunityActions() {
  const ctx = useContext(CommunityContext)
  if (!ctx) throw new Error('useCommunityActions: нет CommunityProvider')
  return ctx
}

/**
 * Проверка перед действием (реакция, комментарий, публикация):
 * гостя ведёт на вход, а пользователя без профиля — на заполнение профиля.
 */
export function useMemberGuard() {
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const isMember = !!session && !!profile?.onboarding_completed
  const guard = useCallback(() => {
    if (!session) {
      navigate(`${ROUTES.login}?next=${encodeURIComponent(pathname + search)}`)
      return false
    }
    if (!profile?.onboarding_completed) {
      navigate(ROUTES.onboarding)
      return false
    }
    return true
  }, [session, profile?.onboarding_completed, navigate, pathname, search])
  return { isMember, isGuest: !session, guard }
}
