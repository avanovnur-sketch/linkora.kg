import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Field, Input } from '@/components/ui/inputs'
import { ROUTES } from '@/constants/routes'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/schemas/auth'
import { authService } from '@/services/auth.service'

export default function ForgotPasswordPage() {
  const { t } = useI18n()
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) })

  const onSubmit = handleSubmit((v) =>
    run(async () => {
      setError(null)
      try {
        await authService.sendPasswordReset(v.email)
        setSent(true)
      } catch (e) {
        setError(getErrorMessage(e))
      }
    }),
  )

  return (
    <AuthLayout title={t.auth.forgot.title} subtitle={t.auth.forgot.subtitle}>
      {sent ? (
        <Alert tone="success">{t.auth.forgot.sent}</Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={t.auth.fields.email} htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={pending}>
            {t.auth.forgot.submit}
          </Button>
        </form>
      )}
      <Link to={ROUTES.login} className="mt-6 block text-center text-sm font-medium text-primary hover:underline">
        {t.auth.forgot.back}
      </Link>
    </AuthLayout>
  )
}
