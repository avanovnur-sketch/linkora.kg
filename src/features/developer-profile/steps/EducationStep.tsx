import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, GraduationCap } from 'lucide-react'
import { Badge } from '@/components/ui/display'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { EDUCATION_KINDS, EDUCATION_STATUSES } from '@/constants/options'
import { useI18n } from '@/i18n'
import { educationSchema, type EducationInput } from '@/schemas/developer'
import type { EducationRow } from '@/types/database'
import { formatPeriod } from '@/utils/format'
import { useStep } from '../context'
import { CrudSection, FormFooter, type CrudFormProps, type CrudPayload } from '../CrudSection'
import { StepActions } from '../StepActions'

function EducationForm({ initial, pending, onSubmit, onCancel }: CrudFormProps<'education'>) {
  const { t } = useI18n()
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<EducationInput, unknown, CrudPayload<'education'>>({
    resolver: zodResolver(educationSchema) as never,
    defaultValues: {
      kind: initial?.kind ?? 'higher',
      institution: initial?.institution ?? '',
      specialization: initial?.specialization ?? '',
      degree_level: initial?.degree_level ?? '',
      start_date: initial?.start_date ?? '',
      end_date: initial?.end_date ?? '',
      status: initial?.status ?? 'completed',
      description: initial?.description ?? '',
      verification_url: initial?.verification_url ?? '',
    },
  })
  const kind = useWatch({ control, name: 'kind' })
  const isCourse = kind === 'online_course' || kind === 'it_school'

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v).catch(() => undefined))} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Тип" htmlFor="kind">
          <Select id="kind" {...register('kind')}>
            {EDUCATION_KINDS.map((k) => (
              <option key={k} value={k}>
                {t.options.educationKind[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Статус" htmlFor="status">
          <Select id="status" {...register('status')}>
            {EDUCATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.options.educationStatus[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={isCourse ? 'Название курса или школы' : 'Учебное заведение'} htmlFor="institution" error={errors.institution?.message} required>
        <Input id="institution" aria-invalid={!!errors.institution} {...register('institution')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={isCourse ? 'Направление / программа' : 'Специальность'} htmlFor="specialization" error={errors.specialization?.message}>
          <Input id="specialization" {...register('specialization')} />
        </Field>
        <Field label="Уровень образования" htmlFor="degree_level" error={errors.degree_level?.message}>
          <Input id="degree_level" placeholder="Бакалавр, магистр, сертификат…" {...register('degree_level')} />
        </Field>
        <Field label="Дата начала" htmlFor="start_date" error={errors.start_date?.message}>
          <Input id="start_date" type="date" {...register('start_date')} />
        </Field>
        <Field label="Дата окончания" htmlFor="end_date" error={errors.end_date?.message} hint="Для текущего обучения — ожидаемая дата">
          <Input id="end_date" type="date" {...register('end_date')} />
        </Field>
      </div>
      <Field label="Ссылка на подтверждение" htmlFor="verification_url" error={errors.verification_url?.message} hint="Диплом, сертификат курса, страница выпускника">
        <Input id="verification_url" type="url" placeholder="https://" {...register('verification_url')} />
      </Field>
      <Field label="Описание" htmlFor="description" error={errors.description?.message}>
        <Textarea id="description" rows={3} {...register('description')} />
      </Field>
      <FormFooter pending={pending} onCancel={onCancel} />
    </form>
  )
}

export function EducationItem({ item }: { item: Pick<EducationRow, 'kind' | 'institution' | 'specialization' | 'degree_level' | 'start_date' | 'end_date' | 'status' | 'verification_url'> }) {
  const { t } = useI18n()
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{item.institution}</p>
        <Badge>{t.options.educationKind[item.kind]}</Badge>
        {item.status === 'studying' && <Badge tone="primary">{t.options.educationStatus.studying}</Badge>}
      </div>
      <p className="mt-0.5 text-[13px] text-muted">{[item.specialization, item.degree_level].filter(Boolean).join(' · ')}</p>
      <p className="mt-0.5 text-[12.5px] text-subtle">{formatPeriod(item.start_date, item.end_date)}</p>
      {item.verification_url && (
        <a href={item.verification_url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-primary hover:underline">
          Подтверждение <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  )
}

export function EducationStep() {
  const { userId } = useStep()
  return (
    <div className="space-y-6">
      <CrudSection
        table="education"
        userId={userId}
        description="Вузы, колледжи, онлайн-курсы, IT-школы. Можно добавить несколько записей."
        addLabel="Добавить образование"
        emptyTitle="Образование не добавлено"
        emptyIcon={<GraduationCap className="size-5" />}
        Form={EducationForm}
        renderItem={(item) => <EducationItem item={item} />}
      />
      <StepActions />
    </div>
  )
}
