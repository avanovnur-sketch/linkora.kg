import { Link } from 'react-router'
import { BadgeCheck, Briefcase, FolderKanban, MapPin, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import type { CompanyCard, DeveloperCard } from '@/types/people'
import { pluralize } from '@/utils/format'

/** Статусы, которые стоит выделить: человек открыт к предложениям */
const OPEN_STATUSES = new Set(['job_search', 'first_it_job', 'internship', 'remote_job', 'freelance_orders', 'open_to_offers'])

const place = (p: { city?: string; country?: string }) => [p.city, p.country].filter(Boolean).join(', ')

function Actions({ userId, username }: { userId: string; username: string }) {
  const { user } = useAuth()
  return (
    <div className="flex shrink-0 gap-2">
      {user && user.id !== userId && (
        <Link to={ROUTES.messageTo(username)}>
          <Button variant="outline" size="sm" aria-label="Написать сообщение">
            <MessageCircle className="size-4" />
            <span className="hidden sm:inline">Написать</span>
          </Button>
        </Link>
      )}
      <Link to={ROUTES.publicProfile(username)}>
        <Button size="sm">Профиль</Button>
      </Link>
    </div>
  )
}

/** Карточка специалиста в каталоге */
export function DeveloperCardItem({ person }: { person: DeveloperCard }) {
  const { t } = useI18n()
  const where = place(person)
  const skills = person.skills ?? []
  const hits = person.matched_skills ?? 0
  const more = (person.skills_count ?? skills.length) - skills.length
  const statuses = (person.work_statuses ?? []).filter((s) => s !== 'not_looking')
  const specs = person.specializations.map((s) =>
    s === 'other' && person.other_specialization
      ? person.other_specialization
      : (t.options.specializations as Record<string, string>)[s] ?? s,
  )

  return (
    <Card className="p-5 transition-shadow hover:shadow-popover">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Link to={ROUTES.publicProfile(person.username)} className="flex min-w-0 flex-1 gap-4">
          <Avatar src={person.avatar_url} name={person.name} size={56} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[16px] font-bold">{person.name}</h3>
            {person.headline && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{person.headline}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-subtle">
              {where && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" /> {where}
                </span>
              )}
              {person.work_formats?.length ? (
                <span>{person.work_formats.map((f) => (t.options.workFormat as Record<string, string>)[f] ?? f).join(' · ')}</span>
              ) : null}
              {person.open_to_relocation && <span>Готов к переезду</span>}
              {!!person.portfolio_count && (
                <span className="inline-flex items-center gap-1">
                  <FolderKanban className="size-3.5" /> {person.portfolio_count}{' '}
                  {pluralize(person.portfolio_count, ['проект', 'проекта', 'проектов'])} в портфолио
                </span>
              )}
            </div>
          </div>
        </Link>
        <Actions userId={person.id} username={person.username} />
      </div>

      {(specs.length > 0 || statuses.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {specs.map((s) => (
            <Badge key={s} tone="primary">
              {s}
            </Badge>
          ))}
          {statuses.map((s) => (
            <Badge key={s} tone={OPEN_STATUSES.has(s) ? 'success' : 'neutral'}>
              {(t.options.workStatus as Record<string, string>)[s] ?? s}
            </Badge>
          ))}
        </div>
      )}

      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.map((s, i) => (
            <span
              key={s}
              className={cn(
                'rounded-md px-2 py-0.5 text-[12px] font-medium',
                i < hits ? 'bg-primary-soft text-primary ring-1 ring-primary/30' : 'bg-surface-2 text-muted',
              )}
            >
              {s}
            </span>
          ))}
          {more > 0 && <span className="px-1 py-0.5 text-[12px] text-subtle">+{more}</span>}
        </div>
      )}
    </Card>
  )
}

/** Карточка компании в каталоге */
export function CompanyCardItem({ company }: { company: CompanyCard }) {
  const { t } = useI18n()
  const where = place(company)
  const facts = [
    company.activity_type && (t.options.companyActivity as Record<string, string>)[company.activity_type],
    company.industry,
    company.company_size && (t.options.companySize as Record<string, string>)[company.company_size],
  ].filter(Boolean)

  return (
    <Card className="p-5 transition-shadow hover:shadow-popover">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Link to={ROUTES.publicProfile(company.username)} className="flex min-w-0 flex-1 gap-4">
          <Avatar src={company.avatar_url} name={company.name} size={56} square />
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1.5 text-[16px] font-bold">
              <span className="truncate">{company.name}</span>
              {company.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Проверенная компания" />}
            </h3>
            {facts.length > 0 && <p className="mt-0.5 text-sm text-muted">{facts.join(' · ')}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-subtle">
              {where && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" /> {where}
                </span>
              )}
              {company.open_jobs > 0 && (
                <span className="inline-flex items-center gap-1 font-medium text-success">
                  <Briefcase className="size-3.5" /> {company.open_jobs}{' '}
                  {pluralize(company.open_jobs, ['открытая вакансия', 'открытые вакансии', 'открытых вакансий'])}
                </span>
              )}
            </div>
          </div>
        </Link>
        <Actions userId={company.id} username={company.username} />
      </div>
      {company.short_description && <p className="mt-3 line-clamp-2 text-sm text-muted">{company.short_description}</p>}
    </Card>
  )
}
