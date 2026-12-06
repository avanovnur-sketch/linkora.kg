import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Award, CircleCheck, CircleX, ExternalLink, ListTree, Lock, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, EmptyState, ProgressBar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { LESSON_KIND_LABELS, QUIZ_PASS_PERCENT, SUBMISSION_STATUS_LABELS, SUBMISSION_STATUS_TONES } from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { CourseOutline, LessonKindIcon } from '@/features/courses/CourseOutline'
import { formatCoursePrice, formatMinutes, splitLessonContent, videoEmbedUrl } from '@/features/courses/format'
import { formatDateTime } from '@/features/jobs/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import type { CompletionResult, LessonView, PlayerQuestion, QuizResult } from '@/types/courses'

const UUID = /^[0-9a-f-]{36}$/i

export default function LessonPage() {
  const { id = '', lessonId = '' } = useParams()
  const { user } = useAuth()
  const valid = UUID.test(id) && UUID.test(lessonId)
  const query = useQuery({
    queryKey: queryKeys.lesson(lessonId, user?.id ?? null),
    queryFn: () => coursesService.lesson(lessonId),
    enabled: valid,
  })
  usePageTitle(query.data && `${query.data.title} · ${query.data.course.title}`)

  if (!valid || query.data === null || (query.data && query.data.course.id !== id)) {
    return (
      <EmptyState
        icon={<Lock className="size-5" />}
        title="Урок не найден"
        description="Возможно, его удалили или ссылка неверна."
        action={
          <Link to={UUID.test(id) ? ROUTES.courseDetail(id) : ROUTES.courses}>
            <Button variant="outline" size="sm">
              К курсу
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <LessonScreen key={query.data.id} lesson={query.data} />
}

function LessonScreen({ lesson: l }: { lesson: LessonView }) {
  const [outlineOpen, setOutlineOpen] = useState(false)
  // Номер сертификата, если курс завершён именно сейчас — показываем поздравление
  const [celebrate, setCelebrate] = useState<string | null>(null)
  const student = l.enrollment?.status === 'active'
  const owner = l.course.is_owner
  const certificate = l.enrollment?.certificate_number ?? celebrate
  const wasCompleted = !!l.enrollment?.completed_at
  const onCompletion = (r: CompletionResult) => {
    if (r.course_completed && r.certificate_number && !wasCompleted) setCelebrate(r.certificate_number)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={ROUTES.courseDetail(l.course.id)} className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4 shrink-0" /> <span className="truncate">{l.course.title}</span>
        </Link>
        <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setOutlineOpen((v) => !v)} aria-expanded={outlineOpen}>
          <ListTree className="size-4" /> Программа
        </Button>
      </div>

      {owner && (
        <Alert tone="info" title="Режим просмотра">
          Вы автор курса: так урок видят студенты. Прогресс и ответы здесь не сохраняются.
        </Alert>
      )}
      {celebrate && (
        <Alert tone="success" title="Курс пройден!">
          Поздравляем — сертификат уже готов.{' '}
          <Link to={ROUTES.certificate(celebrate)} className="font-medium">
            Открыть сертификат
          </Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className={cn('space-y-3 lg:sticky lg:top-20 lg:block', outlineOpen ? 'block' : 'hidden')}>
          {student && l.progress && (
            <Card className="p-4">
              <ProgressSummary progress={l.progress} certificate={certificate} />
            </Card>
          )}
          <Card className="max-h-[calc(100dvh-10rem)] overflow-y-auto p-4">
            <CourseOutline courseId={l.course.id} modules={l.outline} fullAccess={owner || student} currentLessonId={l.id} compact />
          </Card>
        </aside>

        <div className="min-w-0 space-y-5">
          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <LessonKindIcon kind={l.kind} />
              <span>{LESSON_KIND_LABELS[l.kind]}</span>
              {l.duration_minutes ? <span>· {formatMinutes(l.duration_minutes)}</span> : null}
              {l.is_preview && !student && !owner && <Badge tone="primary">Бесплатный урок</Badge>}
              {l.my_progress?.completed_at && (
                <Badge tone="success">
                  <CircleCheck className="size-3.5" /> Пройден
                </Badge>
              )}
            </div>
            <h1 className="mt-1 text-xl font-bold leading-tight sm:text-2xl">{l.title}</h1>

            {l.locked ? (
              <LockedNotice lesson={l} />
            ) : (
              <div className="mt-5 space-y-5">
                {l.kind === 'video' && <VideoBlock url={l.video_url ?? null} />}
                {l.content && <LessonContent text={l.content} />}
                {l.kind === 'quiz' && l.quiz && (
                  <QuizPlayer lesson={l} questions={l.quiz} canSubmit={student} onCompletion={onCompletion} />
                )}
                {l.kind === 'assignment' && <AssignmentBlock lesson={l} canSubmit={student} />}
              </div>
            )}
          </Card>

          {!l.locked && student && (l.kind === 'text' || l.kind === 'video') && !l.my_progress?.completed_at && (
            <CompleteButton lessonId={l.id} onCompletion={onCompletion} />
          )}

          <div className="flex flex-wrap justify-between gap-2">
            {l.prev_id ? (
              <Link to={ROUTES.courseLesson(l.course.id, l.prev_id)}>
                <Button variant="outline">
                  <ArrowLeft className="size-4" /> Предыдущий
                </Button>
              </Link>
            ) : (
              <span />
            )}
            {l.next_id && (
              <Link to={ROUTES.courseLesson(l.course.id, l.next_id)}>
                <Button variant={l.my_progress?.completed_at ? 'primary' : 'outline'}>
                  Следующий урок <ArrowRight className="size-4" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function ProgressSummary({ progress, certificate }: { progress: { done: number; total: number; percent: number }; certificate: string | null }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[13px]">
        <span className="text-muted">
          Пройдено {progress.done} из {progress.total}
        </span>
        <span className="font-medium">{progress.percent}%</span>
      </div>
      <ProgressBar value={progress.percent} />
      {certificate && (
        <Link to={ROUTES.certificate(certificate)} className="flex items-center gap-1.5 pt-1 text-[13px] font-medium text-primary hover:underline">
          <Award className="size-4" /> Сертификат
        </Link>
      )}
    </div>
  )
}

function LockedNotice({ lesson: l }: { lesson: LessonView }) {
  const pending = l.enrollment?.status === 'pending'
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-border-strong p-6 text-center">
      <Lock className="mx-auto size-7 text-subtle" />
      <p className="mt-3 font-semibold">{pending ? 'Ждём подтверждения преподавателя' : 'Урок доступен студентам курса'}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">
        {pending
          ? 'Ваша заявка на рассмотрении. Доступ к урокам откроется после подтверждения.'
          : l.course.price === 0
            ? 'Курс бесплатный — запишитесь, чтобы открыть все уроки и отслеживать прогресс.'
            : `Стоимость курса — ${formatCoursePrice(l.course)}. Подайте заявку на странице курса.`}
      </p>
      {!pending && (
        <Link to={ROUTES.courseDetail(l.course.id)} className="mt-4 inline-block">
          <Button>{l.course.price === 0 ? 'Записаться на курс' : 'Перейти к курсу'}</Button>
        </Link>
      )}
    </div>
  )
}

function VideoBlock({ url }: { url: string | null }) {
  const embed = videoEmbedUrl(url)
  if (embed) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-black">
        <iframe
          src={embed}
          title="Видео урока"
          className="aspect-video w-full"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
        />
      </div>
    )
  }
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm font-medium hover:border-primary/40"
    >
      <ExternalLink className="size-4 text-primary" /> Открыть видео урока
    </a>
  )
}

function LessonContent({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-fg/90">
      {splitLessonContent(text).map((part, i) =>
        part.type === 'code' ? (
          <pre key={i} className="overflow-x-auto rounded-xl bg-surface-2 p-4 font-mono text-[13px] leading-relaxed">
            <code>{part.value}</code>
          </pre>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {part.value}
          </p>
        ),
      )}
    </div>
  )
}

function useLessonRefresh() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })
}

