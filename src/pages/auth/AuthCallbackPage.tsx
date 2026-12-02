import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Alert, Spinner } from '@/components/ui/display'
import { ROUTES, safeInternalPath } from '@/constants/routes'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { profileService } from '@/services/profile.service'
import { getHomePathFor } from '@/utils/navigation'

/**
 * Обработка возврата из OAuth, подтверждения email, сброса пароля и привязки аккаунтов.
 * supabase-js сам обменивает ?code= на сессию (PKCE, detectSessionInUrl).
 */
export default function AuthCallbackPage() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // Ошибку от провайдера (в query или hash) читаем один раз при открытии страницы
  const [urlError] = useState<string | null>(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const errDesc = params.get('error_description') ?? hash.get('error_description')
    const errCode = params.get('error_code') ?? hash.get('error_code')
    if (!errDesc && !errCode) return null
    return getErrorMessage(errCode === 'otp_expired' ? 'otp_expired' : errDesc, t.auth.callback.failed)
  })
  const [timeoutError, setTimeoutError] = useState<string | null>(null)
  const error = urlError ?? timeoutError
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current || urlError) return
    handled.current = true

    const next = params.get('next')
    let finished = false

    const finish = async () => {
      if (finished) return
      const { data } = await supabase.auth.getSession()
      if (!data.session) return
      finished = true
      if (next && next !== ROUTES.onboarding) {
        navigate(safeInternalPath(next), { replace: true })
        return
      }
      const profile = await profileService.getMyProfile(data.session.user.id).catch(() => null)
      navigate(getHomePathFor(profile), { replace: true })
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION') {
        setTimeout(() => void finish(), 0)
      }
    })
    void finish()

    const timeout = setTimeout(() => {
      if (!finished) setTimeoutError('Ссылка недействительна или устарела. Попробуйте войти снова.')
    }, 12000)

    return () => {
      sub.subscription.unsubscribe()
      clearTimeout(timeout)
    }
  }, [navigate, params, urlError])

  return (
    <AuthLayout title={error ? t.auth.callback.failed : t.auth.callback.processing}>
      {error ? (
        <div className="space-y-5">
          <Alert tone="danger">{error}</Alert>
          <Link to={ROUTES.login} className="block text-center text-sm font-medium text-primary hover:underline">
            {t.auth.checkEmail.back}
          </Link>
        </div>
      ) : (
        <Spinner label={t.common.loading} />
      )}
    </AuthLayout>
  )
}
