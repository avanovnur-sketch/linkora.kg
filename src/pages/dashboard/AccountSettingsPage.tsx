import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router'
import { LogOut, Trash2 } from 'lucide-react'
import { ThemeSegmented } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, CardHeader, PageHeader } from '@/components/ui/display'
import { Field, Input, PasswordInput, Select, Switch } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { PasswordStrength } from '@/features/auth/PasswordStrength'
import { useTheme, type ThemePreference } from '@/features/theme/ThemeProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { LOCALES, useI18n, type Locale } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { changeEmailSchema, resetPasswordSchema, type ChangeEmailValues, type ResetPasswordValues } from '@/schemas/auth'
import { authService } from '@/services/auth.service'
import { profileService } from '@/services/profile.service'
import { settingsService } from '@/services/settings.service'
import { storageService } from '@/services/storage.service'
import type { UserPreferencesRow } from '@/types/database'
import { formatDate } from '@/utils/format'

export default function AccountSettingsPage() {
  return (
    <>
      <PageHeader title="Настройки аккаунта" description="Email, пароль, оформление и безопасность." />
      <div className="space-y-6">
        <EmailCard />
        <PasswordCard />
        <PreferencesCard />
        <SessionsCard />
        <DangerCard />
      </div>
    </>
  )
}

