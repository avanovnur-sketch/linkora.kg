import { Link } from 'react-router'
import { BadgeCheck, Briefcase, Clock, MapPin, Pin } from 'lucide-react'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { APPLICATION_STATUS_FOR_APPLICANT, APPLICATION_STATUS_TONES, EMPLOYMENT_LABELS, EXPERIENCE_LABELS } from '@/constants/jobs'
import { ROUTES } from '@/constants/routes'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import type { JobCard } from '@/types/jobs'
import { FavoriteButton } from './FavoriteButton'
import { formatLocation, formatPublished, formatSalary } from './format'
import { computeJobMatch, matchTone, useMySkillSet } from './useJobMatch'

export function JobCardItem({ job }: { job: JobCard }) {
  const { t } = useI18n()
  const mySkills = useMySkillSet()
  const match = computeJobMatch(job.skills, mySkills)
  const matchedSet = new Set(match?.matched ?? [])
  // Сначала навыки, которые у специалиста уже есть
  const skills = match ? [...match.matched, ...match.missing] : job.skills
  const location = formatLocation(job)
  const closed = job.status === 'closed'

  return (
    <Card className={cn('group relative p-5 transition-colors hover:border-border-strong sm:p-6', job.is_featured && 'border-primary/40')}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[17px] font-semibold leading-snug">
              <Link to={ROUTES.jobDetail(job.id)} className="after:absolute after:inset-0 hover:text-primary">
                {job.title}
              </Link>
            </h3>
            {job.is_featured && (
              <Badge tone="primary">
                <Pin className="size-3" aria-hidden /> Закреплено
              </Badge>
            )}
            {closed && <Badge tone="warning">Закрыта</Badge>}
            {match && match.percent > 0 && (
              <Badge tone={matchTone(match.percent)}>
                <span title={`Есть ${match.matched.length} из ${job.skills.length} навыков вакансии`}>
                  Подходит на {match.percent}%
                </span>
              </Badge>
            )}
            {job.my_application_status && (
              <Badge tone={APPLICATION_STATUS_TONES[job.my_application_status]}>
                {APPLICATION_STATUS_FOR_APPLICANT[job.my_application_status]}
              </Badge>
            )}
          </div>
          <p className="mt-1.5 text-[15px] font-semibold text-fg">{formatSalary(job)}</p>

          <div className="mt-3 flex items-center gap-2.5 text-sm">
            <Avatar src={job.company.avatar_url} name={job.company.name} size={28} square />
            <span className="truncate font-medium">{job.company.name}</span>
            {job.company.is_verified && (
              <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Компания подтверждена" />
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-muted">
            {location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5" /> {location}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="size-3.5" />
              {EMPLOYMENT_LABELS[job.employment_type]} · {EXPERIENCE_LABELS[job.experience_level]}
              {job.work_format !== 'remote' && ` · ${t.options.workFormat[job.work_format]}`}
            </span>
            {job.published_at && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" /> {formatPublished(job.published_at)}
              </span>
            )}
          </div>

          {skills.length > 0 && (
            <ul className="mt-3.5 flex flex-wrap gap-1.5">
              {skills.slice(0, 6).map((s) => (
                <li
                  key={s}
                  className={cn(
                    'rounded-lg px-2 py-0.5 text-[12.5px]',
                    matchedSet.has(s) ? 'bg-primary-soft text-primary ring-1 ring-primary/30' : 'bg-surface-2 text-muted',
                  )}
                >
                  {s}
                </li>
              ))}
              {skills.length > 6 && <li className="px-1 py-0.5 text-[12.5px] text-subtle">+{skills.length - 6}</li>}
            </ul>
          )}
        </div>
        {/* Кнопка над ссылкой-оверлеем карточки */}
        <div className="relative z-10 -mr-1.5 -mt-1.5">
          <FavoriteButton key={String(job.is_favorite)} jobId={job.id} initial={job.is_favorite} />
        </div>
      </div>
    </Card>
  )
}
