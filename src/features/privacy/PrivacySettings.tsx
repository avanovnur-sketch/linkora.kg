import { useEffect, useState } from 'react'
import { Building2, Globe, Lock, ShieldCheck, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, CardHeader, Spinner } from '@/components/ui/display'
import { Select } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import {
  DEFAULT_FIELD_LEVELS,
  VISIBILITY_FIELDS_COMPANY,
  VISIBILITY_FIELDS_DEVELOPER,
  VISIBILITY_LEVELS,
  type VisibilityField,
} from '@/constants/options'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { settingsService } from '@/services/settings.service'
import type { Enums } from '@/types/database'

type Level = Enums<'visibility_level'>

const LEVEL_ICONS: Record<Level, typeof Globe> = {
  public: Globe,
  registered: Users,
  verified_companies: Building2,
  private: Lock,
}

const LEVEL_DESCRIPTIONS: Record<Level, string> = {
  public: 'Профиль виден всем, включая незарегистрированных посетителей.',
  registered: 'Профиль видят только пользователи, вошедшие в аккаунт.',
  verified_companies: 'Только компании, прошедшие проверку администрацией.',
  private: 'Профиль видите только вы. Публичная страница недоступна.',
}

export function PrivacySettings() {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [profileLevel, setProfileLevel] = useState<Level | null>(null)
  const [fields, setFields] = useState<Record<string, Level>>({})
  const [dirty, setDirty] = useState(false)

  const fieldKeys: readonly VisibilityField[] = profile?.account_type === 'company' ? VISIBILITY_FIELDS_COMPANY : VISIBILITY_FIELDS_DEVELOPER

  useEffect(() => {
    if (!user) return
    settingsService
      .getVisibility(user.id)
      .then((v) => {
        setProfileLevel(v?.profile_level ?? 'public')
        setFields({ ...(DEFAULT_FIELD_LEVELS as Record<string, Level>), ...((v?.field_levels ?? {}) as Record<string, Level>) })
      })
      .catch((e) => toast.error(getErrorMessage(e)))
  }, [user, toast])

  if (!profileLevel) return <Spinner />

  const save = () =>
    run(async () => {
      try {
        await settingsService.updateVisibility(user!.id, { profile_level: profileLevel, field_levels: fields })
        setDirty(false)
        toast.success('Настройки приватности сохранены')
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t.privacy.profileLevel} />
        <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6" role="radiogroup">
          {VISIBILITY_LEVELS.map((level) => {
            const Icon = LEVEL_ICONS[level]
            const active = profileLevel === level
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setProfileLevel(level)
                  setDirty(true)
                }}
                className={cn(
                  'flex gap-3 rounded-xl border p-4 text-left transition-all',
                  active ? 'border-primary bg-primary-soft/50 ring-1 ring-primary' : 'border-border-strong hover:border-subtle',
                )}
              >
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', active ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted')}>
                  <Icon className="size-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{t.options.visibilityProfile[level]}</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{LEVEL_DESCRIPTIONS[level]}</span>
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title={t.privacy.fieldsTitle} description={t.privacy.fieldsHint} />
        <ul className="divide-y divide-border">
          {fieldKeys.map((key) => (
            <li key={key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
              <span className="text-sm">{t.privacy.fields[key]}</span>
              <Select
                className="h-9 w-64 text-[13px]"
                value={fields[key] ?? 'public'}
                onChange={(e) => {
                  setFields((f) => ({ ...f, [key]: e.target.value as Level }))
                  setDirty(true)
                }}
                aria-label={t.privacy.fields[key]}
              >
                {VISIBILITY_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {t.options.visibility[l]}
                  </option>
                ))}
              </Select>
            </li>
          ))}
        </ul>
      </Card>

      <Alert tone="info" title="Как это работает">
        <span className="inline-flex items-start gap-1.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          Ограничения применяются на сервере базы данных: скрытые разделы физически не передаются другим пользователям — их
          нельзя увидеть даже через API.
        </span>
      </Alert>

      <div className="sticky bottom-[calc(var(--content-bottom)+1rem)] flex justify-end">
        <Button size="lg" onClick={save} loading={pending} disabled={!dirty} className="shadow-lg">
          Сохранить настройки
        </Button>
      </div>
    </div>
  )
}
