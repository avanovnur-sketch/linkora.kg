import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert, FullPageSpinner } from '@/components/ui/display'
import { Field, PasswordInput } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { PasswordStrength } from '@/features/auth/PasswordStrength'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { resetPasswordSchema, type ResetPasswordValues } from '@/schemas/auth'
import { authService } from '@/services/auth.service'
import { getHomePathFor } from '@/utils/navigation'

export default function ResetPasswordPage() {
  const { t } = useI18n()
  const { session, initializing, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema), mode: 'onTouched' })
  const passwordValue = useWatch({ control, name: 'password' }) ?? ''

  if (initializing) return <FullPageSpinner />

  // Ссылка из письма создаёт сессию восстановления через /auth/callback
  if (!session) {
    return (
      <AuthLayout title={t.auth.reset.title}>
        <Alert tone="danger">{t.auth.reset.invalid}</Alert>
        <Link to={ROUTES.forgotPassword} className="mt-6 block text-center text-sm font-medium text-primary hover:underline">
          {t.auth.forgot.submit}
        </Link>
      </AuthLayout>
    )
  }

  const onSubmit = handleSubmit((v) =>
    run(async () => {
      setError(null)
      try {
        await authService.updatePassword(v.password)
        toast.success(t.auth.reset.success)
        navigate(getHomePathFor(profile), { replace: true })
      } catch (e) {
        setError(getErrorMessage(e))
      }
    }),
  )

  return (
    <AuthLayout title={t.auth.reset.title} subtitle={t.auth.reset.subtitle}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t.auth.fields.newPassword} htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password')} />
        </Field>
        {passwordValue && <PasswordStrength password={passwordValue} />}
        <Field label={t.auth.fields.passwordConfirm} htmlFor="passwordConfirm" error={errors.passwordConfirm?.message}>
          <PasswordInput id="passwordConfirm" autoComplete="new-password" aria-invalid={!!errors.passwordConfirm} {...register('passwordConfirm')} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          {t.auth.reset.submit}
        </Button>
      </form>
    </AuthLayout>
  )
}
