import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { Spinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getHomePathFor } from '@/utils/navigation'
import type { AppRole } from '@/config/navigation'
import type { Enums } from '@/types/database'

function GuardSpinner() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <Spinner label="Загрузка…" />
    </div>
  )
}

/** Только для авторизованных пользователей */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { session, initializing, mfaRequired, mfaChecking } = useAuth()
  const location = useLocation()
  if (initializing || mfaChecking) return <GuardSpinner />
  const next = location.pathname + location.search
  if (!session) return <Navigate to={`${ROUTES.login}?next=${encodeURIComponent(next)}`} replace />
  // Включена 2FA, а код ещё не введён (в том числе после входа через Google/GitHub)
  if (mfaRequired) return <Navigate to={`${ROUTES.loginMfa}?next=${encodeURIComponent(next)}`} replace />
  return children ?? <Outlet />
}

/** Только для гостей (вход, регистрация) */
export function GuestOnly({ children }: { children?: ReactNode }) {
  const { session, initializing, profile, profileLoading } = useAuth()
  if (initializing || (session && profileLoading)) return <GuardSpinner />
  if (session) return <Navigate to={getHomePathFor(profile)} replace />
  return children ?? <Outlet />
}

/** Профиль должен быть полностью заполнен; опционально — нужного типа */
export function RequireOnboarded({ type, children }: { type?: Enums<'account_type'>; children?: ReactNode }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <GuardSpinner />
  if (!profile?.account_type || !profile.onboarding_completed) return <Navigate to={getHomePathFor(profile)} replace />
  if (type && profile.account_type !== type) return <Navigate to={ROUTES.dashboard} replace />
  return children ?? <Outlet />
}

/** Страницы онбординга: недоступны после его завершения */
export function OnboardingOnly({ type, children }: { type?: Enums<'account_type'>; children?: ReactNode }) {
  const { profile, profileLoading } = useAuth()
  if (profileLoading) return <GuardSpinner />
  if (profile?.onboarding_completed) return <Navigate to={ROUTES.dashboard} replace />
  if (type && profile?.account_type !== type) return <Navigate to={getHomePathFor(profile)} replace />
  return children ?? <Outlet />
}

/**
 * Доступ к разделу только с одной из ролей (например, admin или moderator).
 * Это защита интерфейса; данные дополнительно защищены RLS и проверками в RPC на сервере.
 */
export function RequireRole({ role, children }: { role: AppRole | AppRole[]; children?: ReactNode }) {
  const { roles, profileLoading } = useAuth()
  if (profileLoading) return <GuardSpinner />
  const allowed = Array.isArray(role) ? role : [role]
  if (!allowed.some((r) => roles.includes(r))) return <Navigate to={ROUTES.home} replace />
  return children ?? <Outlet />
}
