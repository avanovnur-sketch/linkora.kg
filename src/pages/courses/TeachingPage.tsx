import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ClipboardCheck, Eye, GraduationCap, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Users } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { COURSE_STATUS_LABELS, courseDirectionLabel } from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatCoursePrice, formatLessons } from '@/features/courses/format'
import { formatPublished } from '@/features/jobs/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import type { Enums } from '@/types/database'
import type { TeachingCourse } from '@/types/courses'

const STATUS_TONES = { draft: 'neutral', published: 'success', sold: 'success', archived: 'warning' } as const

/** Кабинет преподавателя: свои курсы, заявки и работы на проверку */
export default function TeachingPage() {
  const { user } = useAuth()
  const query = useQuery({ queryKey: queryKeys.teaching(user!.id), queryFn: coursesService.teaching })

  return (
    <>
      <PageHeader
        title="Преподавание"
        description="Ваши курсы, заявки студентов и домашние задания на проверку."
        action={
          <Link to={ROUTES.coursesNew}>
            <Button>
              <Plus className="size-4" /> Создать курс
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
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="size-5" />}
          title="У вас пока нет курсов"
          description="Создайте курс: опишите его, соберите программу из модулей и уроков — текст, видео, тесты и задания с проверкой."
          action={
            <Link to={ROUTES.coursesNew}>
              <Button size="sm">
                <Plus className="size-4" /> Создать курс
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {query.data.map((c) => (
            <CourseRow key={c.id} course={c} />
          ))}
        </div>
      )}
    </>
  )
}

function CourseRow({ course: c }: { course: TeachingCourse }) {
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(success)
      await queryClient.invalidateQueries({ queryKey: queryKeys.coursesAll() })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const setStatus = (s: Enums<'listing_status'>, msg: string) => act(() => coursesService.setStatus(c.id, s), msg)

  const archive = async () => {
    const ok = await confirm({
      title: 'Снять курс с публикации?',
      description: 'Он пропадёт из каталога, новые студенты не смогут записаться. Уже записанные продолжат обучение.',
      confirmLabel: 'Снять',
      tone: 'primary',
    })
    if (ok) await setStatus('archived', 'Курс снят с публикации')
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Удалить курс?', description: 'Курс и вся его программа будут удалены безвозвратно.' })
    if (ok) await act(() => coursesService.remove(c.id), 'Курс удалён')
  }

  const items: MenuItem[] = [
    { label: 'Открыть', icon: <Eye className="size-4" />, onSelect: () => navigate(ROUTES.courseDetail(c.id)) },
    { label: 'Редактировать', icon: <Pencil className="size-4" />, onSelect: () => navigate(ROUTES.courseEdit(c.id)) },
  ]
  if (c.status === 'published') items.push({ label: 'Снять с публикации', icon: <Archive className="size-4" />, onSelect: archive })
  if (c.status === 'archived') {
    items.push({ label: 'Опубликовать снова', icon: <RotateCcw className="size-4" />, onSelect: () => setStatus('published', 'Курс снова опубликован') })
  }
  items.push({ type: 'separator' }, { label: 'Удалить', icon: <Trash2 className="size-4" />, onSelect: remove, danger: true })

  const needsAttention = c.pending_count + c.submissions_count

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
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={ROUTES.courseDetail(c.id)} className="text-[16px] font-semibold hover:text-primary">
                {c.title}
              </Link>
              <Badge tone={STATUS_TONES[c.status]}>{COURSE_STATUS_LABELS[c.status]}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              {courseDirectionLabel(c.direction)} · {formatCoursePrice(c)} · {formatLessons(c.lessons_count)}
            </p>
            <p className="mt-1 text-[13px] text-subtle">
              Студентов: {c.students_count} · Завершили: {c.completed_count} ·{' '}
              {c.published_at ? `опубликован ${formatPublished(c.published_at)}` : `изменён ${formatPublished(c.updated_at)}`}
            </p>
            {needsAttention > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.pending_count > 0 && <Badge tone="warning">Новых заявок: {c.pending_count}</Badge>}
                {c.submissions_count > 0 && (
                  <Badge tone="primary">
                    <ClipboardCheck className="size-3.5" /> На проверку: {c.submissions_count}
                  </Badge>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {c.status === 'draft' ? (
              <Link to={ROUTES.courseEdit(c.id)}>
                <Button size="sm">
                  <Pencil className="size-4" /> Продолжить
                </Button>
              </Link>
            ) : (
              <Link to={ROUTES.courseStudents(c.id)}>
                <Button variant={needsAttention ? 'primary' : 'outline'} size="sm">
                  <Users className="size-4" /> Студенты
                </Button>
              </Link>
            )}
            <DropdownMenu
              label="Действия с курсом"
              trigger={(props) => (
                <Button {...props} variant="ghost" size="icon" aria-label="Действия с курсом" disabled={busy}>
                  <MoreHorizontal className="size-5" />
                </Button>
              )}
              items={items}
            />
          </div>
        </div>
      </div>
    </Card>
  )
}
