import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpToLine, CalendarPlus, ClipboardList, Eye, Lock, MoreHorizontal, Pencil, Pin, Plus, RotateCcw, Trash2, UsersRound } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu } from '@/components/ui/Popover'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { EMPLOYMENT_LABELS, EXPERIENCE_LABELS } from '@/constants/jobs'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDay, isFeaturedNow } from '@/features/billing/format'
import { PromoteDialog } from '@/features/billing/PromoteDialog'
import { formatPublished, formatSalary } from '@/features/jobs/format'
import { jobLifetime } from '@/features/jobs/lifetime'
import { JobStatusBadge } from '@/features/jobs/StatusBadges'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { billingService } from '@/services/billing.service'
import { jobsService } from '@/services/jobs.service'
import type { Enums, JobRow } from '@/types/database'
import { pluralize } from '@/utils/format'

export default function MyJobsPage() {
  const { user } = useAuth()
  const jobs = useQuery({ queryKey: queryKeys.myJobs(user!.id), queryFn: () => jobsService.listMine(user!.id) })
  const candidates = useQuery({ queryKey: queryKeys.candidates(user!.id), queryFn: () => jobsService.candidates() })
  // Кнопку «Закрепить» показываем, только когда администратор включил услуги и заполнил реквизиты
  const catalog = useQuery({ queryKey: queryKeys.billingCatalog(), queryFn: billingService.catalog })
  const canPromote = !!catalog.data?.payments_enabled && (catalog.data?.products.length ?? 0) > 0
  const [promoting, setPromoting] = useState<JobRow | null>(null)

  const newByJob = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of candidates.data ?? []) if (c.status === 'new') m.set(c.job_id, (m.get(c.job_id) ?? 0) + 1)
    return m
  }, [candidates.data])

  return (
    <>
      <PageHeader
        title="Мои вакансии"
        description="Черновики, опубликованные и закрытые вакансии вашей компании."
        action={
          <Link to={ROUTES.jobsNew}>
            <Button>
              <Plus className="size-4" /> Новая вакансия
            </Button>
          </Link>
        }
      />
      {jobs.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : jobs.isError ? (
        <ErrorState description={getErrorMessage(jobs.error)} onRetry={() => jobs.refetch()} />
      ) : jobs.data.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-5" />}
          title="Вакансий пока нет"
          description="Разместите первую вакансию — специалисты увидят её в каталоге и смогут откликнуться."
          action={
            <Link to={ROUTES.jobsNew}>
              <Button size="sm">
                <Plus className="size-4" /> Создать вакансию
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {jobs.data.map((job) => (
            <MyJobCard
              key={job.id}
              job={job}
              newCount={newByJob.get(job.id) ?? 0}
              onPromote={canPromote ? () => setPromoting(job) : undefined}
            />
          ))}
        </div>
      )}
      <PromoteDialog job={promoting} onClose={() => setPromoting(null)} />
    </>
  )
}

