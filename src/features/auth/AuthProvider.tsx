import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import { authService } from '@/services/auth.service'
import { profileService } from '@/services/profile.service'
import type { Enums, ProfileRow } from '@/types/database'

type AuthState = {
  session: Session | null
  user: User | null
  profile: ProfileRow | null
  roles: Enums<'app_role'>[]
  /** true, пока восстанавливаем сессию после перезагрузки страницы */
  initializing: boolean
  /** true, пока загружаем профиль текущего пользователя */
  profileLoading: boolean
  /** пользователь пришёл по ссылке восстановления пароля */
  passwordRecovery: boolean
  refreshProfile: () => Promise<ProfileRow | null>
  signOut: (scope?: 'local' | 'global') => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [roles, setRoles] = useState<Enums<'app_role'>[]>([])
  const [profileLoading, setProfileLoading] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  /** id пользователя, для которого профиль уже загружен */
  const [profileFor, setProfileFor] = useState<string | null>(null)
  const requestedFor = useRef<string | null>(null)

  const userId = session?.user.id ?? null

  const loadProfile = useCallback(async (uid: string) => {
    setProfileLoading(true)
    try {
      const [p, r] = await Promise.all([profileService.getMyProfile(uid), profileService.getMyRoles(uid)])
      setProfile(p)
      setRoles(r)
      return p
    } catch {
      setProfile(null)
      setRoles([])
      return null
    } finally {
      setProfileFor(uid)
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setInitializing(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      // Не вызываем запросы Supabase прямо в колбэке — только обновляем состояние
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') {
        // личные данные не должны оставаться в кэше после выхода
        queryClient.clear()
        setPasswordRecovery(false)
        setProfile(null)
        setRoles([])
        setProfileFor(null)
        requestedFor.current = null
      }
      setInitializing(false)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!userId) return
    if (requestedFor.current === userId) return
    requestedFor.current = userId
    void loadProfile(userId)
  }, [userId, loadProfile])

  const refreshProfile = useCallback(async () => (userId ? loadProfile(userId) : null), [userId, loadProfile])

  const signOut = useCallback(async (scope: 'local' | 'global' = 'local') => {
    await authService.signOut(scope)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      roles,
      initializing,
      profileLoading: profileLoading || (!!userId && profileFor !== userId),
      passwordRecovery,
      refreshProfile,
      signOut,
    }),
    [session, profile, roles, initializing, profileLoading, userId, profileFor, passwordRecovery, refreshProfile, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth должен использоваться внутри AuthProvider')
  return ctx
}

/** Хелпер для страниц внутри защищённых маршрутов */
// eslint-disable-next-line react-refresh/only-export-components
export function useRequiredUser() {
  const { user } = useAuth()
  if (!user) throw new Error('Пользователь не авторизован')
  return user
}