function EmailCard() {
  const { user } = useAuth()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangeEmailValues>({ resolver: zodResolver(changeEmailSchema), defaultValues: { email: user?.email ?? '' } })

  const onSubmit = handleSubmit((v) =>
    run(async () => {
      if (v.email === user?.email) return
      try {
        await authService.updateEmail(v.email)
        setSentTo(v.email)
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    }),
  )

  return (
    <Card>
      <CardHeader
        title="Email"
        description="Используется для входа и уведомлений"
        action={user?.email_confirmed_at ? <Badge tone="success">Подтверждён</Badge> : <Badge tone="warning">Не подтверждён</Badge>}
      />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:p-6">
        <Field className="flex-1" error={errors.email?.message}>
          <Input type="email" aria-label="Email" autoComplete="email" {...register('email')} />
        </Field>
        <Button type="submit" variant="outline" loading={pending}>
          Изменить email
        </Button>
      </form>
      {sentTo && (
        <div className="px-5 pb-5 sm:px-6">
          <Alert tone="info">
            Мы отправили письма для подтверждения на старый и новый адрес ({sentTo}). Email изменится после подтверждения.
          </Alert>
        </div>
      )}
    </Card>
  )
}

function PasswordCard() {
  const { user } = useAuth()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const hasPassword = user?.identities?.some((i) => i.provider === 'email') ?? false
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema), mode: 'onTouched' })
  const passwordValue = useWatch({ control, name: 'password' }) ?? ''

  const onSubmit = handleSubmit((v) =>
    run(async () => {
      try {
        await authService.updatePassword(v.password)
        reset({ password: '', passwordConfirm: '' })
        toast.success('Пароль обновлён')
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    }),
  )

  return (
    <Card>
      <CardHeader
        title={hasPassword ? 'Смена пароля' : 'Установить пароль'}
        description={hasPassword ? 'Рекомендуем использовать уникальный пароль' : 'Вы входите через внешний сервис — можно добавить вход по email и паролю'}
      />
      <form onSubmit={onSubmit} noValidate className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <Field label="Новый пароль" htmlFor="new-password" error={errors.password?.message}>
          <PasswordInput id="new-password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Повторите пароль" htmlFor="new-password2" error={errors.passwordConfirm?.message}>
          <PasswordInput id="new-password2" autoComplete="new-password" {...register('passwordConfirm')} />
        </Field>
        {passwordValue && (
          <div className="sm:col-span-2">
            <PasswordStrength password={passwordValue} />
          </div>
        )}
        <div className="sm:col-span-2">
          <Button type="submit" loading={pending}>
            Сохранить пароль
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PreferencesCard() {
  const { user } = useAuth()
  const { theme, setTheme } = useTheme()
  const { locale, setLocale } = useI18n()
  const toast = useToast()
  const [prefs, setPrefs] = useState<UserPreferencesRow | null>(null)

  useEffect(() => {
    if (user) settingsService.getPreferences(user.id).then(setPrefs).catch(() => undefined)
  }, [user])

  const patch = async (
    p: Partial<Pick<UserPreferencesRow, 'theme' | 'email_notifications' | 'marketing_emails' | 'browse_anonymously'>>,
  ) => {
    if (!user || !prefs) return
    const prev = prefs
    setPrefs({ ...prefs, ...p })
    try {
      await settingsService.updatePreferences(user.id, p)
    } catch (e) {
      setPrefs(prev)
      toast.error(getErrorMessage(e))
    }
  }

  const changeTheme = (t: ThemePreference) => {
    setTheme(t)
    void patch({ theme: t })
  }

  return (
    <Card>
      <CardHeader title="Оформление и уведомления" />
      <div className="space-y-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Тема</p>
            <p className="text-[13px] text-muted">Светлая, тёмная или как в системе</p>
          </div>
          <ThemeSegmented value={theme} onChange={changeTheme} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Язык интерфейса</p>
            <p className="text-[13px] text-muted">Кыргызча, Русский, English</p>
          </div>
          <Select
            className="w-48"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            aria-label="Язык интерфейса"
            data-no-translate
          >
            {LOCALES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>
        {prefs && (
          <div className="space-y-4 border-t border-border pt-5">
            <Switch
              checked={prefs.email_notifications}
              onChange={(v) => patch({ email_notifications: v })}
              label="Уведомления на email"
              description="Важные события аккаунта и безопасности"
            />
            <Switch
              checked={prefs.marketing_emails}
              onChange={(v) => patch({ marketing_emails: v })}
              label="Новости платформы"
              description="Редкие письма о новых возможностях"
            />
            <Switch
              checked={prefs.browse_anonymously}
              onChange={(v) => patch({ browse_anonymously: v })}
              label="Смотреть профили анонимно"
              description="Владелец профиля увидит, что его смотрели, но не узнает, кто именно. Видно только, разработчик это или компания"
            />
          </div>
        )}
      </div>
    </Card>
  )
}

function SessionsCard() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  return (
    <Card>
      <CardHeader title="Сессии" description={user?.last_sign_in_at ? `Последний вход: ${formatDate(user.last_sign_in_at)}` : undefined} />
      <div className="flex flex-wrap gap-3 p-5 sm:p-6">
        <Button
          variant="outline"
          loading={pending}
          onClick={() =>
            run(async () => {
              try {
                await signOut('global')
                navigate(ROUTES.login, { replace: true })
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

function DangerCard() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const { run, pending } = useSubmitLock()
  const phrase = 'УДАЛИТЬ'

  const remove = () =>
    run(async () => {
      if (!user || confirm !== phrase) return
      try {
        await storageService.removeAllForUser(user.id)
        await profileService.deleteMyAccount()
        await signOut().catch(() => undefined)
        navigate(ROUTES.home, { replace: true })
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <Card className="border-danger/30">
      <CardHeader title="Удаление аккаунта" description="Профиль, анкета, портфолио и файлы будут удалены безвозвратно" />
      <div className="p-5 sm:p-6">
        <Button variant="danger" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" /> Удалить аккаунт
        </Button>
      </div>
      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Удалить аккаунт?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Отмена
            </Button>
            <Button variant="danger" onClick={remove} loading={pending} disabled={confirm !== phrase}>
              Удалить навсегда
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          Это действие нельзя отменить. Введите <b className="text-fg">{phrase}</b>, чтобы подтвердить.
        </p>
        <Input className="mt-4" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Подтверждение" />
      </Modal>
    </Card>
  )
}
