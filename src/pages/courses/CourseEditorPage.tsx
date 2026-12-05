import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Eye, GraduationCap, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { GalleryUpload } from '@/components/ui/ImageUpload'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import {
  COURSE_DIRECTIONS,
  COURSE_DIRECTION_LABELS,
  COURSE_FORMATS,
  COURSE_FORMAT_LABELS,
  COURSE_LANGUAGES,
  COURSE_LANGUAGE_LABELS,
  COURSE_LEVELS,
  COURSE_LEVEL_LABELS,
  COURSE_STATUS_LABELS,
} from '@/constants/courses'
import { CURRENCIES } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CurriculumBuilder } from '@/features/courses/CurriculumBuilder'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { courseSchema, type CourseFormInput, type CourseFormOutput } from '@/schemas/course'
import { coursesService } from '@/services/courses.service'
import { storageService } from '@/services/storage.service'
import type { CourseRow, Enums } from '@/types/database'

/** Создание (/courses/new) и редактирование (/courses/:id/edit) курса */
export default function CourseEditorPage() {
  const { id } = useParams()
  const query = useQuery({
    queryKey: queryKeys.courseForEdit(id ?? 'new'),
    queryFn: () => coursesService.getMine(id!),
    enabled: !!id,
  })

  if (!id) return <CourseEditor course={null} />
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  if (!query.data) {
    return (
      <EmptyState
        icon={<GraduationCap className="size-5" />}
        title="Курс не найден"
        description="Редактировать можно только свои курсы."
        action={
          <Link to={ROUTES.coursesTeaching}>
            <Button variant="outline" size="sm">
              Мои курсы
            </Button>
          </Link>
        }
      />
    )
  }
  return <CourseEditor key={query.data.updated_at} course={query.data} />
}

/** Удаляем только обложки, загруженные в этой форме и не сохранённые в курсе */
function useSessionUploads(userId: string, known: string[]) {
  const knownRef = useRef(new Set(known))
  const uploadedRef = useRef(new Set<string>())
  const savedRef = useRef(false)

  useEffect(
    () => () => {
      if (savedRef.current) return
      for (const url of uploadedRef.current) void storageService.removeByUrl('portfolio', userId, url).catch(() => undefined)
    },
    [userId],
  )

  return {
    track: (urls: string[]) => urls.forEach((u) => !knownRef.current.has(u) && uploadedRef.current.add(u)),
    onSaved: (finalUrls: string[]) => {
      savedRef.current = true
      const keep = new Set(finalUrls)
      for (const url of uploadedRef.current) {
        if (!keep.has(url)) void storageService.removeByUrl('portfolio', userId, url).catch(() => undefined)
      }
    },
  }
}