function MyJobCard({ job, newCount, onPromote }: { job: JobRow; newCount: number; onPromote?: () => void }) {
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(success)
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const setStatus = (status: Enums<'job_status'>, success: string) => act(() => jobsService.setStatus(job.id, status), success)

  const close = async () => {
    const ok = await confirm({
      title: 'Закрыть вакансию?',
      description: 'Она останется в каталоге с пометкой «Закрыта», новые отклики приниматься не будут. Открыть снова можно в любой момент.',
      confirmLabel: 'Закрыть',
      tone: 'primary',
    })
    if (ok) await setStatus('closed', 'Вакансия закрыта')
  }

  const remove = async () => {
    const ok = await confirm({ title: 'Удалить вакансию?', description: 'Вакансия будет удалена безвозвратно.' })
    if (ok) await act(() => jobsService.remove(job.id), 'Вакансия удалена')
  }

  const extend = () =>
    act(async () => {
      await jobsService.extend(job.id)
    }, 'Вакансия продлена на 30 дней')

  const bump = () =>
    act(async () => {
      await jobsService.bump(job.id)
    }, 'Вакансия поднята наверх каталога')

  const life = jobLifetime(job)
  const featured = job.status === 'published' && isFeaturedNow(job.featured_until)
  const meta = [EMPLOYMENT_LABELS[job.employment_type], EXPERIENCE_LABELS[job.experience_level], job.city].filter(Boolean).join(' · ')

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={ROUTES.jobDetail(job.id)} className="text-[16px] font-semibold hover:text-primary">
              {job.title}
            </Link>
            <JobStatusBadge status={job.status} />
            {featured && (
              <Badge tone="primary">
                <Pin className="size-3" aria-hidden /> Закреплена до {formatDay(job.featured_until)}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            {formatSalary(job)} · {meta}
          </p>
          <p className="mt-1 text-[13px] text-subtle">
            {job.status === 'draft'
              ? `Черновик создан ${formatPublished(job.created_at)}`
              : job.status === 'closed'
                ? `Закрыта ${formatPublished(job.closed_at)}`
                : `Опубликована ${formatPublished(job.published_at)}`}
            {job.status === 'published' && job.bumped_at && ` · поднята ${formatPublished(job.bumped_at)}`}
          </p>
          {life && (
            <p className={cn('mt-1 text-[13px]', life.expired || life.soon ? 'font-medium text-warning' : 'text-subtle')}>
              {life.expired
                ? 'Срок вышел — вакансия скоро закроется. Продлите её, если поиск ещё идёт.'
                : `Активна до ${life.expiresLabel} · ещё ${life.daysLeft} ${pluralize(life.daysLeft, ['день', 'дня', 'дней'])}`}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {life && (life.expired || life.soon) && (
            <Button size="sm" loading={busy} onClick={extend}>
              <CalendarPlus className="size-4" /> Продлить
            </Button>
          )}
          {life && !life.expired && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !life.canBump}
              onClick={bump}
              title={life.canBump ? 'Поднять вакансию наверх каталога' : `Поднять снова можно после ${life.nextBumpLabel}`}
            >
              <ArrowUpToLine className="size-4" /> Поднять
            </Button>
          )}
          {onPromote && life && !life.expired && (
            <Button variant="outline" size="sm" disabled={busy} onClick={onPromote} title="Закрепить первой в каталоге (платно)">
              <Pin className="size-4" /> {featured ? 'Продлить закрепление' : 'Закрепить'}
            </Button>
          )}
          {job.status !== 'draft' && (
            <Link to={`${ROUTES.jobsCandidates}?job=${job.id}`}>
              <Button variant="outline" size="sm">
                <UsersRound className="size-4" />
                {job.applications_count} {pluralize(job.applications_count, ['отклик', 'отклика', 'откликов'])}
                {newCount > 0 && <Badge tone="primary">+{newCount}</Badge>}
              </Button>
            </Link>
          )}
          {job.status === 'draft' && (
            <Button size="sm" loading={busy} onClick={() => setStatus('published', 'Вакансия опубликована')}>
              Опубликовать
            </Button>
          )}
          <DropdownMenu
            label="Действия с вакансией"
            trigger={(props) => (
              <Button {...props} variant="ghost" size="icon" aria-label="Действия с вакансией" disabled={busy}>
                <MoreHorizontal className="size-5" />
              </Button>
            )}
            items={[
              { label: 'Открыть', icon: <Eye className="size-4" />, onSelect: () => navigate(ROUTES.jobDetail(job.id)) },
              { label: 'Редактировать', icon: <Pencil className="size-4" />, onSelect: () => navigate(ROUTES.jobEdit(job.id)) },
              ...(life?.canExtend && !life.soon && !life.expired
                ? [{ label: 'Продлить на 30 дней', icon: <CalendarPlus className="size-4" />, onSelect: extend }]
                : []),
              ...(job.status === 'published'
                ? [{ label: 'Закрыть вакансию', icon: <Lock className="size-4" />, onSelect: close }]
                : job.status === 'closed'
                  ? [{ label: 'Открыть снова', icon: <RotateCcw className="size-4" />, onSelect: () => setStatus('published', 'Вакансия снова открыта') }]
                  : []),
              ...(job.applications_count === 0
                ? [{ label: 'Удалить', icon: <Trash2 className="size-4" />, onSelect: remove, danger: true }]
                : []),
            ]}
          />
        </div>
      </div>
    </Card>
  )
}
