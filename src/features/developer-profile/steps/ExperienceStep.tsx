import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Briefcase } from 'lucide-react'
import { Badge } from '@/components/ui/display'
import { Checkbox, Field, Input, Select, Switch, Textarea } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { EXPERIENCE_TYPES } from '@/constants/options'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { experienceSchema, type ExperienceInput } from '@/schemas/developer'
import { developerService } from '@/services/developer.service'
import type { WorkExperienceRow } from '@/types/database'
import { formatPeriod } from '@/utils/format'
import { useStep } from '../context'
import { CrudSection, FormFooter, type CrudFormProps, type CrudPayload } from '../CrudSection'
import { StepActions } from '../StepActions'

function ExperienceForm({ initial, pending, onSubmit, onCancel }: CrudFormProps<'work_experience'>) {
  const { t } = useI18n()
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<ExperienceInput, unknown, CrudPayload<'work_experience'>>({
    resolver: zodResolver(experienceSchema) as never,
    defaultValues: {
      experience_type: initial?.experience_type ?? 'commercial',
      company: initial?.company ?? '',
      position: initial?.position ?? '',
      description: initial?.description ?? '',
      technologies: initial?.technologies ?? [],
      start_date: initial?.start_date ?? '',
      end_date: initial?.end_date ?? '',
      is_current: initial?.is_current ?? false,
      achievements: initial?.achievements ?? '',
    },
  })
  const isCurrent = useWatch({ control, name: 'is_current' })

  return (
    <form
      onSubmit={handleSubmit((v) => onSubmit({ ...v, end_date: v.is_current ? null : v.end_date }).catch(() => undefined))}
      noValidate
      className="space-y-4"
    >
      <Field label="Тип опыта" htmlFor="experience_type">
        <Select id="experience_type" {...register('experience_type')}>
          {EXPERIENCE_TYPES.map((k) => (
            <option key={k} value={k}>
              {t.options.experienceType[k]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Компания / проект" htmlFor="company" error={errors.company?.message}>
          <Input id="company" {...register('company')} />
        </Field>
        <Field label="Должность / роль" htmlFor="position" error={errors.position?.message} required>
          <Input id="position" aria-invalid={!!errors.position} {...register('position')} />
        </Field>
        <Field label="Дата начала" htmlFor="start_date" error={errors.start_date?.message} required>
          <Input id="start_date" type="date" aria-invalid={!!errors.start_date} {...register('start_date')} />
        </Field>
        <Field label="Дата окончания" htmlFor="end_date" error={errors.end_date?.message}>
          <Input id="end_date" type="date" disabled={isCurrent} {...register('end_date')} />
        </Field>
      </div>
      <Checkbox
        label="Работаю здесь сейчас"
        {...register('is_current', {
          onChange: (e) => e.target.checked && setValue('end_date', ''),
        })}
      />
      <Field label="Обязанности" htmlFor="description" error={errors.description?.message}>
        <Textarea id="description" rows={4} {...register('description')} />
      </Field>
      <Field label="Используемые технологии" htmlFor="technologies" hint="Enter — добавить">
        <Controller control={control} name="technologies" render={({ field }) => <TagInput id="technologies" value={field.value} onChange={field.onChange} placeholder="React, Node.js…" />} />
      </Field>
      <Field label="Достижения" htmlFor="achievements" error={errors.achievements?.message}>
        <Textarea id="achievements" rows={3} placeholder="Что удалось улучшить, запустить, автоматизировать" {...register('achievements')} />
      </Field>
      <FormFooter pending={pending} onCancel={onCancel} />
    </form>
  )
}

export function ExperienceItem({
  item,
}: {
  item: Pick<WorkExperienceRow, 'experience_type' | 'company' | 'position' | 'start_date' | 'end_date' | 'is_current' | 'technologies' | 'description'>
}) {
  const { t } = useI18n()
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{item.position}</p>
        <Badge>{t.options.experienceType[item.experience_type]}</Badge>
        {item.is_current && <Badge tone="success">Сейчас</Badge>}
      </div>
      {item.company && <p className="mt-0.5 text-[13px] text-muted">{item.company}</p>}
      <p className="mt-0.5 text-[12.5px] text-subtle">{formatPeriod(item.start_date, item.end_date, item.is_current)}</p>
      {item.technologies?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.technologies.map((tech) => (
            <span key={tech} className="rounded-md bg-surface-2 px-2 py-0.5 text-[12px] text-muted">
              {tech}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function ExperienceStep() {
  const { userId, dev, reload } = useStep()
  const toast = useToast()
  const [noCommercial, setNoCommercial] = useState(dev.no_commercial_experience)

  const toggle = async (v: boolean) => {
    setNoCommercial(v)
    try {
      await developerService.updateProfile(userId, { no_commercial_experience: v })
      await reload()
    } catch (e) {
      setNoCommercial(!v)
      toast.error(getErrorMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-bg/60 p-4">
        <Switch
          checked={noCommercial}
          onChange={toggle}
          label="Коммерческого опыта пока нет"
          description="Это нормально! Добавьте стажировки, учебные, личные или open-source проекты — они тоже показывают ваши навыки."
        />
      </div>
      <CrudSection
        table="work_experience"
        userId={userId}
        description="Коммерческий опыт, фриланс, стажировки, учебные, личные и Open Source проекты."
        addLabel="Добавить опыт"
        emptyTitle="Опыт ещё не добавлен"
        emptyIcon={<Briefcase className="size-5" />}
        Form={ExperienceForm}
        renderItem={(item) => <ExperienceItem item={item} />}
      />
      <StepActions />
    </div>
  )
}
