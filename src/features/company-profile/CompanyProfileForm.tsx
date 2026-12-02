import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AtSign, BadgeCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, CardHeader, Spinner } from '@/components/ui/display'
import { AvatarUpload } from '@/components/ui/ImageUpload'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { COMPANY_ACTIVITIES, COMPANY_SIZES, COUNTRIES } from '@/constants/options'
import { useAuth } from '@/features/auth/AuthProvider'
import { UsernameHint } from '@/features/developer-profile/steps/PersonalStep'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useUsernameAvailability } from '@/hooks/useUsernameAvailability'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { companySchema, type CompanyInput, type CompanyOutput } from '@/schemas/company'
import { companyService } from '@/services/company.service'
import { profileService } from '@/services/profile.service'
import type { CompanyProfileRow, Enums } from '@/types/database'

/**
 * Анкета компании / клиента. Используется в онбординге и в кабинете.
 * Обязательные: название, username, тип деятельности, страна. Остальное — можно заполнить позже.
 */
export function CompanyProfileForm({ submitLabel, onSaved }: { submitLabel: string; onSaved: () => Promise<void> | void }) {
  const { t } = useI18n()
  const { user, profile, refreshProfile } = useAuth()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [company, setCompany] = useState<CompanyProfileRow | null>(null)
  const [error, setError] = useState<string | null>(null)
  const userId = user!.id

  useEffect(() => {
    companyService.getProfile(userId).then(setCompany).catch((e) => setError(getErrorMessage(e)))
  }, [userId])

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!company || !profile) return <Spinner />

  return (
    <CompanyFormInner
      key={company.updated_at}
      company={company}
      submitLabel={submitLabel}
      pending={pending}
      onAvatar={async (url) => {
        await profileService.updateProfile(userId, { avatar_url: url })
        await refreshProfile()
      }}
      onSubmit={(v) =>
        run(async () => {
          try {
            await profileService.updateProfile(userId, {
              username: v.username,
              country: v.country,
              city: v.city,
              display_name: v.name.slice(0, 80),
            })
            const updated = await companyService.updateProfile(userId, {
              name: v.name,
              activity_type: v.activity_type as Enums<'company_activity'>,
              short_description: v.short_description,
              website: v.website,
              contact_email: v.contact_email,
              phone: v.phone,
              telegram: v.telegram,
              contact_person_name: v.contact_person_name,
              contact_person_position: v.contact_person_position,
              company_size: v.company_size as Enums<'company_size'> | null,
              industry: v.industry,
            })
            setCompany(updated)
            await refreshProfile()
            await onSaved()
          } catch (e) {
            toast.error(getErrorMessage(e))
          }
        })
      }
      t={t}
    />
  )
}