function CourseEditor({ course }: { course: CourseRow | null }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [intent, setIntent] = useState<Enums<'listing_status'> | null>(null)
  const [cover, setCover] = useState<string[]>(course?.cover_url ? [course.cover_url] : [])
  const uploads = useSessionUploads(user!.id, cover)

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<CourseFormInput, unknown, CourseFormOutput>({
    resolver: zodResolver(courseSchema),
    mode: 'onTouched',
    defaultValues: {
      title: course?.title ?? '',
      summary: course?.summary ?? '',
      description: course?.description ?? '',
      direction: (course?.direction as CourseFormInput['direction']) ?? ('' as CourseFormInput['direction']),
      level: course?.level ?? 'beginner',
      format: course?.format ?? 'online',
      city: course?.city ?? '',
      schedule: course?.schedule ?? '',
      language: (course?.language as CourseFormInput['language']) ?? 'ru',
      what_you_learn: course?.what_you_learn.join('\n') ?? '',
      requirements: course?.requirements ?? '',
      duration_hours: course?.duration_hours?.toString() ?? '',
      price: course?.price?.toString() ?? '0',
      currency: (course?.currency as CourseFormInput['currency']) ?? 'KGS',
    },
  })
  const format = useWatch({ control, name: 'format' })
  const summary = useWatch({ control, name: 'summary' }) ?? ''
  const description = useWatch({ control, name: 'description' }) ?? ''

  const save = (status: Enums<'listing_status'>) =>
    handleSubmit((v) =>
      run(async () => {
        setIntent(status)
        try {
          const input = {
            ...v,
            city: v.format === 'online' ? null : v.city,
            cover_url: cover[0] ?? null,
            status,
          }
          if (course) {
            await coursesService.update(course.id, input)
          } else {
            const { id } = await coursesService.create(user!.id, input)
            uploads.onSaved(cover)
            await queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })
            toast.success('Курс создан. Теперь соберите программу')
            navigate(ROUTES.courseEdit(id), { replace: true })
            return
          }
          uploads.onSaved(cover)
          await queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })
          if (status === 'published' && course.status !== 'published') {
            toast.success('Курс опубликован')
            navigate(ROUTES.courseDetail(course.id))
          } else {
            toast.success('Изменения сохранены')
          }
        } catch (e) {
          setError('root', { message: getErrorMessage(e) })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } finally {
          setIntent(null)
        }
      }),
    )()

  const current = course?.status ?? 'draft'

  return (
    <>
      <Link to={ROUTES.coursesTeaching} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Преподавание
      </Link>
      <PageHeader
        title={course ? 'Редактирование курса' : 'Новый курс'}
        description={
          course
            ? undefined
            : 'Сначала опишите курс и сохраните черновик — затем добавите модули и уроки. Студенты увидят ваше имя и аватар.'
        }
        action={
          course ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{COURSE_STATUS_LABELS[course.status]}</Badge>
              <Link to={ROUTES.courseDetail(course.id)}>
                <Button variant="outline" size="sm">
                  <Eye className="size-4" /> Как видят студенты
                </Button>
              </Link>
              {course.status !== 'draft' && (
                <Link to={ROUTES.courseStudents(course.id)}>
                  <Button variant="outline" size="sm">
                    <Users className="size-4" /> Студенты
                  </Button>
                </Link>
              )}
            </div>
          ) : undefined
        }
      />

      <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-6">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}

        <Card>
          <CardHeader title="О курсе" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Название" htmlFor="title" required error={errors.title?.message} className="sm:col-span-2">
              <Input id="title" maxLength={120} placeholder="Frontend-разработка с нуля" {...register('title')} />
            </Field>
            <Field label="Направление" htmlFor="direction" required error={errors.direction?.message}>
              <Select id="direction" {...register('direction')}>
                <option value="">Выберите…</option>
                {COURSE_DIRECTIONS.map((d) => (
                  <option key={d} value={d}>
                    {COURSE_DIRECTION_LABELS[d]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Уровень" htmlFor="level" required>
              <Select id="level" {...register('level')}>
                {COURSE_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {COURSE_LEVEL_LABELS[l]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Коротко"
              htmlFor="summary"
              required
              error={errors.summary?.message}
              hint={`${summary.length} / 300 · Показывается в каталоге`}
              className="sm:col-span-2"
            >
              <Textarea id="summary" rows={2} maxLength={300} {...register('summary')} />
            </Field>
            <Field
              label="Подробное описание"
              htmlFor="description"
              required
              error={errors.description?.message}
              hint={`${description.length} / 20 000 · Для кого курс, как проходит обучение, что будет в итоге`}
              className="sm:col-span-2"
            >
              <Textarea id="description" rows={8} maxLength={20000} {...register('description')} />
            </Field>
            <Field
              label="Чему научится студент"
              htmlFor="what_you_learn"
              optional
              error={errors.what_you_learn?.message}
              hint="Каждый пункт с новой строки, до 12 пунктов"
              className="sm:col-span-2"
            >
              <Textarea id="what_you_learn" rows={5} maxLength={3000} placeholder={'Верстать адаптивные страницы\nПисать на JavaScript\nСобирать приложения на React'} {...register('what_you_learn')} />
            </Field>
            <Field label="Что нужно знать заранее" htmlFor="requirements" optional error={errors.requirements?.message} className="sm:col-span-2">
              <Textarea id="requirements" rows={2} maxLength={2000} placeholder="Например: уверенно пользоваться компьютером" {...register('requirements')} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Обложка" description="Показывается в каталоге и на странице курса. Лучше всего — горизонтальное изображение 16:9." />
          <div className="p-5 sm:p-6">
            <GalleryUpload
              userId={user!.id}
              bucket="portfolio"
              value={cover}
              max={1}
              onChange={(urls) => {
                uploads.track(urls)
                setCover(urls)
              }}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Формат и стоимость" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Формат" htmlFor="format" required>
              <Select id="format" {...register('format')}>
                {COURSE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {COURSE_FORMAT_LABELS[f]}
                  </option>
                ))}
              </Select>
            </Field>
            {format !== 'online' ? (
              <Field label="Город" htmlFor="city" required error={errors.city?.message}>
                <Input id="city" maxLength={80} placeholder="Бишкек" {...register('city')} />
              </Field>
            ) : (
              <div className="hidden sm:block" />
            )}
            <Field label="Язык" htmlFor="language" required>
              <Select id="language" {...register('language')}>
                {COURSE_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {COURSE_LANGUAGE_LABELS[l]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Длительность, часов" htmlFor="duration_hours" optional error={errors.duration_hours?.message}>
              <Input id="duration_hours" inputMode="numeric" maxLength={4} {...register('duration_hours')} />
            </Field>
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <Field label="Цена" htmlFor="price" required error={errors.price?.message} hint="0 — бесплатный курс">
                <Input id="price" inputMode="numeric" maxLength={12} {...register('price')} />
              </Field>
              <Field label="Валюта" htmlFor="currency">
                <Select id="currency" {...register('currency')}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Расписание" htmlFor="schedule" optional error={errors.schedule?.message} hint="Например: вт и чт в 19:00, старт 15 января">
              <Textarea id="schedule" rows={2} maxLength={500} {...register('schedule')} />
            </Field>
            <p className="text-[12.5px] text-subtle sm:col-span-2">
              Онлайн-оплаты на платформе нет. На бесплатный курс студент записывается сразу, на платный — отправляет заявку: вы договариваетесь об оплате и открываете доступ.
            </p>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {current === 'draft' ? (
            <>
              <Button variant={course ? 'outline' : 'primary'} onClick={() => save('draft')} loading={pending && intent === 'draft'} disabled={pending}>
                {course ? 'Сохранить черновик' : 'Сохранить и перейти к программе'}
              </Button>
              {course && (
                <Button onClick={() => save('published')} loading={pending && intent === 'published'} disabled={pending}>
                  Опубликовать
                </Button>
              )}
            </>
          ) : (
            <Button onClick={() => save(current)} loading={pending} disabled={pending}>
              Сохранить изменения
            </Button>
          )}
        </div>
      </form>

      {course && (
        <div className="mt-8">
          <CurriculumBuilder courseId={course.id} />
        </div>
      )}
    </>
  )
}