function CompleteButton({ lessonId, onCompletion }: { lessonId: string; onCompletion: (r: CompletionResult) => void }) {
  const toast = useToast()
  const refresh = useLessonRefresh()
  const { run, pending } = useSubmitLock()
  const complete = () =>
    run(async () => {
      try {
        const r = await coursesService.completeLesson(lessonId)
        onCompletion(r)
        toast.success(r.course_completed && r.certificate_number ? 'Курс пройден! Сертификат готов' : 'Урок пройден')
        await refresh()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
      <p className="text-sm text-muted">Изучили материал? Отметьте урок, чтобы продолжить.</p>
      <Button onClick={complete} loading={pending}>
        <CircleCheck className="size-4" /> Урок пройден
      </Button>
    </Card>
  )
}

function QuizPlayer({
  lesson,
  questions,
  canSubmit,
  onCompletion,
}: {
  lesson: LessonView
  questions: PlayerQuestion[]
  canSubmit: boolean
  onCompletion: (r: CompletionResult) => void
}) {
  const toast = useToast()
  const refresh = useLessonRefresh()
  const { run, pending } = useSubmitLock()
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []))
  const [result, setResult] = useState<QuizResult | null>(null)
  const best = lesson.my_progress?.quiz_score ?? null
  const passed = !!lesson.my_progress?.completed_at

  const choose = (qi: number, oi: number, multiple: boolean) => {
    if (result) return
    setAnswers((prev) =>
      prev.map((a, i) => (i !== qi ? a : multiple ? (a.includes(oi) ? a.filter((x) => x !== oi) : [...a, oi]) : [oi])),
    )
  }
  const unanswered = answers.filter((a) => a.length === 0).length

  const submit = () =>
    run(async () => {
      try {
        const r = await coursesService.submitQuiz(lesson.id, answers)
        setResult(r)
        onCompletion(r)
        if (r.passed) toast.success(r.course_completed && r.certificate_number ? 'Тест сдан, курс пройден!' : 'Тест сдан')
        await refresh()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  const retry = () => {
    setResult(null)
    setAnswers(questions.map(() => []))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-surface-2 px-4 py-3 text-sm">
        <span>Вопросов: {questions.length}</span>
        <span>Проходной балл: {QUIZ_PASS_PERCENT}%</span>
        {best !== null && <span>Ваш лучший результат: {best}%</span>}
        {passed && <Badge tone="success">Тест сдан</Badge>}
      </div>

      <ol className="space-y-5">
        {questions.map((q, qi) => {
          const verdict = result?.results[qi]
          return (
            <li key={qi} className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">
                  {qi + 1}. {q.q}
                </p>
                {verdict !== undefined &&
                  (verdict ? (
                    <CircleCheck className="size-5 shrink-0 text-success" aria-label="Верно" />
                  ) : (
                    <CircleX className="size-5 shrink-0 text-danger" aria-label="Неверно" />
                  ))}
              </div>
              {q.multiple && <p className="mt-0.5 text-[12.5px] text-subtle">Несколько верных ответов</p>}
              <div className="mt-3 space-y-2" role={q.multiple ? 'group' : 'radiogroup'} aria-label={`Вопрос ${qi + 1}`}>
                {q.options.map((opt, oi) => {
                  const checked = answers[qi]?.includes(oi) ?? false
                  return (
                    <label
                      key={oi}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-[14.5px] transition-colors',
                        checked ? 'border-primary bg-primary-soft' : 'border-border hover:border-border-strong',
                        result && 'cursor-default',
                      )}
                    >
                      <input
                        type={q.multiple ? 'checkbox' : 'radio'}
                        name={`q-${qi}`}
                        className="mt-1 accent-[var(--primary)]"
                        checked={checked}
                        disabled={!!result}
                        onChange={() => choose(qi, oi, q.multiple)}
                      />
                      <span>{opt}</span>
                    </label>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ol>

      {result ? (
        <Alert tone={result.passed ? 'success' : 'warning'} title={`Результат: ${result.score}% (${result.correct} из ${result.total})`}>
          {result.passed ? 'Тест сдан — урок засчитан.' : `Для прохождения нужно не меньше ${QUIZ_PASS_PERCENT}%. Повторите материал и попробуйте снова.`}
          <div className="mt-3">
            <Button size="sm" variant="outline" onClick={retry}>
              <RotateCcw className="size-4" /> Пройти ещё раз
            </Button>
          </div>
        </Alert>
      ) : canSubmit ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {unanswered > 0 && <span className="text-sm text-muted">Без ответа: {unanswered}</span>}
          <Button onClick={submit} loading={pending} disabled={unanswered === questions.length}>
            Проверить ответы
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function AssignmentBlock({ lesson, canSubmit }: { lesson: LessonView; canSubmit: boolean }) {
  const toast = useToast()
  const refresh = useLessonRefresh()
  const { run, pending } = useSubmitLock()
  const s = lesson.submission ?? null
  const [editing, setEditing] = useState(!s)
  const [body, setBody] = useState(s?.body ?? '')
  const [link, setLink] = useState(s?.link ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = () =>
    run(async () => {
      setError(null)
      if (!body.trim() && !link.trim()) return setError('Добавьте ответ или ссылку на работу')
      if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())) return setError('Ссылка должна начинаться с https://')
      try {
        await coursesService.submitAssignment(lesson.id, body, link)
        toast.success('Работа отправлена на проверку')
        setEditing(false)
        await refresh()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  if (!canSubmit) {
    return <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">Студенты отправляют решение здесь, а преподаватель проверяет его и оставляет комментарий.</p>
  }

  return (
    <section className="space-y-4 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Ваше решение</h2>
        {s && <Badge tone={SUBMISSION_STATUS_TONES[s.status]}>{SUBMISSION_STATUS_LABELS[s.status]}</Badge>}
      </div>

      {s?.feedback && (
        <Alert tone={s.status === 'accepted' ? 'success' : 'warning'} title="Комментарий преподавателя">
          <span className="whitespace-pre-line">{s.feedback}</span>
        </Alert>
      )}

      {s && !editing ? (
        <div className="space-y-3">
          {s.body && <p className="whitespace-pre-line rounded-xl bg-surface-2 px-4 py-3 text-sm">{s.body}</p>}
          {s.link && (
            <a href={s.link} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
              <ExternalLink className="size-4" /> {s.link}
            </a>
          )}
          <p className="text-[12.5px] text-subtle">Отправлено {formatDateTime(s.updated_at)}</p>
          {s.status !== 'accepted' && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              {s.status === 'needs_work' ? 'Отправить исправленное решение' : 'Изменить решение'}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Ответ" htmlFor="sub-body" optional hint={`${body.length} / 5000`}>
            <Textarea id="sub-body" rows={6} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <Field label="Ссылка на работу" htmlFor="sub-link" optional hint="GitHub, Figma, развёрнутый сайт и т. п.">
            <Input id="sub-link" type="url" maxLength={1000} placeholder="https://github.com/…" value={link} onChange={(e) => setLink(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            {s && (
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Отмена
              </Button>
            )}
            <Button onClick={submit} loading={pending}>
              Отправить на проверку
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
