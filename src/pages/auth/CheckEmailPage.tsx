import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MailCheck } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { authService } from '@/services/auth.service'

const COOLDOWN = 60

export default function CheckEmailPage() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''
  const [cooldown, setCooldown] = useState(COOLDOWN)
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const { run, pending } = useSubmitLock()

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const resend = () =>
    run(async () => {
      try {
        await authService.resendConfirmation(email)
        setNotice({ tone: 'success', text: t.auth.checkEmail.resent })
        setCooldown(COOLDOWN)
      } catch (e) {
        setNotice({ tone: 'danger', text: getErrorMessage(e) })
      }
    })

  return (
    <AuthLayout title={t.auth.checkEmail.title}>
      <div className="space-y-5">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
          <MailCheck className="size-7" />
        </div>
        <p className="text-[15px] text-muted">
          {t.auth.checkEmail.text} {email && <b className="font-semibold text-fg">{email}</b>}. Перейдите по ссылке в
          письме, чтобы активировать аккаунт и продолжить заполнение профиля.
        </p>
        <p className="text-sm text-muted">{t.auth.checkEmail.hint}</p>
        {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
        {email && (
          <Button variant="outline" className="w-full" onClick={resend} loading={pending} disabled={cooldown > 0}>
            {cooldown > 0 ? `${t.auth.checkEmail.resendIn} ${cooldown} с` : t.auth.checkEmail.resend}
          </Button>
        )}
        <Link to={ROUTES.login} className="block text-center text-sm font-medium text-primary hover:underline">
          {t.auth.checkEmail.back}
        </Link>
      </div>
    </AuthLayout>
  )
}