function CompanyFormInner({
  company,
  submitLabel,
  pending,
  onSubmit,
  onAvatar,
  t,
}: {
  company: CompanyProfileRow
  submitLabel: string
  pending: boolean
  onSubmit: (v: CompanyOutput) => void
  onAvatar: (url: string | null) => Promise<void>
  t: ReturnType<typeof useI18n>['t']
}) {
  const { profile, user } = useAuth()
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<CompanyInput, unknown, CompanyOutput>({
    resolver: zodResolver(companySchema),
    mode: 'onTouched',
    defaultValues: {
      name: company.name ?? '',
      username: profile?.username ?? '',
      activity_type: company.activity_type ?? ('' as never),
      short_description: company.short_description ?? '',
      country: profile?.country ?? '',
      city: profile?.city ?? '',
      website: company.website ?? '',
      contact_email: company.contact_email ?? user?.email ?? '',
      phone: company.phone ?? '',
      telegram: company.telegram ?? '',
      contact_person_name: company.contact_person_name ?? [profile?.first_name, profile?.last_name].filter(Boolean).join(' '),
      contact_person_position: company.contact_person_position ?? '',
      company_size: company.company_size ?? '',
      industry: company.industry ?? '',
    },
  })
  const usernameValue = useWatch({ control, name: 'username' }) ?? ''
  const usernameStatus = useUsernameAvailability(usernameValue, profile?.username)

  const submit = handleSubmit((v) => {
    if (usernameStatus === 'taken') {
      setError('username', { message: 'Этот username уже занят' })
      return
    }
    onSubmit(v)
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card>
        <CardHeader
          title="Основная информация"
          description="Обязательные поля отмечены звёздочкой"
          action={
            company.is_verified ? (
              <Badge tone="success">
                <BadgeCheck className="size-3.5" /> Подтверждённая компания
              </Badge>
            ) : (
              <Badge>Не подтверждена</Badge>
            )
          }
        />
        <div className="space-y-5 p-5 sm:p-6">
          <Field label="Логотип или аватар">
            <AvatarUpload userId={user!.id} value={profile?.avatar_url ?? null} name={company.name} onChange={onAvatar} square />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Название компании или имя клиента" htmlFor="name" error={errors.name?.message} required>
              <Input id="name" aria-invalid={!!errors.name} {...register('name')} />
            </Field>
            <Field label="Username" htmlFor="username" error={errors.username?.message} required hint={<UsernameHint status={usernameStatus} />}>
              <Input id="username" leftIcon={<AtSign className="size-4" />} autoCapitalize="none" aria-invalid={!!errors.username} {...register('username')} />
            </Field>
            <Field label="Тип деятельности" htmlFor="activity_type" error={errors.activity_type?.message} required>
              <Select id="activity_type" aria-invalid={!!errors.activity_type} {...register('activity_type')}>
                <option value="">Выберите…</option>
                {COMPANY_ACTIVITIES.map((a) => (
                  <option key={a} value={a}>
                    {t.options.companyActivity[a]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Сфера деятельности" htmlFor="industry" error={errors.industry?.message}>
              <Input id="industry" placeholder="Например: общепит, e-commerce, финтех" {...register('industry')} />
            </Field>
            <Field label="Страна" htmlFor="country" error={errors.country?.message} required>
              <Select id="country" aria-invalid={!!errors.country} {...register('country')}>
                <option value="">Выберите…</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Город" htmlFor="city" error={errors.city?.message}>
              <Input id="city" {...register('city')} />
            </Field>
            <Field label="Размер компании" htmlFor="company_size" error={errors.company_size?.message}>
              <Select id="company_size" {...register('company_size')}>
                <option value="">Не указан</option>
                {COMPANY_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {t.options.companySize[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Сайт" htmlFor="website" error={errors.website?.message}>
              <Input id="website" type="url" placeholder="https://" {...register('website')} />
            </Field>
          </div>
          <Field label="Краткое описание" htmlFor="short_description" error={errors.short_description?.message} hint="Чем занимаетесь и какие специалисты вам могут понадобиться">
            <Textarea id="short_description" rows={4} maxLength={1000} {...register('short_description')} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Контакты" description="Видимость контактов настраивается в разделе «Приватность»" />
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <Field label="Email" htmlFor="contact_email" error={errors.contact_email?.message}>
            <Input id="contact_email" type="email" {...register('contact_email')} />
          </Field>
          <Field label="Телефон" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" type="tel" placeholder="+996 555 123 456" {...register('phone')} />
          </Field>
          <Field label="Telegram" htmlFor="telegram" error={errors.telegram?.message}>
            <Input id="telegram" placeholder="@username" {...register('telegram')} />
          </Field>
          <div className="hidden sm:block" />
          <Field label="Имя контактного лица" htmlFor="contact_person_name" error={errors.contact_person_name?.message}>
            <Input id="contact_person_name" {...register('contact_person_name')} />
          </Field>
          <Field label="Должность контактного лица" htmlFor="contact_person_position" error={errors.contact_person_position?.message}>
            <Input id="contact_person_position" {...register('contact_person_position')} />
          </Field>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
