import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, CardHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonText } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { LESSON_KIND_LABELS } from '@/constants/courses'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService, type Curriculum } from '@/services/courses.service'
import type { CourseLessonRow, CourseModuleRow, LessonKind, QuizQuestion } from '@/types/database'
import { LessonKindIcon } from './CourseOutline'
import { formatMinutes, videoEmbedUrl } from './format'

const MAX_MODULES = 50
const MAX_LESSONS = 300

/** Конструктор программы курса: модули, уроки, тесты */
export function CurriculumBuilder({ courseId }: { courseId: string }) {
  const query = useQuery({ queryKey: queryKeys.curriculum(courseId), queryFn: () => coursesService.curriculum(courseId) })

  return (
    <Card>
      <CardHeader
        title="Программа курса"
        description="Разбейте курс на модули, а модули — на уроки: текст, видео, тест или задание с проверкой."
      />
      <div className="p-5 sm:p-6">
        {query.isPending ? (
          <SkeletonText lines={4} />
        ) : query.isError ? (
          <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <Builder courseId={courseId} data={query.data} />
        )}
      </div>
    </Card>
  )
}

type LessonTarget = { moduleId: string; lesson: CourseLessonRow | null }

function Builder({ courseId, data }: { courseId: string; data: Curriculum }) {
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [newModule, setNewModule] = useState('')
  const [renaming, setRenaming] = useState<CourseModuleRow | null>(null)
  const [lessonTarget, setLessonTarget] = useState<LessonTarget | null>(null)

  const lessonsOf = (moduleId: string) => data.lessons.filter((l) => l.module_id === moduleId)
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.curriculum(courseId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() }),
    ])

  const act = async (fn: () => Promise<void>, success?: string) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      if (success) toast.success(success)
      await refresh()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const addModule = () => {
    const title = newModule.trim()
    if (!title) return
    const position = data.modules.reduce((m, x) => Math.max(m, x.position + 1), 0)
    void act(async () => {
      await coursesService.addModule(courseId, title, position)
      setNewModule('')
    })
  }

  const moveModule = (index: number, dir: -1 | 1) => {
    const ids = data.modules.map((m) => m.id)
    const j = index + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    void act(() => coursesService.reorderModules(ids))
  }

  const moveLesson = (moduleId: string, index: number, dir: -1 | 1) => {
    const ids = lessonsOf(moduleId).map((l) => l.id)
    const j = index + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    void act(() => coursesService.reorderLessons(ids))
  }

  const removeModule = async (m: CourseModuleRow) => {
    const count = lessonsOf(m.id).length
    const ok = await confirm({
      title: 'Удалить модуль?',
      description: count
        ? `Вместе с модулем удалятся его уроки (${count}) и прогресс студентов по ним.`
        : 'Модуль будет удалён.',
      confirmLabel: 'Удалить',
    })
    if (ok) await act(() => coursesService.removeModule(m.id), 'Модуль удалён')
  }

  const removeLesson = async (l: CourseLessonRow) => {
    const ok = await confirm({
      title: 'Удалить урок?',
      description: 'Урок, ответы и прогресс студентов по нему будут удалены безвозвратно.',
      confirmLabel: 'Удалить',
    })
    if (ok) await act(() => coursesService.removeLesson(l.id), 'Урок удалён')
  }

  const offsets = data.modules.map((_, i) => data.modules.slice(0, i).reduce((s, m) => s + lessonsOf(m.id).length, 0))
  return (
    <div className="space-y-5">
      {data.modules.length === 0 && (
        <Alert tone="info" title="Начните с первого модуля">
          Например: «Введение», «Основы HTML», «Итоговый проект». Чтобы опубликовать курс, нужен хотя бы один урок.
        </Alert>
      )}

      {data.modules.map((m, mi) => {
        const lessons = lessonsOf(m.id)
        return (
          <section key={m.id} className="rounded-2xl border border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-2/60 px-4 py-3">
              <p className="min-w-0 font-semibold">
                <span className="text-subtle">Модуль {mi + 1}.</span> {m.title}
              </p>
              <div className="flex items-center gap-1">
                <IconButton label="Выше" onClick={() => moveModule(mi, -1)} disabled={busy || mi === 0}>
                  <ArrowUp className="size-4" />
                </IconButton>
                <IconButton label="Ниже" onClick={() => moveModule(mi, 1)} disabled={busy || mi === data.modules.length - 1}>
                  <ArrowDown className="size-4" />
                </IconButton>
                <IconButton label="Переименовать" onClick={() => setRenaming(m)} disabled={busy}>
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton label="Удалить модуль" onClick={() => removeModule(m)} disabled={busy} danger>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </div>

            <ul className="divide-y divide-border">
              {lessons.map((l, li) => {
                const n = offsets[mi] + li + 1
                return (
                  <li key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                    <LessonKindIcon kind={l.kind} className="text-subtle" />
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left text-sm hover:text-primary"
                      onClick={() => setLessonTarget({ moduleId: m.id, lesson: l })}
                    >
                      <span className="text-subtle">{n}.</span> {l.title}
                    </button>
                    <span className="text-[12px] text-subtle">
                      {LESSON_KIND_LABELS[l.kind]}
                      {l.kind === 'quiz' && l.quiz ? ` · ${l.quiz.length} вопр.` : ''}
                      {l.duration_minutes ? ` · ${formatMinutes(l.duration_minutes)}` : ''}
                    </span>
                    {l.is_preview && (
                      <Badge tone="primary">
                        <Eye className="size-3.5" /> Превью
                      </Badge>
                    )}
                    <div className="flex items-center gap-1">
                      <IconButton label="Выше" onClick={() => moveLesson(m.id, li, -1)} disabled={busy || li === 0}>
                        <ArrowUp className="size-4" />
                      </IconButton>
                      <IconButton label="Ниже" onClick={() => moveLesson(m.id, li, 1)} disabled={busy || li === lessons.length - 1}>
                        <ArrowDown className="size-4" />
                      </IconButton>
                      <IconButton label="Редактировать урок" onClick={() => setLessonTarget({ moduleId: m.id, lesson: l })} disabled={busy}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton label="Удалить урок" onClick={() => removeLesson(l)} disabled={busy} danger>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="px-4 py-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLessonTarget({ moduleId: m.id, lesson: null })}
                disabled={busy || data.lessons.length >= MAX_LESSONS}
              >
                <Plus className="size-4" /> Добавить урок
              </Button>
            </div>
          </section>
        )
      })}

      {data.modules.length < MAX_MODULES && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            addModule()
          }}
        >
          <Input
            value={newModule}
            onChange={(e) => setNewModule(e.target.value)}
            maxLength={120}
            placeholder="Название нового модуля"
            aria-label="Название нового модуля"
          />
          <Button type="submit" variant="outline" disabled={busy || !newModule.trim()} className="shrink-0">
            <Plus className="size-4" /> Добавить модуль
          </Button>
        </form>
      )}

      <RenameModal module={renaming} onClose={() => setRenaming(null)} onSave={(title) => act(() => coursesService.renameModule(renaming!.id, title))} />
      {lessonTarget && (
        <LessonModal
          key={lessonTarget.lesson?.id ?? `new-${lessonTarget.moduleId}`}
          courseId={courseId}
          target={lessonTarget}
          nextPosition={lessonsOf(lessonTarget.moduleId).reduce((p, l) => Math.max(p, l.position + 1), 0)}
          onClose={() => setLessonTarget(null)}
          onSaved={refresh}
        />
      )}
    </div>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-40',
        danger ? 'hover:text-danger' : 'hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

function RenameModal({
  module,
  onClose,
  onSave,
}: {
  module: CourseModuleRow | null
  onClose: () => void
  onSave: (title: string) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [prev, setPrev] = useState<string | null>(null)
  if ((module?.id ?? null) !== prev) {
    setPrev(module?.id ?? null)
    setTitle(module?.title ?? '')
  }
  const save = async () => {
    if (!title.trim()) return
    await onSave(title)
    onClose()
  }
  return (
    <Modal
      open={!!module}
      onClose={onClose}
      title="Название модуля"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={save} disabled={!title.trim()}>
            Сохранить
          </Button>
        </>
      }
    >
      <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label="Название модуля" />
    </Modal>
  )
}

// --- Урок ------------------------------------------------------------------------------

type DraftQuestion = { q: string; options: string[]; correct: number[] }

const emptyQuestion = (): DraftQuestion => ({ q: '', options: ['', ''], correct: [] })

function LessonModal({
  courseId,
  target,
  nextPosition,
  onClose,
  onSaved,
}: {
  courseId: string
  target: LessonTarget
  nextPosition: number
  onClose: () => void
  onSaved: () => Promise<unknown>
}) {
  const l = target.lesson
  const toast = useToast()
  const { run, pending } = useSubmitLock()
  const [title, setTitle] = useState(l?.title ?? '')
  const [kind, setKind] = useState<LessonKind>(l?.kind ?? 'text')
  const [content, setContent] = useState(l?.content ?? '')
  const [videoUrl, setVideoUrl] = useState(l?.video_url ?? '')
  const [duration, setDuration] = useState(l?.duration_minutes?.toString() ?? '')
  const [preview, setPreview] = useState(l?.is_preview ?? false)
  const [quiz, setQuiz] = useState<DraftQuestion[]>(() => (l?.quiz?.length ? l.quiz.map((q) => ({ ...q })) : [emptyQuestion()]))
  const [error, setError] = useState<string | null>(null)

  const validate = (): string | null => {
    if (!title.trim()) return 'Введите название урока'
    if (duration && !/^\d{1,3}$/.test(duration.trim())) return 'Длительность — целое число минут'
    if (duration && Number(duration) > 600) return 'Длительность — не больше 600 минут'
    if (kind === 'text' && !content.trim()) return 'Добавьте текст урока'
    if (kind === 'assignment' && !content.trim()) return 'Опишите задание'
    if (kind === 'video' && !/^https?:\/\/\S+$/i.test(videoUrl.trim())) return 'Укажите ссылку на видео (https://…)'
    if (kind === 'quiz') {
      if (quiz.length === 0) return 'Добавьте хотя бы один вопрос'
      for (const [i, q] of quiz.entries()) {
        if (!q.q.trim()) return `Вопрос ${i + 1}: введите текст вопроса`
        if (q.options.filter((o) => o.trim()).length < 2) return `Вопрос ${i + 1}: нужно минимум 2 варианта ответа`
        if (q.options.some((o) => !o.trim())) return `Вопрос ${i + 1}: заполните или удалите пустой вариант`
        if (q.correct.length === 0) return `Вопрос ${i + 1}: отметьте верный ответ`
      }
    }
    return null
  }

  const save = () =>
    run(async () => {
      const problem = validate()
      setError(problem)
      if (problem) return
      const quizValue: QuizQuestion[] | null =
        kind === 'quiz'
          ? quiz.map((q) => ({ q: q.q.trim(), options: q.options.map((o) => o.trim()), correct: [...q.correct].sort((a, b) => a - b) }))
          : null
      try {
        await coursesService.saveLesson(courseId, l?.id ?? null, {
          module_id: target.moduleId,
          title: title.trim(),
          kind,
          content: content.trim() || null,
          video_url: kind === 'video' ? videoUrl.trim() : null,
          duration_minutes: duration.trim() ? Number(duration) : null,
          is_preview: preview,
          quiz: quizValue,
          ...(l ? {} : { position: nextPosition }),
        })
        toast.success(l ? 'Урок сохранён' : 'Урок добавлен')
        await onSaved()
        onClose()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  const contentLabel = kind === 'text' ? 'Текст урока' : kind === 'assignment' ? 'Задание' : kind === 'video' ? 'Описание и материалы' : 'Вступление к тесту'
  const contentRequired = kind === 'text' || kind === 'assignment'
  const embeddable = kind === 'video' && !!videoEmbedUrl(videoUrl.trim())

  return (
    <Modal
      open
      onClose={onClose}
      title={l ? 'Редактирование урока' : 'Новый урок'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={save} loading={pending}>
            {l ? 'Сохранить' : 'Добавить урок'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Field label="Название урока" htmlFor="lesson-title" required>
            <Input id="lesson-title" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Тип урока" htmlFor="lesson-kind" required>
            <Select id="lesson-kind" value={kind} onChange={(e) => setKind(e.target.value as LessonKind)}>
              {(Object.keys(LESSON_KIND_LABELS) as LessonKind[]).map((k) => (
                <option key={k} value={k}>
                  {LESSON_KIND_LABELS[k]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {kind === 'video' && (
          <Field
            label="Ссылка на видео"
            htmlFor="lesson-video"
            required
            hint={
              videoUrl.trim()
                ? embeddable
                  ? 'Видео будет встроено в урок'
                  : 'Видео откроется по ссылке. Встраиваются ссылки YouTube и Vimeo'
                : 'YouTube, Vimeo или любая другая ссылка'
            }
          >
            <Input id="lesson-video" type="url" maxLength={1000} placeholder="https://www.youtube.com/watch?v=…" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
          </Field>
        )}

        <Field
          label={contentLabel}
          htmlFor="lesson-content"
          required={contentRequired}
          optional={!contentRequired}
          hint={`${content.length} / 50 000 · Код оформляйте блоком между строками \`\`\``}
        >
          <Textarea
            id="lesson-content"
            rows={kind === 'text' ? 12 : 5}
            maxLength={50000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="font-[inherit]"
          />
        </Field>

        {kind === 'quiz' && <QuizEditor value={quiz} onChange={setQuiz} />}

        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <Field label="Длительность, минут" htmlFor="lesson-duration" optional>
            <Input id="lesson-duration" inputMode="numeric" maxLength={3} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </Field>
          <Switch
            checked={preview}
            onChange={setPreview}
            label="Бесплатный урок-превью"
            description="Доступен всем, без записи на курс"
          />
        </div>
      </div>
    </Modal>
  )
}

function QuizEditor({ value, onChange }: { value: DraftQuestion[]; onChange: (v: DraftQuestion[]) => void }) {
  const update = (i: number, patch: Partial<DraftQuestion>) => onChange(value.map((q, j) => (j === i ? { ...q, ...patch } : q)))

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Вопросы теста</p>
        <p className="text-[12px] text-subtle">Отметьте верные варианты. Проходной балл — 70%</p>
      </div>
      {value.map((q, i) => (
        <div key={i} className="space-y-2.5 rounded-xl border border-border p-3.5">
          <div className="flex items-start gap-2">
            <Textarea
              rows={2}
              maxLength={500}
              value={q.q}
              onChange={(e) => update(i, { q: e.target.value })}
              placeholder={`Вопрос ${i + 1}`}
              aria-label={`Текст вопроса ${i + 1}`}
            />
            <IconButton label="Удалить вопрос" onClick={() => onChange(value.filter((_, j) => j !== i))} disabled={value.length === 1} danger>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
          {q.options.map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-[var(--color-primary)]"
                checked={q.correct.includes(oi)}
                onChange={() =>
                  update(i, { correct: q.correct.includes(oi) ? q.correct.filter((c) => c !== oi) : [...q.correct, oi] })
                }
                aria-label={`Вариант ${oi + 1} — верный`}
              />
              <Input
                value={opt}
                maxLength={300}
                onChange={(e) => update(i, { options: q.options.map((o, k) => (k === oi ? e.target.value : o)) })}
                placeholder={`Вариант ${oi + 1}`}
                aria-label={`Вариант ответа ${oi + 1}`}
              />
              <IconButton
                label="Удалить вариант"
                onClick={() =>
                  update(i, {
                    options: q.options.filter((_, k) => k !== oi),
                    correct: q.correct.filter((c) => c !== oi).map((c) => (c > oi ? c - 1 : c)),
                  })
                }
                disabled={q.options.length <= 2}
              >
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          ))}
          {q.options.length < 8 && (
            <Button variant="ghost" size="sm" onClick={() => update(i, { options: [...q.options, ''] })}>
              <Plus className="size-4" /> Вариант ответа
            </Button>
          )}
        </div>
      ))}
      {value.length < 30 && (
        <Button variant="outline" size="sm" onClick={() => onChange([...value, emptyQuestion()])}>
          <Plus className="size-4" /> Добавить вопрос
        </Button>
      )}
    </div>
  )
}
