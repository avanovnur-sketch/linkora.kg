import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Field, Input, PasswordInput } from '@/components/ui/inputs'
import { ROUTES, safeInternalPath } from '@/constants/routes'
import { Divider, OAuthButtons } from '@/features/auth/OAuthButtons'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { loginSchema, type LoginValues } from '@/schemas/auth'
import { authService } from '@/services/auth.service'

export default function LoginPage() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = params.get('next')
  const [error, setError] = useState<string | null>(params.get('error'))
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), mode: 'onTouched' })

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      setError(null)
      setUnconfirmedEmail(null)
      try {
        await authService.signIn(values.email, values.password)
        // Маршрут решит, куда вести (онбординг или кабинет)
        navigate(next ? safeInternalPath(next) : ROUTES.dashboard, { replace: true })
      } catch (e) {
        const msg = getErrorMessage(e)
        if (/не подтвержд/i.test(msg)) setUnconfirmedEmail(values.email)
        setError(msg)
      }
    }),
  )

  return (
    <AuthLayout title={t.auth.login.title} subtitle={t.auth.login.subtitle}>
      <OAuthButtons next={next ?? undefined} onError={setError} />
      <Divider label={t.auth.orContinueWith} />

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && (
          <Alert tone="danger">
            {error}
            {unconfirmedEmail && (
              <>
                {' '}
                <Link to={`${ROUTES.checkEmail}?email=${encodeURIComponent(unconfirmedEmail)}`}>
                  {t.auth.login.resendConfirmation}
                </Link>
              </>
            )}
          </Alert>
        )}
        <Field label={t.auth.fields.email} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field
          label={
            <span className="flex w-full items-center justify-between">
              {t.auth.fields.password}
            </span>
          }
          htmlFor="password"
          error={errors.password?.message}
        >
          <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        <div className="flex justify-end">
          <Link to={ROUTES.forgotPassword} className="text-[13px] font-medium text-primary hover:underline">
            {t.auth.login.forgot}
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          {t.auth.login.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t.auth.login.noAccount}{' '}
        <Link to={ROUTES.register} className="font-medium text-primary hover:underline">
          {t.auth.login.createAccount}
        </Link>
      </p>
    </AuthLayout>
  )
}
