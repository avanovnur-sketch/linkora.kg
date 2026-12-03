import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Briefcase } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { EMPLOYMENT_LABELS, EMPLOYMENT_TYPES, EXPERIENCE_LABELS, EXPERIENCE_LEVELS } from '@/constants/jobs'
import { COUNTRIES, CURRENCIES, SPECIALIZATIONS, WORK_FORMATS } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { JobStatusBadge } from '@/features/jobs/StatusBadges'
import { useSkillSuggestions } from '@/features/jobs/useSkillSuggestions'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobSchema, type JobFormInput, type JobFormOutput } from '@/schemas/job'
import { jobsService } from '@/services/jobs.service'
import type { Enums, JobRow } from '@/types/database'

/** Создание (/jobs/new) и редактирование (/jobs/:id/edit) вакансии */
export default function JobEditorPage() {
  const { id } = useParams()
  const query = useQuery({
    queryKey: queryKeys.myJobForEdit(id ?? 'new'),
    queryFn: () => jobsService.getMine(id!),
    enabled: !!id,
  })

  if (!id) return <JobEditor job={null} />
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  if (!query.data) {
    return (
      <EmptyState
        icon={<Briefcase className="size-5" />}
        title="Вакансия не найдена"
        description="Редактировать можно только свои вакансии."
        action={
          <Link to={ROUTES.jobsMy}>
            <Button variant="outline" size="sm">
              Мои вакансии
            </Button>
          </Link>
        }
      />
    )
  }
  return <JobEditor key={query.data.updated_at} job={query.data} />
}

