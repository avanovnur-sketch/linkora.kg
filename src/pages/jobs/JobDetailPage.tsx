import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CalendarClock,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Pencil,
  Send,
  UsersRound,
} from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card, EmptyState, ProgressBar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { EMPLOYMENT_LABELS, EXPERIENCE_LABELS } from '@/constants/jobs'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { ApplyModal } from '@/features/jobs/ApplyModal'
import { FavoriteButton } from '@/features/jobs/FavoriteButton'
import { formatDateTime, formatLocation, formatPublished, formatSalary } from '@/features/jobs/format'
import { ApplicationStatusBadge, JobStatusBadge } from '@/features/jobs/StatusBadges'
import { computeJobMatch, matchTone, useMySkillSet } from '@/features/jobs/useJobMatch'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobsService } from '@/services/jobs.service'
import type { JobDetail } from '@/types/jobs'

export default function JobDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.job(id, user?.id ?? null),
    queryFn: () => jobsService.get(id),
    enabled: /^[0-9a-f-]{36}$/i.test(id),
  })
  usePageTitle(query.data?.title)

  if (!/^[0-9a-f-]{36}$/i.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<Briefcase className="size-5" />}
        title="Вакансия не найдена"
        description="Возможно, её удалили или ссылка неверна."
        action={
          <Link to={ROUTES.jobs}>
            <Button variant="outline" size="sm">
              Все вакансии
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <JobView job={query.data} />
}

