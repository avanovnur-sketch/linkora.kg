import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageSpinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getHomePathFor } from '@/utils/navigation'
import type { Enums } from '@/types/database'

/** Только для авторизованных пользователей */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { session, initializing } = useAuth()
  const location = useLocation()
  if (initializing) return <FullPageSpinner />
  if (!session) {
    const next = location.pathname + location.search
    return <Navigate to={`${ROUTES.login}?next=${encodeURIComponent(next)}`} replace />
  }
  return children ?? <Outlet />
}

/** Только для гостей (вход, регистрация) */
export function GuestOnly({ children }: { children?: ReactNode }) {
  const { session, initializing, profile, profileLoading } = useAuth()
  if (initializing || (session && profileLoading)) return <FullPageSpinner />
  if (session) return <Navigate to={getHomePathFor(profile)} replace />
  return children ?? <Outlet />
}

/** Профиль должен быть полностью заполнен; опционально — нужного типа */
export function RequireOnboarded({ type, children }: { type?: Enums<'account_type'>; children?: ReactNode }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <FullPageSpinner />
  if (!profile?.account_type || !profile.onboarding_completed) return <Navigate to={getHomePathFor(profile)} replace />
  if (type && profile.account_type !== type) return <Navigate to={ROUTES.dashboard} replace />
  return children ?? <Outlet />
}

/** Страницы онбординга: недоступны после его завершения */
export function OnboardingOnly({ type, children }: { type?: Enums<'account_type'>; children?: ReactNode }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <FullPageSpinner />
  if (profile?.onboarding_completed) return <Navigate to={ROUTES.dashboard} replace />
  if (type && profile?.account_type !== type) return <Navigate to={getHomePathFor(profile)} replace />
  return children ?? <Outlet />
}
