import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Award, Check, ClipboardCheck, ExternalLink, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card, EmptyState, PageHeader, ProgressBar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import {
  ENROLLMENT_STATUS_LABELS,
  ENROLLMENT_STATUS_TONES,
  SUBMISSION_STATUS_LABELS,
  SUBMISSION_STATUS_TONES,
} from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { formatCoursePrice } from '@/features/courses/format'
import { formatDateTime, formatPublished } from '@/features/jobs/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import type { CourseStudents, StudentEnrollment, StudentSubmission } from '@/types/courses'
import type { UserCard } from '@/types/projects'

const UUID = /^[0-9a-f-]{36}$/i
type Tab = 'requests' | 'students' | 'reviews'

/** Студенты курса: заявки, прогресс и проверка домашних заданий */
export default function CourseStudentsPage() {
  const { id = '' } = useParams()
  const query = useQuery({
    queryKey: queryKeys.courseStudents(id),
    queryFn: () => coursesService.students(id),
    enabled: UUID.test(id),
  })

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<Users className="size-5" />}
        title="Курс не найден"
        description="Список студентов доступен только автору курса."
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
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  return <StudentsView data={query.data} />
}

function StudentsView({ data }: { data: CourseStudents }) {
  const [params, setParams] = useSearchParams()
  const requests = data.enrollments.filter((e) => e.status === 'pending')
  const students = data.enrollments.filter((e) => e.status === 'active')
  const toReview = data.submissions.filter((s) => s.status === 'submitted').length
  const fallback: Tab = requests.length ? 'requests' : toReview ? 'reviews' : 'students'
  const raw = params.get('tab')
  const tab: Tab = raw === 'requests' || raw === 'students' || raw === 'reviews' ? raw : fallback

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'requests', label: 'Заявки', count: requests.length },
    { id: 'students', label: 'Студенты', count: students.length },
    { id: 'reviews', label: 'На проверку', count: toReview },
  ]

  return (
    <>
      <Link to={ROUTES.coursesTeaching} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Преподавание
      </Link>
      <PageHeader
        title="Студенты курса"
        description={
          <Link to={ROUTES.courseDetail(data.course.id)} className="hover:text-fg">
            {data.course.title} · {formatCoursePrice(data.course)}
          </Link>
        }
      />

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={cn(
              '-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              tab === t.id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-fg',
            )}
          >
            {t.label}
            {t.count > 0 && <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 text-[12px]">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'requests' &&
        (requests.length === 0 ? (
          <EmptyState title="Новых заявок нет" description="Заявки приходят на платные курсы — вы подтверждаете их после того, как договоритесь об оплате." />
        ) : (
          <div className="space-y-3">
            {requests.map((e) => (
              <RequestRow key={e.id} enrollment={e} />
            ))}
          </div>
        ))}

      {tab === 'students' &&
        (students.length === 0 ? (
          <EmptyState title="Студентов пока нет" description="Здесь появятся записавшиеся студенты и их прогресс." />
        ) : (
          <Card className="divide-y divide-border">
            {students.map((e) => (
              <StudentRow key={e.id} enrollment={e} />
            ))}
          </Card>
        ))}

      {tab === 'reviews' &&
        (data.submissions.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="size-5" />}
            title="Работ пока нет"
            description="Когда студенты отправят решения заданий, они появятся здесь."
          />
        ) : (
          <div className="space-y-3">
            {data.submissions.map((s) => (
              <SubmissionRow key={s.id} submission={s} />
            ))}
          </div>
        ))}
    </>
  )
}

function Person({ user, meta }: { user: UserCard; meta?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar src={user.avatar_url} name={user.name} size={40} square={user.account_type === 'company'} />
      <div className="min-w-0">
        {user.username ? (
          <Link to={ROUTES.publicProfile(user.username)} className="block truncate font-medium hover:text-primary">
            {user.name}
          </Link>
        ) : (
          <p className="truncate font-medium">{user.name}</p>
        )}
        {meta && <div className="truncate text-[13px] text-muted">{meta}</div>}
      </div>
    </div>
  )
}

function useRefresh() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })
}

function RequestRow({ enrollment: e }: { enrollment: StudentEnrollment }) {
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null)
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Person user={e.student} meta={`Заявка ${formatPublished(e.created_at)}`} />
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setDecision('reject')}>
            <X className="size-4" /> Отклонить
          </Button>
          <Button size="sm" onClick={() => setDecision('approve')}>
            <Check className="size-4" /> Открыть доступ
          </Button>
        </div>
      </div>
      {e.message ? (
        <p className="whitespace-pre-line rounded-xl bg-surface-2 px-4 py-3 text-sm">{e.message}</p>
      ) : (
        <p className="text-[13px] text-subtle">Студент не оставил сообщения.</p>
      )}
      <DecisionModal enrollment={e} decision={decision} onClose={() => setDecision(null)} />
    </Card>
  )
}

