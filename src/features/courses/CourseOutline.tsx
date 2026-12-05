import { Link } from 'react-router'
import { CircleCheck, ClipboardCheck, FileText, ListChecks, Lock, PlayCircle } from 'lucide-react'
import { Badge } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/cn'
import type { LessonKind } from '@/types/database'
import type { OutlineModule } from '@/types/courses'
import { formatMinutes } from './format'

const KIND_ICONS = { text: FileText, video: PlayCircle, quiz: ListChecks, assignment: ClipboardCheck } as const

export function LessonKindIcon({ kind, className }: { kind: LessonKind; className?: string }) {
  const Icon = KIND_ICONS[kind]
  return <Icon className={cn('size-4 shrink-0', className)} aria-hidden />
}

/**
 * Программа курса. Уроки кликабельны, если открыты пользователю
 * (автор, студент или урок-превью); остальные показаны с замком.
 */
export function CourseOutline({
  courseId,
  modules,
  fullAccess,
  currentLessonId,
  compact,
}: {
  courseId: string
  modules: OutlineModule[]
  fullAccess: boolean
  currentLessonId?: string
  compact?: boolean
}) {
  if (modules.length === 0) return <p className="text-sm text-muted">Программа пока не опубликована.</p>

  // Сквозная нумерация уроков: сколько уроков в предыдущих модулях
  const offsets = modules.map((_, i) => modules.slice(0, i).reduce((s, m) => s + m.lessons.length, 0))
  return (
    <ol className={cn('space-y-4', compact && 'space-y-3')}>
      {modules.map((m, mi) => (
        <li key={m.id}>
          <p className={cn('font-semibold', compact ? 'text-[13px]' : 'text-[14.5px]')}>
            <span className="text-subtle">Модуль {mi + 1}.</span> {m.title}
          </p>
          {m.lessons.length === 0 ? (
            <p className="mt-1 text-[13px] text-subtle">Уроков пока нет</p>
          ) : (
            <ul className="mt-1.5 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {m.lessons.map((l, li) => {
                const n = offsets[mi] + li + 1
                const open = fullAccess || l.is_preview
                const current = l.id === currentLessonId
                const body = (
                  <>
                    {l.completed ? (
                      <CircleCheck className="size-4 shrink-0 text-success" aria-label="Пройден" />
                    ) : (
                      <LessonKindIcon kind={l.kind} className="text-subtle" />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-subtle">{n}.</span> {l.title}
                    </span>
                    {!compact && l.duration_minutes ? (
                      <span className="shrink-0 text-[12px] text-subtle">{formatMinutes(l.duration_minutes)}</span>
                    ) : null}
                    {!fullAccess && l.is_preview && <Badge tone="primary">Бесплатно</Badge>}
                    {!open && <Lock className="size-3.5 shrink-0 text-subtle" aria-label="Доступно после записи" />}
                  </>
                )
                const cls = cn(
                  'flex items-center gap-2.5 px-3 text-[13.5px]',
                  compact ? 'py-2' : 'py-2.5',
                  current && 'bg-primary-soft font-medium text-primary',
                )
                return (
                  <li key={l.id}>
                    {open ? (
                      <Link
                        to={ROUTES.courseLesson(courseId, l.id)}
                        aria-current={current ? 'page' : undefined}
                        className={cn(cls, !current && 'hover:bg-surface-2')}
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className={cn(cls, 'text-muted')}>{body}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  )
}
