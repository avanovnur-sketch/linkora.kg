import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { OptionCards } from '@/components/ui/ChipGroup'
import { Field, Input } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { SPECIALIZATIONS, type Specialization } from '@/constants/options'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { specializationSchema, type SpecializationInput } from '@/schemas/developer'
import { developerService } from '@/services/developer.service'
import { useStep } from '../context'
import { StepActions } from '../StepActions'
import { submitterWantsNext } from '../submitter'

export function SpecializationStep() {
  const { t } = useI18n()
  const { dev, userId, reload, complete } = useStep()
  const toast = useToast()
  const { run, pending } = useSubmitLock()

  const {
    handleSubmit,
    control,
    register,
    formState: { errors },
  } = useForm<SpecializationInput, unknown, { specializations: Specialization[]; other_specialization: string | null }>({
    resolver: zodResolver(specializationSchema),
    defaultValues: {
      specializations: (dev.specializations ?? []) as Specialization[],
      other_specialization: dev.other_specialization ?? '',
    },
  })

  const onSubmit = handleSubmit((v, e) =>
    run(async () => {
      try {
        await developerService.updateProfile(userId, {
          specializations: v.specializations,
          other_specialization: v.specializations.includes('other') ? v.other_specialization : null,
        })
        await reload()
        await complete(submitterWantsNext(e))
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    }),
  )

  const selected = useWatch({ control, name: 'specializations' })

  return (
    <>
      <form id="step-form" onSubmit={onSubmit} noValidate className="space-y-5">
        <p className="text-sm text-muted">Выберите одно или несколько направлений, в которых вы работаете или хотите развиваться.</p>
        <Controller
          control={control}
          name="specializations"
          render={({ field }) => (
            <OptionCards
              columns={3}
              value={field.value}
              onChange={field.onChange}
              options={SPECIALIZATIONS.map((s) => ({ value: s, label: t.options.specializations[s] }))}
            />
          )}
        />
        {errors.specializations && <p className="text-[12.5px] text-danger">{errors.specializations.message}</p>}
        {selected.includes('other') && (
          <Field label="Уточните направление" htmlFor="other" error={errors.other_specialization?.message} required>
            <Input id="other" maxLength={100} placeholder="Например: GameDev, Embedded, 1С" {...register('other_specialization')} />
          </Field>
        )}
      </form>
      <StepActions formId="step-form" pending={pending} />
    </>
  )
}