function DecisionModal({
  enrollment,
  decision,
  onClose,
}: {
  enrollment: StudentEnrollment
  decision: 'approve' | 'reject' | null
  onClose: () => void
}) {
  const toast = useToast()
  const refresh = useRefresh()
  const { run, pending } = useSubmitLock()
  const [note, setNote] = useState('')
  const approve = decision === 'approve'

  const submit = () =>
    run(async () => {
      try {
        await coursesService.decideEnrollment(enrollment.id, approve, note)
        toast.success(approve ? 'Доступ к курсу открыт' : 'Заявка отклонена')
        onClose()
        await refresh()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <Modal
      open={decision !== null}
      onClose={onClose}
      title={approve ? 'Открыть доступ к курсу?' : 'Отклонить заявку?'}
      description={enrollment.student.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button variant={approve ? 'primary' : 'danger'} onClick={submit} loading={pending}>
            {approve ? 'Открыть доступ' : 'Отклонить'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {approve && (
          <Alert tone="info">Подтверждайте заявку после того, как договорились со студентом об оплате — платформа оплату не проводит.</Alert>
        )}
        <Field label="Комментарий студенту" htmlFor="decision-note" optional hint={`${note.length} / 1000`}>
          <Textarea id="decision-note" rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function StudentRow({ enrollment: e }: { enrollment: StudentEnrollment }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
      <Person user={e.student} meta={`С нами с ${formatPublished(e.decided_at ?? e.created_at)}`} />
      <div className="flex items-center gap-3">
        <div className="w-40">
          <div className="mb-1 flex justify-between text-[12px] text-muted">
            <span>
              {e.progress.done} / {e.progress.total}
            </span>
            <span>{e.progress.percent}%</span>
          </div>
          <ProgressBar value={e.progress.percent} />
        </div>
        {e.certificate_number ? (
          <Link to={ROUTES.certificate(e.certificate_number)}>
            <Badge tone="success">
              <Award className="size-3.5" /> {ENROLLMENT_STATUS_LABELS.completed}
            </Badge>
          </Link>
        ) : (
          <Badge tone={ENROLLMENT_STATUS_TONES.active}>{ENROLLMENT_STATUS_LABELS.active}</Badge>
        )}
      </div>
    </div>
  )
}

function SubmissionRow({ submission: s }: { submission: StudentSubmission }) {
  const [open, setOpen] = useState(false)
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Person user={s.student} meta={<>Урок «{s.lesson.title}» · {formatDateTime(s.updated_at)}</>} />
        <div className="flex items-center gap-2">
          <Badge tone={SUBMISSION_STATUS_TONES[s.status]}>{SUBMISSION_STATUS_LABELS[s.status]}</Badge>
          {s.status === 'submitted' && (
            <Button size="sm" onClick={() => setOpen(true)}>
              Проверить
            </Button>
          )}
        </div>
      </div>
      {s.body && <p className="whitespace-pre-line rounded-xl bg-surface-2 px-4 py-3 text-sm">{s.body}</p>}
      {s.link && (
        <a href={s.link} target="_blank" rel="noreferrer noopener" className="inline-flex max-w-full items-center gap-1.5 text-sm text-primary hover:underline">
          <ExternalLink className="size-4 shrink-0" /> <span className="truncate">{s.link}</span>
        </a>
      )}
      {s.feedback && s.status !== 'submitted' && (
        <p className="text-[13px] text-muted">
          <span className="font-medium text-fg">Ваш комментарий:</span> {s.feedback}
        </p>
      )}
      <ReviewModal submission={s} open={open} onClose={() => setOpen(false)} />
    </Card>
  )
}

function ReviewModal({ submission, open, onClose }: { submission: StudentSubmission; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const refresh = useRefresh()
  const { run, pending } = useSubmitLock()
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (accept: boolean) =>
    run(async () => {
      setError(null)
      if (!accept && !feedback.trim()) return setError('Напишите, что нужно доработать')
      try {
        await coursesService.reviewSubmission(submission.id, accept, feedback)
        toast.success(accept ? 'Работа принята' : 'Работа отправлена на доработку')
        onClose()
        await refresh()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Проверка задания"
      description={`${submission.student.name} · «${submission.lesson.title}»`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={() => submit(false)} loading={pending}>
            На доработку
          </Button>
          <Button onClick={() => submit(true)} loading={pending}>
            <Check className="size-4" /> Принять
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <p className="text-sm text-muted">Принятое задание засчитывается студенту как пройденный урок.</p>
        <Field label="Комментарий" htmlFor="review-feedback" hint={`${feedback.length} / 3000 · Обязателен, если отправляете на доработку`}>
          <Textarea id="review-feedback" rows={5} maxLength={3000} value={feedback} onChange={(ev) => setFeedback(ev.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
