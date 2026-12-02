import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Checkbox, Field, Input, PasswordInput } from '@/components/ui/inputs'
import { ROUTES } from '@/constants/routes'
import { Divider, OAuthButtons } from '@/features/auth/OAuthButtons'
import { PasswordStrength } from '@/features/auth/PasswordStrength'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { registerSchema, type RegisterValues } from '@/schemas/auth'
import { authService } from '@/services/auth.service'

export default function RegisterPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { firstName: '', lastName: '', email: '', password: '', passwordConfirm: '', acceptTerms: false },
  })

  const password = useWatch({ control, name: 'password' })

  const onSubmit = handleSubmit((values) =>
    run(async () => {
      setError(null)
      try {
        const res = await authService.signUp(values)
        if (res.alreadyRegistered) {
          setError(t.auth.register.alreadyExists)
          return
        }
        if (res.needsConfirmation) {
          navigate(`${ROUTES.checkEmail}?email=${encodeURIComponent(values.email)}`, { replace: true })
        } else {
          // Подтверждение email отключено в проекте — сессия уже создана
          navigate(ROUTES.onboarding, { replace: true })
        }
      } catch (e) {
        setError(getErrorMessage(e))
      }
    }),
  )

  return (
    <AuthLayout title={t.auth.register.title} subtitle={t.auth.register.subtitle}>
      <OAuthButtons next={ROUTES.onboarding} onError={setError} />
      <Divider label={t.auth.orContinueWith} />

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && (
          <Alert tone="danger">
            {error}
            {error === t.auth.register.alreadyExists && (
              <>
                {' '}
                <Link to={ROUTES.login}>{t.nav.login}</Link> · <Link to={ROUTES.forgotPassword}>{t.auth.login.forgot}</Link>
              </>
            )}
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.auth.fields.firstName} htmlFor="firstName" error={errors.firstName?.message} required>
            <Input id="firstName" autoComplete="given-name" aria-invalid={!!errors.firstName} {...register('firstName')} />
          </Field>
          <Field label={t.auth.fields.lastName} htmlFor="lastName" error={errors.lastName?.message} required>
            <Input id="lastName" autoComplete="family-name" aria-invalid={!!errors.lastName} {...register('lastName')} />
          </Field>
        </div>
        <Field label={t.auth.fields.email} htmlFor="email" error={errors.email?.message} required>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email')} />
        </Field>
        <Field label={t.auth.fields.password} htmlFor="password" error={errors.password?.message} required>
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        {password && <PasswordStrength password={password} />}
        <Field label={t.auth.fields.passwordConfirm} htmlFor="passwordConfirm" error={errors.passwordConfirm?.message} required>
          <PasswordInput id="passwordConfirm" autoComplete="new-password" aria-invalid={!!errors.passwordConfirm} {...register('passwordConfirm')} />
        </Field>
        <div>
          <Checkbox
            {...register('acceptTerms')}
            aria-invalid={!!errors.acceptTerms}
            label={
              <>
                {t.auth.register.terms1}{' '}
                <Link to={ROUTES.terms} target="_blank" className="text-primary hover:underline">
                  {t.auth.register.terms2}
                </Link>{' '}
                {t.auth.register.terms3}{' '}
                <Link to={ROUTES.privacyPolicy} target="_blank" className="text-primary hover:underline">
                  {t.auth.register.terms4}
                </Link>
              </>
            }
          />
          {errors.acceptTerms && <p className="mt-1.5 text-[12.5px] text-danger">{errors.acceptTerms.message}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          {t.auth.register.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t.auth.register.haveAccount}{' '}
        <Link to={ROUTES.login} className="font-medium text-primary hover:underline">
          {t.nav.login}
        </Link>
      </p>
    </AuthLayout>
  )
}
