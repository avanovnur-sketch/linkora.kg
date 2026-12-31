import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Circle, LogOut, ShieldCheck, ShieldOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, CardHeader, PageHeader, ProgressBar, Spinner } from '@/components/ui/display'
import { Field, Input } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { describeDevice, securityScore } from '@/features/security/score'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { INTL_LOCALE } from '@/i18n/locale'
import { getErrorMessage } from '@/lib/errors'
import { securityService, type SecurityEvent } from '@/services/security.service'

const dateTime = new Intl.DateTimeFormat(INTL_LOCALE, { dateStyle: 'medium', timeStyle: 'short' })

export default function SecurityPage() {
  const { user } = useAuth()
  const factors = useQuery({ queryKey: ['mfa-factors', user?.id], queryFn: () => securityService.totpFactors(), enabled: !!user })
  const verified = factors.data?.find((f) => f.status === 'verified') ?? null

  const providers = user?.identities?.map((i) => i.provider) ?? []
  const { score, checks, level } = securityScore({
    emailConfirmed: !!user?.email_confirmed_at,
    hasPassword: providers.includes('email'),
    mfaEnabled: !!verified,
    oauthLinked: providers.some((p) => p === 'google' || p === 'github'),
  })

  return (
    <>
      <PageHeader title="Безопасность" description="Защита входа, история входов и активные сессии." />
      <div className="space-y-5">
        <Card>
          <CardHeader
            title="Защищённость аккаунта"
            action={
              <Badge tone={level === 'high' ? 'success' : level === 'medium' ? 'warning' : 'danger'}>
                {level === 'high' ? 'Высокая' : level === 'medium' ? 'Средняя' : 'Низкая'} · {score}/100
              </Badge>
            }
          />
          <div className="space-y-3 px-5 py-4 sm:px-6">
            <ProgressBar value={score} />
            <ul className="space-y-1.5 text-sm">
              {checks.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  {c.done ? <CheckCircle2 className="size-4 text-success" /> : <Circle className="size-4 text-muted" />}
                  <span className={c.done ? '' : 'text-muted'}>{c.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <TwoFactorCard loading={factors.isLoading} verifiedId={verified?.id ?? null} />
        <SignInHistory />
        <SessionsCard />
      </div>
    </>
  )
}

function TwoFactorCard({ loading, verifiedId }: { loading: boolean; verifiedId: string | null }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { refreshMfa } = useAuth()
  const { run, pending } = useSubmitLock()
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirmOff, setConfirmOff] = useState(false)

  const done = async () => {
    await qc.invalidateQueries({ queryKey: ['mfa-factors'] })
    await refreshMfa()
  }

  const start = () =>
    run(async () => {
      setError(null)
      try {
        setSetup(await securityService.enrollTotp())
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  const verify = () =>
    run(async () => {
      if (!setup) return
      setError(null)
      try {
        await securityService.verifyTotp(setup.factorId, code.replace(/\s/g, ''))
        setSetup(null)
        setCode('')
        await done()
        toast.success('Двухфакторная защита включена')
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  const disable = () =>
    run(async () => {
      if (!verifiedId) return
      try {
        await securityService.disableTotp(verifiedId)
        setConfirmOff(false)
        await done()
        toast.success('Двухфакторная защита отключена')
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <Card>
      <CardHeader
        title="Двухфакторная защита"
        description="При входе, кроме пароля, понадобится код из приложения Google Authenticator, Microsoft Authenticator или похожего."
        action={verifiedId ? <Badge tone="success">Включена</Badge> : <Badge>Выключена</Badge>}
      />
      <div className="space-y-4 px-5 py-4 sm:px-6">
        {loading ? (
          <Spinner />
        ) : verifiedId ? (
          <Button variant="outline" onClick={() => setConfirmOff(true)}>
            <ShieldOff className="size-4" /> Отключить
          </Button>
        ) : !setup ? (
          <Button onClick={() => void start()} loading={pending}>
            <ShieldCheck className="size-4" /> Включить
          </Button>
        ) : (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Откройте приложение-аутентификатор и отсканируйте QR-код.</li>
              <li>Введите 6-значный код, который покажет приложение.</li>
            </ol>
            <img src={setup.qr} alt="QR-код для приложения-аутентификатора" className="size-44 rounded-lg bg-white p-2" />
            <p className="text-[13px] text-muted">
              Не сканируется? Введите ключ вручную: <code className="break-all font-mono text-foreground" data-no-translate>{setup.secret}</code>
            </p>
            {error && <Alert tone="danger">{error}</Alert>}
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                void verify()
              }}
            >
              <Field label="Код" htmlFor="totp-code" className="w-40">
                <Input
                  id="totp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                />
              </Field>
              <Button type="submit" loading={pending} disabled={code.replace(/\s/g, '').length !== 6}>
                Подтвердить
              </Button>
              <Button variant="ghost" onClick={() => setSetup(null)}>
                Отмена
              </Button>
            </form>
          </div>
        )}
      </div>

      <Modal
        open={confirmOff}
        onClose={() => setConfirmOff(false)}
        title="Отключить двухфакторную защиту?"
        description="Для входа снова будет достаточно одного пароля."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOff(false)}>
              Отмена
            </Button>
            <Button variant="danger" loading={pending} onClick={() => void disable()}>
              Отключить
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Мы пришлём уведомление об отключении.</p>
      </Modal>
    </Card>
  )
}

const KIND_LABEL: Record<SecurityEvent['kind'], string> = {
  sign_in: 'Вход',
  mfa_enabled: 'Включена 2FA',
  mfa_disabled: 'Отключена 2FA',
}

function SignInHistory() {
  const { user } = useAuth()
  const events = useQuery({ queryKey: ['security-events', user?.id], queryFn: () => securityService.recentEvents(), enabled: !!user })
  return (
    <Card>
      <CardHeader title="История входов" description="Если видите незнакомое устройство — смените пароль и выйдите на всех устройствах." />
      <div className="px-5 py-4 sm:px-6">
        {events.isLoading ? (
          <Spinner />
        ) : events.isError ? (
          <Alert tone="danger">{getErrorMessage(events.error)}</Alert>
        ) : events.data === null ? (
          <p className="text-sm text-muted">История входов скоро появится.</p>
        ) : events.data?.length === 0 ? (
          <p className="text-sm text-muted">Записей пока нет. Они появятся после следующего входа.</p>
        ) : (
          <ul className="divide-y divide-border">
            {events.data?.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <span className="font-medium">{KIND_LABEL[e.kind]}</span>
                  {e.kind === 'sign_in' && <span className="text-muted"> · {describeDevice(e.user_agent)}</span>}
                  {e.ip && (
                    <span className="text-muted" data-no-translate>
                      {' '}
                      · {e.ip}
                    </span>
                  )}
                </div>
                <time className="text-[13px] text-muted" dateTime={e.created_at}>
                  {dateTime.format(new Date(e.created_at))}
                </time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function SessionsCard() {
  const { signOut } = useAuth()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  return (
    <Card>
      <CardHeader title="Активные сессии" description="Выход на всех устройствах, включая это. Понадобится войти заново." />
      <div className="px-5 py-4 sm:px-6">
        <Button
          variant="outline"
          loading={pending}
          onClick={() =>
            void run(async () => {
              try {
                await signOut('global')
              } catch (e) {
                toast.error(getErrorMessage(e))
              }
            })
          }
        >
          <LogOut className="size-4" /> Выйти на всех устройствах
        </Button>
      </div>
    </Card>
  )
}
