import { useMemo } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AtSign, CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import { AvatarUpload } from '@/components/ui/ImageUpload'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { COUNTRIES, LANGUAGES, getTimezones } from '@/constants/options'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useUsernameAvailability } from '@/hooks/useUsernameAvailability'
import { getErrorMessage } from '@/lib/errors'
import { personalSchema, type PersonalInput, type PersonalOutput } from '@/schemas/developer'
import { developerService } from '@/services/developer.service'
import { profileService } from '@/services/profile.service'
import { useStep } from '../context'
import { StepActions } from '../StepActions'
import { submitterWantsNext } from '../submitter'

export function UsernameHint({ status }: { status: ReturnType<typeof useUsernameAvailability> }) {
  if (status === 'checking')
    return (
      <span className="inline-flex items-center gap-1 text-muted">
        <LoaderCircle className="size-3.5 animate-spin" /> Проверяем…
      </span>
    )
  if (status === 'available')
    return (
      <span className="inline-flex items-center gap-1 text-success">
        <CircleCheck className="size-3.5" /> Username свободен
      </span>
    )
  if (status === 'taken')
    return (
      <span className="inline-flex items-center gap-1 text-danger">
        <CircleX className="size-3.5" /> Username уже занят
      </span>
    )
  return <span>Адрес публичного профиля: /u/username</span>
}

export function PersonalStep() {
  const { profile, dev, userId, reload, complete } = useStep()
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const timezones = useMemo(() => getTimezones(), [])

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<PersonalInput, unknown, PersonalOutput>({
    resolver: zodResolver(personalSchema),
    mode: 'onTouched',
    defaultValues: {
      first_name: profile.first_name ?? '',
      last_name: profile.last_name ?? '',
      display_name: profile.display_name ?? [profile.first_name, profile.last_name].filter(Boolean).join(' '),
      username: profile.username ?? '',
      country: profile.country ?? '',
      city: profile.city ?? '',
      timezone: profile.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
      languages: dev.languages ?? [],
      headline: dev.headline ?? '',
      short_bio: dev.short_bio ?? '',
      about: dev.about ?? '',
    },
  })

  const usernameValue = useWatch({ control, name: 'username' }) ?? ''
  const usernameStatus = useUsernameAvailability(usernameValue, profile.username)

  const onSubmit = handleSubmit((v, e) =>
    run(async () => {
      if (usernameStatus === 'taken') {
        setError('username', { message: 'Этот username уже занят' })
        return
      }
      try {
        await profileService.updateProfile(userId, {
          first_name: v.first_name,
          last_name: v.last_name,
          display_name: v.display_name,
          username: v.username,
          country: v.country,
          city: v.city,
          timezone: v.timezone,
        })
        await developerService.updateProfile(userId, {
          languages: v.languages,
          headline: v.headline,
          short_bio: v.short_bio,
          about: v.about,
        })
        await reload()
        await complete(submitterWantsNext(e))
      } catch (err) {
        const msg = getErrorMessage(err)
        if (/username/i.test(msg)) setError('username', { message: msg })
        toast.error(msg)
      }
    }),
  )

  return (
    <>
      <form id="step-form" onSubmit={onSubmit} noValidate className="space-y-6">
        <Field label="Аватар">
          <AvatarUpload
            userId={userId}
            value={profile.avatar_url}
            name={profile.display_name}
            onChange={async (url) => {
              await profileService.updateProfile(userId, { avatar_url: url })
              await reload()
            }}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Имя" htmlFor="first_name" error={errors.first_name?.message} required>
            <Input id="first_name" autoComplete="given-name" aria-invalid={!!errors.first_name} {...register('first_name')} />
          </Field>
          <Field label="Фамилия" htmlFor="last_name" error={errors.last_name?.message} required>
            <Input id="last_name" autoComplete="family-name" aria-invalid={!!errors.last_name} {...register('last_name')} />
          </Field>
          <Field label="Отображаемое имя" htmlFor="display_name" error={errors.display_name?.message} required hint="Так вас увидят другие пользователи">
            <Input id="display_name" aria-invalid={!!errors.display_name} {...register('display_name')} />
          </Field>
          <Field
            label="Username"
            htmlFor="username"
            error={errors.username?.message}
            required
            hint={<UsernameHint status={usernameStatus} />}
          >
            <Input
              id="username"
              leftIcon={<AtSign className="size-4" />}
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!errors.username || usernameStatus === 'taken'}
              {...register('username')}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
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
            <Input id="city" autoComplete="address-level2" {...register('city')} />
          </Field>
          <Field label="Часовой пояс" htmlFor="timezone" error={errors.timezone?.message}>
            <Select id="timezone" {...register('timezone')}>
              <option value="">Не указан</option>
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Языки общения" htmlFor="languages" error={errors.languages?.message} hint="Введите язык и нажмите Enter">
          <Controller
            control={control}
            name="languages"
            render={({ field }) => (
              <TagInput id="languages" value={field.value} onChange={field.onChange} suggestions={LANGUAGES} max={20} maxLength={40} placeholder="Русский, Английский…" />
            )}
          />
        </Field>

        <Field label="Профессиональный заголовок" htmlFor="headline" error={errors.headline?.message} required hint="Например: Frontend-разработчик (React, TypeScript)">
          <Input id="headline" maxLength={120} aria-invalid={!!errors.headline} {...register('headline')} />
        </Field>
        <Field label="Краткое описание" htmlFor="short_bio" error={errors.short_bio?.message} hint="1–2 предложения, до 300 символов">
          <Textarea id="short_bio" rows={2} maxLength={300} {...register('short_bio')} />
        </Field>
        <Field label="Подробно о себе" htmlFor="about" error={errors.about?.message} hint="Опыт, интересы, чем можете быть полезны — до 5000 символов">
          <Textarea id="about" rows={6} maxLength={5000} {...register('about')} />
        </Field>
      </form>
      <StepActions formId="step-form" pending={pending} />
    </>
  )
}