function JobEditor({ job }: { job: JobRow | null }) {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const suggestions = useSkillSuggestions()
  const { run, pending } = useSubmitLock()
  const [intent, setIntent] = useState<Enums<'job_status'> | null>(null)

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<JobFormInput, unknown, JobFormOutput>({
    resolver: zodResolver(jobSchema),
    mode: 'onTouched',
    defaultValues: {
      title: job?.title ?? '',
      specialization: job?.specialization ?? '',
      employment_type: job?.employment_type ?? 'full_time',
      experience_level: job?.experience_level ?? 'junior',
      work_format: job?.work_format ?? 'office',
      country: job?.country ?? profile?.country ?? '',
      city: job?.city ?? profile?.city ?? '',
      salary_min: job?.salary_min?.toString() ?? '',
      salary_max: job?.salary_max?.toString() ?? '',
      salary_currency: (job?.salary_currency as JobFormInput['salary_currency']) ?? 'KGS',
      skills: job?.skills ?? [],
      description: job?.description ?? '',
      responsibilities: job?.responsibilities ?? '',
      requirements: job?.requirements ?? '',
      conditions: job?.conditions ?? '',
    },
  })
  const format = useWatch({ control, name: 'work_format' })
  const description = useWatch({ control, name: 'description' }) ?? ''

  const save = (status: Enums<'job_status'>) =>
    handleSubmit((v) =>
      run(async () => {
        setIntent(status)
        try {
          const input = { ...v, specialization: v.specialization, status }
          let id = job?.id
          if (job) await jobsService.update(job.id, input)
          else id = (await jobsService.create(user!.id, input)).id
          await queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })
          toast.success(
            status === 'published' && job?.status !== 'published'
              ? 'Вакансия опубликована'
              : status === 'draft'
                ? 'Черновик сохранён'
                : 'Изменения сохранены',
          )
          navigate(status === 'draft' ? ROUTES.jobsMy : ROUTES.jobDetail(id!), { replace: true })
        } catch (e) {
          setError('root', { message: getErrorMessage(e) })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } finally {
          setIntent(null)
        }
      }),
    )()

  const current = job?.status ?? 'draft'

  return (
    <>
      <Link to={ROUTES.jobsMy} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Мои вакансии
      </Link>
      <PageHeader
        title={job ? 'Редактирование вакансии' : 'Новая вакансия'}
        description={job ? undefined : 'Чем подробнее описание, тем точнее отклики.'}
        action={job ? <JobStatusBadge status={job.status} /> : undefined}
      />

      <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-6">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}

        <Card>
          <CardHeader title="Основное" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Должность" htmlFor="title" required error={errors.title?.message} className="sm:col-span-2">
              <Input id="title" maxLength={120} placeholder="Frontend-разработчик (React)" {...register('title')} />
            </Field>
            <Field label="Специализация" htmlFor="specialization" optional>
              <Select id="specialization" {...register('specialization')}>
                <option value="">Не указана</option>
                {SPECIALIZATIONS.map((s) => (
                  <option key={s} value={s}>
                    {t.options.specializations[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Опыт" htmlFor="experience_level" required>
              <Select id="experience_level" {...register('experience_level')}>
                {EXPERIENCE_LEVELS.map((v) => (
                  <option key={v} value={v}>
                    {EXPERIENCE_LABELS[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Занятость" htmlFor="employment_type" required>
              <Select id="employment_type" {...register('employment_type')}>
                {EMPLOYMENT_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {EMPLOYMENT_LABELS[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Формат работы" htmlFor="work_format" required>
              <Select id="work_format" {...register('work_format')}>
                {WORK_FORMATS.map((v) => (
                  <option key={v} value={v}>
                    {t.options.workFormat[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Страна" htmlFor="country" optional={format === 'remote'} error={errors.country?.message}>
              <Select id="country" {...register('country')}>
                <option value="">Не указана</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Город"
              htmlFor="city"
              required={format !== 'remote'}
              optional={format === 'remote'}
              error={errors.city?.message}
            >
              <Input id="city" maxLength={80} placeholder="Бишкек" {...register('city')} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Зарплата" description="Вакансии с зарплатой получают больше откликов. Можно оставить пустым." />
          <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
            <Field label="От" htmlFor="salary_min" error={errors.salary_min?.message}>
              <Input id="salary_min" inputMode="numeric" maxLength={12} placeholder="60 000" {...register('salary_min')} />
            </Field>
            <Field label="До" htmlFor="salary_max" error={errors.salary_max?.message}>
              <Input id="salary_max" inputMode="numeric" maxLength={12} placeholder="120 000" {...register('salary_max')} />
            </Field>
            <Field label="Валюта" htmlFor="salary_currency">
              <Select id="salary_currency" {...register('salary_currency')}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Описание" />
          <div className="space-y-4 p-5 sm:p-6">
            <Field
              label="О вакансии"
              htmlFor="description"
              required
              error={errors.description?.message}
              hint={`${description.length} / 10 000 · Чем занимается команда, какой продукт, чего ждёте от кандидата`}
            >
              <Textarea id="description" rows={7} maxLength={10000} {...register('description')} />
            </Field>
            <Field label="Обязанности" htmlFor="responsibilities" optional error={errors.responsibilities?.message}>
              <Textarea id="responsibilities" rows={5} maxLength={5000} {...register('responsibilities')} />
            </Field>
            <Field label="Требования" htmlFor="requirements" optional error={errors.requirements?.message}>
              <Textarea id="requirements" rows={5} maxLength={5000} {...register('requirements')} />
            </Field>
            <Field label="Условия" htmlFor="conditions" optional error={errors.conditions?.message} hint="График, бонусы, обучение, оборудование">
              <Textarea id="conditions" rows={4} maxLength={5000} {...register('conditions')} />
            </Field>
            <Field label="Ключевые навыки" htmlFor="skills" optional error={errors.skills?.message} hint="Enter или запятая — добавить. До 30 навыков.">
              <Controller
                control={control}
                name="skills"
                render={({ field }) => (
                  <TagInput id="skills" value={field.value} onChange={field.onChange} max={30} suggestions={suggestions} placeholder="React, TypeScript…" />
                )}
              />
            </Field>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {current === 'draft' ? (
            <>
              <Button variant="outline" onClick={() => save('draft')} loading={pending && intent === 'draft'} disabled={pending}>
                Сохранить черновик
              </Button>
              <Button onClick={() => save('published')} loading={pending && intent === 'published'} disabled={pending}>
                Опубликовать
              </Button>
            </>
          ) : (
            <Button onClick={() => save(current)} loading={pending} disabled={pending}>
              Сохранить изменения
            </Button>
          )}
        </div>
      </form>
    </>
  )
}
