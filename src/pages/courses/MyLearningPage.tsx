import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Award, BookOpen, GraduationCap, PlayCircle, Route } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, EmptyState, PageHeader, ProgressBar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ENROLLMENT_STATUS_LABELS, ENROLLMENT_STATUS_TONES, courseDirectionLabel } from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatCoursePrice } from '@/features/courses/format'
import { formatPublished } from '@/features/jobs/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import type { LearningItem } from '@/types/courses'

/** Кабинет студента: курсы, заявки, прогресс и сертификаты */
export default function MyLearningPage() {
  const { user } = useAuth()
  const query = useQuery({ queryKey: queryKeys.myLearning(user!.id), queryFn: coursesService.myLearning })

  const items = query.data ?? []
  const learning = items.filter((i) => i.status === 'active' && !i.completed_at)
  const completed = items.filter((i) => !!i.completed_at)
  const requests = items.filter((i) => i.status !== 'active')

  return (
    <>
      <PageHeader
        title="Моё обучение"
        description="Курсы, на которые вы записаны, ваш прогресс и сертификаты."
        action={
          <Link to={ROUTES.courses}>
            <Button variant="outline">
              <GraduationCap className="size-4" /> Каталог курсов
            </Button>
          </Link>
        }
      />
      {query.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-5" />}
          title="Вы ещё не записаны на курсы"
          description="Выберите курс в каталоге или начните с карьерной карты, чтобы понять, что изучать."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to={ROUTES.courses}>
                <Button size="sm">Каталог курсов</Button>
              </Link>
              <Link to={ROUTES.careers}>
                <Button size="sm" variant="outline">
                  <Route className="size-4" /> Карьерные карты
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-8">
          {learning.length > 0 && (
            <Section title="Учусь сейчас">
              {learning.map((i) => (
                <LearningRow key={i.enrollment_id} item={i} />
              ))}
            </Section>
          )}
          {requests.length > 0 && (
            <Section title="Заявки">
              {requests.map((i) => (
                <LearningRow key={i.enrollment_id} item={i} />
              ))}
            </Section>
          )}
          {completed.length > 0 && (
            <Section title="Пройденные курсы">
              {completed.map((i) => (
                <LearningRow key={i.enrollment_id} item={i} />
              ))}
            </Section>
          )}
        </div>
      )}
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function LearningRow({ item: i }: { item: LearningItem }) {
  const c = i.course
  const status = i.completed_at ? 'completed' : i.status
  const resume = i.next_lesson_id ?? i.last_lesson_id

  return (
    <Card className="flex gap-4 p-4 sm:p-5">
      <Link to={ROUTES.courseDetail(c.id)} className="hidden h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2 sm:block">
        {c.cover ? (
          <img src={c.cover} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-primary">
            <GraduationCap className="size-6" />
          </div>
        )}
      </Link>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={ROUTES.courseDetail(c.id)} className="text-[16px] font-semibold hover:text-primary">
                {c.title}
              </Link>
              <Badge tone={ENROLLMENT_STATUS_TONES[status]}>{ENROLLMENT_STATUS_LABELS[status]}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              {courseDirectionLabel(c.direction)} · {c.author.name} · {formatCoursePrice(c)}
            </p>
          </div>
          <div className="flex gap-2">
            {i.certificate_number ? (
              <Link to={ROUTES.certificate(i.certificate_number)}>
                <Button size="sm" variant="outline">
                  <Award className="size-4" /> Сертификат
                </Button>
              </Link>
            ) : i.status === 'active' && resume ? (
              <Link to={ROUTES.courseLesson(c.id, resume)}>
                <Button size="sm">
                  <PlayCircle className="size-4" /> {i.progress.done > 0 ? 'Продолжить' : 'Начать'}
                </Button>
              </Link>
            ) : i.status === 'rejected' ? (
              <Link to={ROUTES.courseDetail(c.id)}>
                <Button size="sm" variant="outline">
                  К курсу
                </Button>
              </Link>
            ) : null}
          </div>
        </div>

        {i.status === 'active' && (
          <div className="max-w-md">
            <div className="mb-1 flex justify-between text-[12.5px] text-muted">
              <span>
                Пройдено {i.progress.done} из {i.progress.total}
              </span>
              <span>{i.progress.percent}%</span>
            </div>
            <ProgressBar value={i.progress.percent} />
          </div>
        )}
        {i.status === 'pending' && (
          <p className="text-[13px] text-subtle">
            Заявка отправлена {formatPublished(i.created_at)}. Преподаватель свяжется с вами, чтобы договориться об оплате.
          </p>
        )}
        {i.teacher_note && i.status !== 'pending' && (
          <Alert tone={i.status === 'rejected' ? 'danger' : 'info'} title="Комментарий преподавателя">
            <span className="whitespace-pre-line">{i.teacher_note}</span>
          </Alert>
        )}
      </div>
    </Card>
  )
}
