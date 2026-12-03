import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, CalendarClock, ChevronDown, Send } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime, formatPublished, formatSalary } from '@/features/jobs/format'
import { ApplicationStatusBadge, JobStatusBadge } from '@/features/jobs/StatusBadges'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobsService } from '@/services/jobs.service'
import type { MyApplication } from '@/types/jobs'

type Tab = 'active' | 'archive'
const ARCHIVE: MyApplication['status'][] = ['rejected', 'withdrawn', 'hired']

export default function MyApplicationsPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('active')
  const query = useQuery({ queryKey: queryKeys.myApplications(user!.id), queryFn: () => jobsService.myApplications() })
  const all = query.data ?? []
  const active = all.filter((a) => !ARCHIVE.includes(a.status))
  const archive = all.filter((a) => ARCHIVE.includes(a.status))
  const list = tab === 'active' ? active : archive

  return (
    <>
      <PageHeader title="Мои отклики" description="Статусы откликов и приглашения на собеседования." />
      {query.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<Send className="size-5" />}
          title="Вы ещё не откликались"
          description="Найдите подходящую вакансию и отправьте отклик — здесь появится его статус."
          action={
            <Link to={ROUTES.jobs}>
              <Button size="sm">Найти вакансии</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="inline-flex rounded-xl border border-border bg-surface p-1" role="tablist">
            {(
              [
                ['active', `Активные · ${active.length}`],
                ['archive', `Завершённые · ${archive.length}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
                  tab === id ? 'bg-primary-soft text-primary' : 'text-muted hover:text-fg',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Здесь пока пусто.</p>
          ) : (
            list.map((a) => <ApplicationCard key={a.id} app={a} />)
          )}
        </div>
      )}
    </>
  )
}

function ApplicationCard({ app }: { app: MyApplication }) {
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const job = app.job

  const withdraw = async () => {
    const ok = await confirm({
      title: 'Отозвать отклик?',
      description: 'Компания увидит, что вы отозвали отклик.',
      confirmLabel: 'Отозвать',
    })
    if (!ok) return
    setBusy(true)
    try {
      await jobsService.withdraw(app.id)
      toast.success('Отклик отозван')
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={ROUTES.jobDetail(job.id)} className="text-[16px] font-semibold hover:text-primary">
            {job.title}
          </Link>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <Avatar src={job.company.avatar_url} name={job.company.name} size={20} square />
            {job.company.name}
            {job.company.is_verified && <BadgeCheck className="size-3.5 text-primary" />}
            <span>· {formatSalary(job)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {job.status !== 'published' && <JobStatusBadge status={job.status} />}
          <ApplicationStatusBadge status={app.status} forApplicant />
        </div>
      </div>

      {app.status === 'interview' && app.interview_at && (
        <div className="mt-4 rounded-xl bg-warning-soft px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <CalendarClock className="size-4 text-warning" /> Собеседование: {formatDateTime(app.interview_at)}
          </p>
          {app.interview_details && <p className="mt-1 whitespace-pre-line text-muted">{app.interview_details}</p>}
        </div>
      )}
      {app.employer_message && (
        <div className="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Сообщение компании</p>
          <p className="mt-1 whitespace-pre-line">{app.employer_message}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-subtle">
        <span>
          Отправлен {formatPublished(app.created_at)}
          {app.status_changed_at !== app.created_at && app.status !== 'new' && <> · статус обновлён {formatPublished(app.status_changed_at)}</>}
        </span>
        <div className="flex gap-1">
          {(app.cover_letter || app.contact) && (
            <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              Мой отклик <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
            </Button>
          )}
          {!ARCHIVE.includes(app.status) && (
            <Button variant="ghost" size="sm" onClick={withdraw} loading={busy}>
              Отозвать
            </Button>
          )}
        </div>
      </div>
      {open && (app.cover_letter || app.contact) && (
        <div className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
          {app.cover_letter && <p className="whitespace-pre-line">{app.cover_letter}</p>}
          {app.contact && <p className="text-muted">Контакт: {app.contact}</p>}
        </div>
      )}
    </Card>
  )
}
