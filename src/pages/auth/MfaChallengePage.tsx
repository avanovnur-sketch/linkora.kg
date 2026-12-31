import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert, Spinner } from '@/components/ui/display'
import { Field, Input } from '@/components/ui/inputs'
import { ROUTES, safeInternalPath } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { securityService } from '@/services/security.service'

/** Второй шаг входа: код из приложения-аутентификатора */
export default function MfaChallengePage() {
  const { session, initializing, mfaRequired, mfaChecking, refreshMfa, signOut } = useAuth()
  const [params] = useSearchParams()
  const next = safeInternalPath(params.get('next') ?? ROUTES.dashboard)
  const navigate = useNavigate()
  const { run, pending: locked } = useSubmitLock()
  const [factorId, setFactorId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    securityService
      .totpFactors()
      .then((f) => setFactorId(f.find((x) => x.status === 'verified')?.id ?? null))
      .catch((e) => setError(getErrorMessage(e)))
  }, [session])

  if (initializing || mfaChecking) return <div className="grid min-h-dvh place-items-center"><Spinner label="Загрузка…" /></div>
  if (!session) return <Navigate to={ROUTES.login} replace />
  if (!mfaRequired) return <Navigate to={next} replace />

  const submit = () =>
    run(async () => {
      if (!factorId) return
      setError(null)
      try {
        await securityService.verifyTotp(factorId, code.replace(/\s/g, ''))
        await refreshMfa()
        navigate(next, { replace: true })
      } catch (e) {
        setError(getErrorMessage(e))
        setCode('')
      }
    })

  return (
    <AuthLayout title="Код подтверждения" subtitle="Откройте приложение-аутентификатор и введите 6-значный код для Linkora.">
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Код" htmlFor="mfa-code">
          <Input
            id="mfa-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
            placeholder="123456"
          />
        </Field>
        <Button type="submit" className="w-full" loading={locked} disabled={!factorId || code.replace(/\s/g, '').length !== 6}>
          Подтвердить
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => void signOut()}>
          Выйти и войти другим аккаунтом
        </Button>
        <p className="text-center text-[13px] text-muted">
          Нет доступа к приложению? Напишите в поддержку с почты аккаунта — после проверки личности защиту отключат.
        </p>
      </form>
    </AuthLayout>
  )
}
