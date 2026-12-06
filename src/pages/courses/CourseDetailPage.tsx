import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Award,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  GraduationCap,
  Languages,
  MapPin,
  Pencil,
  PlayCircle,
  Users,
} from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card, EmptyState, ProgressBar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import {
  COURSE_FORMAT_LABELS,
  COURSE_LANGUAGE_LABELS,
  COURSE_LEVEL_LABELS,
  COURSE_STATUS_LABELS,
  courseDirectionLabel,
} from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { CourseOutline } from '@/features/courses/CourseOutline'
import { formatCoursePrice, formatHours, formatLessons } from '@/features/courses/format'
import { formatPublished } from '@/features/jobs/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import type { CourseDetail } from '@/types/courses'
import { pluralize } from '@/utils/format'

const UUID = /^[0-9a-f-]{36}$/i

export default function CourseDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.course(id, user?.id ?? null),
    queryFn: () => coursesService.get(id),
    enabled: UUID.test(id),
  })
  usePageTitle(query.data?.title)

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<GraduationCap className="size-5" />}
        title="Курс не найден"
        description="Возможно, его сняли с публикации или ссылка неверна."
        action={
          <Link to={ROUTES.courses}>
            <Button variant="outline" size="sm">
              Все курсы
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <CourseView course={query.data} />
}