function JobView({ job }: { job: JobDetail }) {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [applyOpen, setApplyOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const app = job.my_application
  const location = formatLocation(job)

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })

  const withdraw = async () => {
    if (!app) return
    const ok = await confirm({
      title: 'Отозвать отклик?',
      description: 'Компания увидит, что вы отозвали отклик. Позже можно откликнуться снова, пока вакансия открыта.',
      confirmLabel: 'Отозвать',
    })
    if (!ok) return
    setWithdrawing(true)
    try {
      await jobsService.withdraw(app.id)
      toast.success('Отклик отозван')
      await refresh()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setWithdrawing(false)
    }
  }

  /** Что показать вместо кнопки «Откликнуться» */
  let applyHint: ReactNode = null
  if (!job.can_apply && !job.is_owner && job.status === 'published' && (!app || app.status === 'withdrawn')) {
    if (!user) {
      applyHint = (
        <Button
          size="lg"
          className="w-full"
          onClick={() => navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.jobDetail(job.id))}`)}
        >
          <Send className="size-4" /> Войти и откликнуться
        </Button>
      )
    } else if (profile?.account_type === 'company') {
      applyHint = <p className="text-[13px] text-muted">Откликаться могут аккаунты специалистов.</p>
    } else {
      applyHint = (
        <Alert tone="info" title="Заполните анкету специалиста">
          Откликаться можно после завершения анкеты. <Link to={ROUTES.onboarding}>Перейти к анкете</Link>
        </Alert>
      )
    }
  }

  return (
    <div className="space-y-6">
      <Link to={ROUTES.jobs} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все вакансии
      </Link>

      {job.is_owner && (
        <Alert tone="info" title="Это ваша вакансия">
          Так её видят специалисты. <Link to={ROUTES.jobsMy}>Управление вакансиями</Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              {job.status !== 'published' && <JobStatusBadge status={job.status} />}
            </div>
            <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[28px]">{job.title}</h1>
            <p className="mt-2 text-lg font-semibold">{formatSalary(job)}</p>

            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              {location && <Meta icon={<MapPin className="size-4" />} label="Где" value={location} />}
              <Meta
                icon={<Briefcase className="size-4" />}
                label="Занятость"
                value={`${EMPLOYMENT_LABELS[job.employment_type]} · ${t.options.workFormat[job.work_format]}`}
              />
              <Meta icon={<GraduationCap className="size-4" />} label="Опыт" value={EXPERIENCE_LABELS[job.experience_level]} />
              {job.specialization && (
                <Meta
                  icon={<UsersRound className="size-4" />}
                  label="Специализация"
                  value={t.options.specializations[job.specialization as keyof typeof t.options.specializations] ?? job.specialization}
                />
              )}
              {job.published_at && (
                <Meta icon={<Clock className="size-4" />} label="Опубликована" value={formatPublished(job.published_at)} />
              )}
            </dl>

            {job.skills.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {job.skills.map((s) => (
                  <li key={s} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-6 p-5 sm:p-7">
            <TextBlock title="О вакансии" text={job.description} />
            <TextBlock title="Обязанности" text={job.responsibilities} />
            <TextBlock title="Требования" text={job.requirements} />
            <TextBlock title="Условия" text={job.conditions} />
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-3 p-5">
            {job.is_owner ? (
              <>
                <Link to={ROUTES.jobEdit(job.id)} className="block">
                  <Button className="w-full">
                    <Pencil className="size-4" /> Редактировать
                  </Button>
                </Link>
                <Link to={`${ROUTES.jobsCandidates}?job=${job.id}`} className="block">
                  <Button variant="outline" className="w-full">
                    <UsersRound className="size-4" /> Отклики · {job.applications_count ?? 0}
                  </Button>
                </Link>
              </>
            ) : app && app.status !== 'withdrawn' ? (
              <MyApplicationBox app={app} onWithdraw={withdraw} withdrawing={withdrawing} />
            ) : job.can_apply ? (
              <Button size="lg" className="w-full" onClick={() => setApplyOpen(true)}>
                <Send className="size-4" /> {app?.status === 'withdrawn' ? 'Откликнуться снова' : 'Откликнуться'}
              </Button>
            ) : job.status === 'closed' ? (
              <p className="text-sm text-muted">Вакансия закрыта — отклики больше не принимаются.</p>
            ) : (
              applyHint
            )}
            {!job.is_owner && <FavoriteButton key={String(job.is_favorite)} jobId={job.id} initial={job.is_favorite} withLabel className="w-full" />}
          </Card>

          {!job.is_owner && <MatchCard skills={job.skills} />}

          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar src={job.company.avatar_url} name={job.company.name} size={48} square />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{job.company.name}</span>
                  {job.company.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Компания подтверждена" />}
                </p>
                {job.company.activity_type && (
                  <p className="text-[13px] text-muted">{t.options.companyActivity[job.company.activity_type]}</p>
                )}
              </div>
            </div>
            {job.company_about.short_description && (
              <p className="mt-3 line-clamp-5 whitespace-pre-line text-sm text-muted">{job.company_about.short_description}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {job.company.username && (
                <Link to={ROUTES.publicProfile(job.company.username)}>
                  <Button variant="outline" size="sm">
                    Профиль компании
                  </Button>
                </Link>
              )}
              {job.company_about.website && (
                <a href={job.company_about.website} target="_blank" rel="noreferrer noopener">
                  <Button variant="ghost" size="sm">
                    Сайт <ExternalLink className="size-3.5" />
                  </Button>
                </a>
              )}
            </div>
          </Card>
        </aside>
      </div>

      {job.can_apply && (
        <ApplyModal
          open={applyOpen}
          onClose={() => setApplyOpen(false)}
          jobId={job.id}
          jobTitle={job.title}
          companyName={job.company.name}
          onApplied={() => {
            setApplyOpen(false)
            toast.success('Отклик отправлен')
            void refresh()
          }}
        />
      )}
    </div>
  )
}

function MyApplicationBox({
  app,
  onWithdraw,
  withdrawing,
}: {
  app: NonNullable<JobDetail['my_application']>
  onWithdraw: () => void
  withdrawing: boolean
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Ваш отклик:</span>
        <ApplicationStatusBadge status={app.status} forApplicant />
      </div>
      {app.status === 'interview' && app.interview_at && (
        <div className="rounded-xl bg-warning-soft px-3.5 py-3 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <CalendarClock className="size-4 text-warning" /> {formatDateTime(app.interview_at)}
          </p>
          {app.interview_details && <p className="mt-1 whitespace-pre-line text-muted">{app.interview_details}</p>}
        </div>
      )}
      {app.employer_message && (
        <div className="rounded-xl bg-surface-2 px-3.5 py-3 text-sm">
          <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Сообщение компании</p>
          <p className="mt-1 whitespace-pre-line">{app.employer_message}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Link to={ROUTES.jobsApplications}>
          <Button variant="outline" size="sm">
            Мои отклики
          </Button>
        </Link>
        {app.status !== 'hired' && (
          <Button variant="ghost" size="sm" onClick={onWithdraw} loading={withdrawing}>
            Отозвать
          </Button>
        )}
      </div>
    </div>
  )
}

/** Насколько навыки специалиста совпадают с навыками вакансии */
function MatchCard({ skills }: { skills: string[] }) {
  const match = computeJobMatch(skills, useMySkillSet())
  if (!match) return null
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Совпадение навыков</h2>
        <Badge tone={matchTone(match.percent)}>{match.percent}%</Badge>
      </div>
      <ProgressBar value={match.percent} />
      <p className="text-[13px] text-muted">
        У вас {match.matched.length} из {skills.length} навыков, которые указала компания.
      </p>
      {match.matched.length > 0 && <SkillList title="Есть" items={match.matched} matched />}
      {match.missing.length > 0 && <SkillList title="Стоит подтянуть" items={match.missing} />}
      <Link to={ROUTES.developerProfile} className="inline-block text-[13px] font-medium text-primary hover:underline">
        Обновить навыки в профиле
      </Link>
    </Card>
  )
}

function SkillList({ title, items, matched }: { title: string; items: string[]; matched?: boolean }) {
  return (
    <div>
      <p className="text-[12px] text-subtle">{title}</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((s) => (
          <li
            key={s}
            className={
              matched
                ? 'rounded-lg bg-primary-soft px-2 py-0.5 text-[12.5px] text-primary ring-1 ring-primary/30'
                : 'rounded-lg bg-surface-2 px-2 py-0.5 text-[12.5px] text-muted'
            }
          >
            {s}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Meta({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-subtle">{icon}</span>
      <div>
        <dt className="text-[12px] text-subtle">{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  )
}

function TextBlock({ title, text }: { title: string; text: string | null }) {
  if (!text) return null
  return (
    <section>
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-fg/90">{text}</p>
    </section>
  )
}
