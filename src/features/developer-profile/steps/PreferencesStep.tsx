import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ChipGroup, OptionCards } from '@/components/ui/ChipGroup'
import { Checkbox, Field, Input, Select } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { CURRENCIES, WORK_FORMATS, WORK_STATUSES, type WorkFormat, type WorkStatus } from '@/constants/options'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { preferencesSchema, type PreferencesInput } from '@/schemas/developer'
import { developerService } from '@/services/developer.service'
import { useStep } from '../context'
import { StepActions } from '../StepActions'
import { submitterWantsNext } from '../submitter'

type PreferencesOutput = {
  work_statuses: WorkStatus[]
  desired_position: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: (typeof CURRENCIES)[number]
  work_formats: WorkFormat[]
  open_to_relocation: boolean
  available_from: string | null
}

export function PreferencesStep() {
  const { t } = useI18n()
  const { dev, userId, reload, complete } = useStep()
  const toast = useToast()
  const { run, pending } = useSubmitLock()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PreferencesInput, unknown, PreferencesOutput>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      work_statuses: dev.work_statuses as WorkStatus[],
      desired_position: dev.desired_position ?? '',
      salary_min: dev.salary_min?.toString() ?? '',
      salary_max: dev.salary_max?.toString() ?? '',
      salary_currency: (CURRENCIES as readonly string[]).includes(dev.salary_currency)
        ? (dev.salary_currency as PreferencesOutput['salary_currency'])
        : 'USD',
      work_formats: dev.work_formats as WorkFormat[],
      open_to_relocation: dev.open_to_relocation,
      available_from: dev.available_from ?? '',
    },
  })

  const onSubmit = handleSubmit((v, e) =>
    run(async () => {
      try {
        await developerService.updateProfile(userId, v)
        await reload()
        await complete(submitterWantsNext(e))
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    }),
  )

  return (
    <>
      <form id="step-form" onSubmit={onSubmit} noValidate className="space-y-7">
        <div>
          <p className="mb-3 text-[13px] font-medium">
            Что вы ищете? <span className="text-danger">*</span>
          </p>
          <Controller
            control={control}
            name="work_statuses"
            render={({ field }) => (
              <OptionCards
                value={field.value}
                onChange={(next) => {
                  // «Сейчас не ищу работу» исключает остальные статусы поиска
                  const added = next.find((x) => !field.value.includes(x))
                  if (added === 'not_looking') field.onChange(['not_looking'])
                  else field.onChange(next.filter((x) => x !== 'not_looking'))
                }}
                options={WORK_STATUSES.map((s) => ({ value: s, label: t.options.workStatus[s] }))}
              />
            )}
          />
          {errors.work_statuses && <p className="mt-2 text-[12.5px] text-danger">{errors.work_statuses.message}</p>}
        </div>

        <Field label="Желаемая должность" htmlFor="desired_position" error={errors.desired_position?.message}>
          <Input id="desired_position" placeholder="Junior Frontend Developer" {...register('desired_position')} />
        </Field>

        <div>
          <p className="mb-1.5 text-[13px] font-medium">Зарплатные ожидания в месяц</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_140px]">
            <Field error={errors.salary_min?.message}>
              <Input inputMode="numeric" placeholder="от" aria-label="Минимум" {...register('salary_min')} />
            </Field>
            <Field error={errors.salary_max?.message}>
              <Input inputMode="numeric" placeholder="до" aria-label="Максимум" {...register('salary_max')} />
            </Field>
            <Select aria-label="Валюта" {...register('salary_currency')}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <p className="mt-1.5 text-[12.5px] text-muted">По умолчанию видно только вам — настраивается в разделе «Приватность».</p>
        </div>

        <Field label="Формат работы">
          <Controller
            control={control}
            name="work_formats"
            render={({ field }) => (
              <ChipGroup value={field.value} onChange={field.onChange} options={WORK_FORMATS.map((f) => ({ value: f, label: t.options.workFormat[f] }))} />
            )}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Готов приступить с" htmlFor="available_from" error={errors.available_from?.message}>
            <Input id="available_from" type="date" {...register('available_from')} />
          </Field>
          <div className="flex items-end pb-2.5">
            <Checkbox label="Рассматриваю переезд" {...register('open_to_relocation')} />
          </div>
        </div>
      </form>
      <StepActions formId="step-form" pending={pending} />
    </>
  )
}