function CourseView({ course: c }: { course: CourseDetail }) {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [applyOpen, setApplyOpen] = useState(false)

  const e = c.enrollment
  const active = e?.status === 'active'
  const firstLesson = c.modules.flatMap((m) => m.lessons)[0]?.id ?? null
  const continueId = e?.last_lesson_id ?? firstLesson
  const hours = formatHours(c.duration_hours)
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })

  const enroll = (message?: string) =>
    run(async () => {
      try {
        const status = await coursesService.enroll(c.id, message)
        setApplyOpen(false)
        await refresh()
        if (status === 'active') {
          toast.success('Вы записаны на курс')
          if (firstLesson) navigate(ROUTES.courseLesson(c.id, firstLesson))
        } else {
          toast.success('Заявка отправлена преподавателю')
        }
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })

  const cancel = async () => {
    const ok = await confirm({ title: 'Отозвать заявку?', description: 'Подать её снова можно в любой момент.', confirmLabel: 'Отозвать' })
    if (!ok) return
    await run(async () => {
      try {
        await coursesService.cancelEnrollment(c.id)
        toast.success('Заявка отозвана')
        await refresh()
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })
  }

  let action: ReactNode
  if (c.is_owner) {
    action = (
      <>
        <Link to={ROUTES.courseEdit(c.id)} className="block">
          <Button className="w-full">
            <Pencil className="size-4" /> Редактировать курс
          </Button>
        </Link>
        <Link to={ROUTES.courseStudents(c.id)} className="block">
          <Button variant="outline" className="w-full">
            <Users className="size-4" /> Студенты{c.pending_count ? ` · заявок: ${c.pending_count}` : ''}
          </Button>
        </Link>
        {firstLesson && (
          <Link to={ROUTES.courseLesson(c.id, firstLesson)} className="block">
            <Button variant="ghost" className="w-full">
              <PlayCircle className="size-4" /> Посмотреть уроки
            </Button>
          </Link>
        )}
      </>
    )
  } else if (active && e) {
    action = (
      <>
        <div>
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span className="text-muted">Пройдено {e.progress.done} из {e.progress.total}</span>
            <span className="font-medium">{e.progress.percent}%</span>
          </div>
          <ProgressBar value={e.progress.percent} />
        </div>
        {e.certificate_number ? (
          <>
            <Link to={ROUTES.certificate(e.certificate_number)} className="block">
              <Button className="w-full">
                <Award className="size-4" /> Мой сертификат
              </Button>
            </Link>
            {continueId && (
              <Link to={ROUTES.courseLesson(c.id, continueId)} className="block">
                <Button variant="outline" className="w-full">
                  Открыть уроки
                </Button>
              </Link>
            )}
          </>
        ) : continueId ? (
          <Link to={ROUTES.courseLesson(c.id, continueId)} className="block">
            <Button className="w-full">
              <PlayCircle className="size-4" /> {e.progress.done > 0 ? 'Продолжить обучение' : 'Начать обучение'}
            </Button>
          </Link>
        ) : (
          <p className="text-sm text-muted">Преподаватель ещё не добавил уроки.</p>
        )}
      </>
    )
  } else if (e?.status === 'pending') {
    action = (
      <>
        <Alert tone="warning" title="Заявка на рассмотрении">
          Преподаватель свяжется с вами, чтобы договориться об оплате, и откроет доступ к урокам.
        </Alert>
        <Button variant="outline" className="w-full" onClick={cancel} loading={pending}>
          Отозвать заявку
        </Button>
      </>
    )
  } else if (c.status !== 'published') {
    action = <p className="text-sm text-muted">Набор на курс закрыт.</p>
  } else if (c.can_enroll) {
    action = (
      <>
        {e?.status === 'rejected' && (
          <Alert tone="danger" title="Заявка отклонена">
            {e.teacher_note ?? 'Вы можете подать заявку повторно.'}
          </Alert>
        )}
        {c.price === 0 ? (
          <Button size="lg" className="w-full" onClick={() => enroll()} loading={pending}>
            <GraduationCap className="size-4" /> Записаться бесплатно
          </Button>
        ) : (
          <Button size="lg" className="w-full" onClick={() => setApplyOpen(true)}>
            <GraduationCap className="size-4" /> Подать заявку
          </Button>
        )}
      </>
    )
  } else if (!user) {
    action = (
      <Button size="lg" className="w-full" onClick={() => navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.courseDetail(c.id))}`)}>
        <GraduationCap className="size-4" /> Войти и записаться
      </Button>
    )
  } else if (!profile?.onboarding_completed) {
    action = (
      <Alert tone="info" title="Заполните профиль">
        Записаться на курс можно после заполнения анкеты. <Link to={ROUTES.onboarding}>Перейти к анкете</Link>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <Link to={ROUTES.courses} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        ← Все курсы
      </Link>

      {c.is_owner && (
        <Alert tone="info" title="Это ваш курс">
          Так его видят студенты. <Link to={ROUTES.coursesTeaching}>Мои курсы как преподавателя</Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            {c.cover && <img src={c.cover} alt="" className="aspect-[16/7] w-full object-cover" />}
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span>{courseDirectionLabel(c.direction)}</span>
                <span>· {COURSE_LEVEL_LABELS[c.level]}</span>
                {c.published_at && <span>· опубликован {formatPublished(c.published_at)}</span>}
                {c.status !== 'published' && <Badge tone="warning">{COURSE_STATUS_LABELS[c.status]}</Badge>}
              </div>
              <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[28px]">{c.title}</h1>
              <p className="mt-2 text-[15px] text-muted">{c.summary}</p>
            </div>
          </Card>

          {c.what_you_learn.length > 0 && (
            <Card className="p-5 sm:p-7">
              <h2 className="text-[15px] font-semibold">Чему вы научитесь</h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {c.what_you_learn.map((item) => (
                  <li key={item} className="flex gap-2 text-[14.5px]">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="space-y-6 p-5 sm:p-7">
            <section>
              <h2 className="text-[15px] font-semibold">О курсе</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-fg/90">{c.description}</p>
            </section>
            {c.requirements && (
              <section className="rounded-xl bg-surface-2 px-4 py-3">
                <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Что нужно знать заранее</p>
                <p className="mt-1 whitespace-pre-line text-sm">{c.requirements}</p>
              </section>
            )}
          </Card>

          <Card className="p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold">Программа курса</h2>
              <span className="text-sm text-muted">
                {c.modules.length} {pluralize(c.modules.length, ['модуль', 'модуля', 'модулей'])} ·{' '}
                {formatLessons(c.lessons_count)}
              </span>
            </div>
            <CourseOutline courseId={c.id} modules={c.modules} fullAccess={c.is_owner || active} />
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-4 p-5">
            <div>
              <p className="text-2xl font-bold">{formatCoursePrice(c)}</p>
              {c.price > 0 && <p className="mt-0.5 text-[13px] text-muted">Доступ после подтверждения преподавателем</p>}
            </div>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <BookOpen className="size-4 text-subtle" /> {formatLessons(c.lessons_count)}
                {hours && ` · ${hours}`}
              </li>
              <li className="flex items-center gap-2">
                {c.format === 'online' ? <PlayCircle className="size-4 text-subtle" /> : <MapPin className="size-4 text-subtle" />}
                {COURSE_FORMAT_LABELS[c.format]}
                {c.format !== 'online' && c.city && `, ${c.city}`}
              </li>
              <li className="flex items-center gap-2">
                <Languages className="size-4 text-subtle" /> {COURSE_LANGUAGE_LABELS[c.language] ?? c.language}
              </li>
              {c.students_count > 0 && (
                <li className="flex items-center gap-2">
                  <Users className="size-4 text-subtle" /> Студентов: {c.students_count}
                </li>
              )}
              <li className="flex items-center gap-2">
                <Award className="size-4 text-subtle" /> Сертификат после прохождения
              </li>
              {c.schedule && (
                <li className="flex items-start gap-2">
                  <CalendarClock className="mt-0.5 size-4 shrink-0 text-subtle" />
                  <span className="whitespace-pre-line">{c.schedule}</span>
                </li>
              )}
            </ul>
            {action && <div className="space-y-2.5">{action}</div>}
            {c.price > 0 && !c.is_owner && (
              <p className="border-t border-border pt-3 text-[12px] text-subtle">
                Онлайн-оплаты на платформе пока нет: способ оплаты вы согласуете с преподавателем, после чего он откроет доступ к курсу.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Преподаватель</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar src={c.author.avatar_url} name={c.author.name} size={48} square={c.author.account_type === 'company'} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{c.author.name}</span>
                  {c.author.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Подтверждён" />}
                </p>
                {c.author.headline && <p className="truncate text-[13px] text-muted">{c.author.headline}</p>}
              </div>
            </div>
            {c.author.username && (
              <Link to={ROUTES.publicProfile(c.author.username)} className="mt-4 block">
                <Button variant="outline" size="sm" className="w-full">
                  Профиль преподавателя
                </Button>
              </Link>
            )}
          </Card>
        </aside>
      </div>

      <ApplyModal open={applyOpen} onClose={() => setApplyOpen(false)} course={c} pending={pending} onSubmit={enroll} />
    </div>
  )
}

function ApplyModal({
  open,
  onClose,
  course,
  pending,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  course: CourseDetail
  pending: boolean
  onSubmit: (message: string) => void
}) {
  const [message, setMessage] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Заявка на курс"
      description={`${course.title} · ${formatCoursePrice(course)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={() => onSubmit(message)} loading={pending}>
            Отправить заявку
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="flex gap-2 text-sm text-muted">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Преподаватель получит заявку, свяжется с вами и согласует оплату. Доступ к урокам откроется после подтверждения.
        </p>
        <Field label="Сообщение преподавателю" htmlFor="apply-message" optional hint={`${message.length} / 1000 · Как с вами связаться, ваш опыт и цели`}>
          <Textarea id="apply-message" rows={4} maxLength={1000} value={message} onChange={(ev) => setMessage(ev.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
