import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, ChevronDown, ExternalLink, MessagesSquare, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { APPLICATION_STATUS_LABELS, APPLICATION_STATUSES, EMPLOYER_STATUSES } from '@/constants/jobs'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime, formatPublished, toDateTimeLocal } from '@/features/jobs/format'
import { ApplicationStatusBadge } from '@/features/jobs/StatusBadges'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobsService } from '@/services/jobs.service'
import type { Enums } from '@/types/database'
import type { Candidate } from '@/types/jobs'

type Status = Enums<'application_status'>

export default function CandidatesPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const jobFilter = params.get('job') ?? ''
  const statusFilter = (params.get('status') ?? '') as Status | ''
  const query = useQuery({ queryKey: queryKeys.candidates(user!.id), queryFn: () => jobsService.candidates() })
  const all = useMemo(() => query.data ?? [], [query.data])

  const jobs = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of all) m.set(c.job.id, c.job.title)
    return [...m.entries()]
  }, [all])

  const list = all.filter((c) => (!jobFilter || c.job_id === jobFilter) && (!statusFilter || c.status === statusFilter))

  const setFilter = (key: 'job' | 'status', value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader title="Кандидаты" description="Отклики на ваши вакансии: профиль, письмо, статус и приглашение на собеседование." />
      {query.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="size-5" />}
          title="Откликов пока нет"
          description="Когда специалисты откликнутся на ваши вакансии, они появятся здесь."
          action={
            <Link to={ROUTES.jobsMy}>
              <Button size="sm" variant="outline">
                Мои вакансии
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select aria-label="Вакансия" value={jobFilter} onChange={(e) => setFilter('job', e.target.value)}>
              <option value="">Все вакансии</option>
              {jobs.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </Select>
            <Select aria-label="Статус" value={statusFilter} onChange={(e) => setFilter('status', e.target.value)}>
              <option value="">Все статусы</option>
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {APPLICATION_STATUS_LABELS[s]} · {all.filter((c) => c.status === s && (!jobFilter || c.job_id === jobFilter)).length}
                </option>
              ))}
            </Select>
          </div>
          {list.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">По выбранным фильтрам откликов нет.</p>
          ) : (
            list.map((c) => <CandidateCard key={c.id} candidate={c} showJob={!jobFilter} />)
          )}
        </div>
      )}
    </>
  )
}

function CandidateCard({ candidate: c, showJob }: { candidate: Candidate; showJob: boolean }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const markedRef = useRef(false)
  const closed = c.status === 'withdrawn'

  // Открыли новый отклик — помечаем «Просмотрен»
  useEffect(() => {
    if (!open || c.status !== 'new' || markedRef.current) return
    markedRef.current = true
    jobsService
      .setApplicationStatus(c.id, 'viewed')
      .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() }))
      .catch((e) => toast.error(getErrorMessage(e)))
  }, [open, c.id, c.status, queryClient, toast])

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={c.applicant_avatar_url} name={c.applicant_name} size={44} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{c.applicant_name}</p>
            {c.applicant_headline && <p className="truncate text-sm text-muted">{c.applicant_headline}</p>}
            {showJob && (
              <Link to={ROUTES.jobDetail(c.job.id)} className="text-[13px] text-subtle hover:text-primary">
                {c.job.title}
              </Link>
            )}
          </div>
        </div>
        <ApplicationStatusBadge status={c.status} />
      </div>

      {c.status === 'interview' && c.interview_at && (
        <div className="mt-4 rounded-xl bg-warning-soft px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <CalendarClock className="size-4 text-warning" /> Собеседование: {formatDateTime(c.interview_at)}
          </p>
          {c.interview_details && <p className="mt-1 whitespace-pre-line text-muted">{c.interview_details}</p>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-subtle">
        <span>Откликнулся {formatPublished(c.created_at)}</span>
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Подробнее <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          </Button>
          {c.applicant_username && (
            <>
              <a href={ROUTES.publicProfile(c.applicant_username)} target="_blank" rel="noreferrer">
                <Button variant="ghost" size="sm">
                  Профиль <ExternalLink className="size-3.5" />
                </Button>
              </a>
              <Link to={ROUTES.messageTo(c.applicant_username)}>
                <Button variant="ghost" size="sm">
                  <MessagesSquare className="size-4" /> Написать
                </Button>
              </Link>
            </>
          )}
          {!closed && (
            <Button variant="outline" size="sm" onClick={() => setModal(true)}>
              Изменить статус
            </Button>
          )}
        </div>
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t border-border pt-3 text-sm">
          {c.cover_letter ? (
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Сопроводительное письмо</p>
              <p className="mt-1 whitespace-pre-line">{c.cover_letter}</p>
            </div>
          ) : (
            <p className="text-muted">Без сопроводительного письма.</p>
          )}
          {c.contact && (
            <p>
              <span className="text-muted">Контакт:</span> {c.contact}
            </p>
          )}
          {c.employer_message && (
            <div className="rounded-xl bg-surface-2 px-4 py-3">
              <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Ваше сообщение кандидату</p>
              <p className="mt-1 whitespace-pre-line">{c.employer_message}</p>
            </div>
          )}
        </div>
      )}

      {modal && <StatusModal candidate={c} onClose={() => setModal(false)} />}
    </Card>
  )
}

function StatusModal({ candidate: c, onClose }: { candidate: Candidate; onClose: () => void }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [status, setStatus] = useState<Status>(EMPLOYER_STATUSES.includes(c.status) ? c.status : 'interview')
  const [message, setMessage] = useState(c.employer_message ?? '')
  const [interviewAt, setInterviewAt] = useState(toDateTimeLocal(c.interview_at))
  const [details, setDetails] = useState(c.interview_details ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = () =>
    run(async () => {
      setError(null)
      if (status === 'interview' && !interviewAt) {
        setError('Укажите дату и время собеседования.')
        return
      }
      try {
        await jobsService.setApplicationStatus(c.id, status, {
          message,
          interviewAt: status === 'interview' ? new Date(interviewAt).toISOString() : undefined,
          interviewDetails: status === 'interview' ? details : undefined,
        })
        await queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })
        toast.success(status === 'interview' ? 'Приглашение отправлено' : 'Статус обновлён')
        onClose()
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  return (
    <Modal
      open
      onClose={onClose}
      title="Статус отклика"
      description={`${c.applicant_name} · ${c.job.title}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Статус" htmlFor="app-status" required>
          <Select id="app-status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {EMPLOYER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {APPLICATION_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        {status === 'interview' && (
          <>
            <Field label="Дата и время собеседования" htmlFor="interview-at" required>
              <Input id="interview-at" type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} />
            </Field>
            <Field label="Детали" htmlFor="interview-details" optional hint="Ссылка на звонок, адрес офиса, с кем встреча">
              <Textarea id="interview-details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Сообщение кандидату" htmlFor="employer-message" optional hint="Кандидат увидит его в «Моих откликах»">
          <Textarea id="employer-message" rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
