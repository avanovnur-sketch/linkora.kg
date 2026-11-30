import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  Award,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  Clock,
  ExternalLink,
  FolderKanban,
  Globe,
  GraduationCap,
  Languages,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plane,
  Star,
  Trophy,
  Wallet,
} from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { BrandIcon, type Brand } from '@/components/ui/BrandIcon'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge, Card, EmptyState, Spinner } from '@/components/ui/display'
import { LINK_KEYS, type LinkKey } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { LinkIcon } from '@/features/developer-profile/steps/LinksStep'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { profileService } from '@/services/profile.service'
import type { PublicProfile } from '@/types/public-profile'
import { formatDate, formatMoney, formatMonthYear, formatPeriod } from '@/utils/format'

type Loaded = Extract<PublicProfile, { restricted: false }>

export default function PublicProfilePage() {
  const { username = '' } = useParams()
  const { session } = useAuth()
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error'; message: string } | { status: 'done'; data: PublicProfile | null }>({
    status: 'loading',
  })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    profileService
      .getPublicProfile(username.toLowerCase())
      .then((data) => !cancelled && setState({ status: 'done', data }))
      .catch((e) => !cancelled && setState({ status: 'error', message: getErrorMessage(e) }))
    return () => {
      cancelled = true
    }
    // при входе/выходе перезапрашиваем — видимость зависит от зрителя
  }, [username, session?.user.id])

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {session ? (
              <Link to={ROUTES.dashboard}>
                <Button size="sm" variant="outline">
                  Личный кабинет
                </Button>
              </Link>
            ) : (
              <Link to={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.publicProfile(username))}`}>
                <Button size="sm">Войти</Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {state.status === 'loading' && (
          <div className="grid min-h-[40vh] place-items-center">
            <Spinner />
          </div>
        )}
        {state.status === 'error' && <EmptyState title="Не удалось загрузить профиль" description={state.message} />}
        {state.status === 'done' && !state.data && (
          <EmptyState icon={<Lock className="size-5" />} title="Профиль не найден" description="Пользователь не существует или скрыл свой профиль." />
        )}
        {state.status === 'done' && state.data?.restricted && (
          <EmptyState
            icon={<Lock className="size-5" />}
            title="Профиль доступен ограниченному кругу"
            description={
              state.data.required_level === 'registered'
                ? 'Войдите или зарегистрируйтесь, чтобы просмотреть этот профиль.'
                : 'Профиль доступен только подтверждённым компаниям.'
            }
            action={
              !session && (
                <Link to={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.publicProfile(username))}`}>
                  <Button size="sm">Войти</Button>
                </Link>
              )
            }
          />
        )}
        {state.status === 'done' && state.data && !state.data.restricted && <ProfileView data={state.data} />}
      </main>
    </div>
  )
}

function ProfileView({ data }: { data: Loaded }) {
  const { t } = useI18n()
  const p = data.profile
  const d = data.developer
  const c = data.company
  const isDev = p.account_type === 'developer'
  const name = (isDev ? p.display_name : c?.name) || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.username
  const location = [p.city, p.country].filter(Boolean).join(', ')
  const links = (d?.links ?? {}) as Partial<Record<LinkKey, string>>

  return (
    <div className="space-y-6 animate-slide-up">
      {data.is_owner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-soft px-4 py-3 text-sm">
          <span>Так ваш профиль видят другие пользователи (с учётом ваших настроек приватности — вы видите всё).</span>
          <Link to={isDev ? ROUTES.dashboardProfile : ROUTES.dashboardCompany} className="inline-flex items-center gap-1 font-medium text-primary">
            <Pencil className="size-4" /> Редактировать
          </Link>
        </div>
      )}

      <Card className="relative overflow-hidden">
        <div aria-hidden className="h-28 bg-[linear-gradient(120deg,var(--primary-soft),transparent_70%)] sm:h-32" />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
            <Avatar src={p.avatar_url} name={name} size={104} square={!isDev} className="ring-4 ring-surface" />
            <div className="min-w-0 flex-1 sm:pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold sm:text-[28px]">{name}</h1>
                {c?.is_verified && (
                  <Badge tone="success">
                    <BadgeCheck className="size-3.5" /> Подтверждённая компания
                  </Badge>
                )}
              </div>
              <p className="text-muted">
                @{p.username}
                {isDev && d?.headline && <> · {d.headline}</>}
                {!isDev && c?.activity_type && <> · {t.options.companyActivity[c.activity_type]}</>}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-muted">
            {location && <Meta icon={<MapPin className="size-4" />}>{location}</Meta>}
            {p.timezone && <Meta icon={<Clock className="size-4" />}>{p.timezone.replace(/_/g, ' ')}</Meta>}
            {d?.languages && d.languages.length > 0 && <Meta icon={<Languages className="size-4" />}>{d.languages.join(', ')}</Meta>}
            {c?.website && (
              <Meta icon={<Globe className="size-4" />}>
                <a href={c.website} target="_blank" rel="noreferrer noopener" className="hover:text-primary">
                  {c.website.replace(/^https?:\/\//, '')}
                </a>
              </Meta>
            )}
            <Meta icon={<CalendarDays className="size-4" />}>На платформе с {formatMonthYear(p.member_since)}</Meta>
          </div>

          {d?.short_bio && <p className="mt-5 max-w-3xl text-[15px] leading-relaxed">{d.short_bio}</p>}
          {c?.short_description && <p className="mt-5 max-w-3xl whitespace-pre-line text-[15px] leading-relaxed">{c.short_description}</p>}

          {d?.specializations && d.specializations.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {d.specializations.map((s) => (
                <Badge key={s} tone="primary">
                  {s === 'other' && d.other_specialization ? d.other_specialization : t.options.specializations[s as keyof typeof t.options.specializations]}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {d?.about && (
            <Section title="О себе">
              <p className="whitespace-pre-line leading-relaxed text-muted">{d.about}</p>
            </Section>
          )}

          {data.portfolio && data.portfolio.length > 0 && (
            <Section title="Портфолио" icon={<FolderKanban className="size-[18px]" />}>
              <div className="grid gap-4 sm:grid-cols-2">
                {data.portfolio.map((pr) => (
                  <article key={pr.id} className="overflow-hidden rounded-xl border border-border">
                    {pr.screenshots?.[0] ? (
                      <img src={pr.screenshots[0]} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="grid aspect-video place-items-center bg-surface-2 text-subtle">
                        <FolderKanban className="size-8" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-semibold">{pr.title}</h3>
                        <Badge>{t.options.projectType[pr.project_type]}</Badge>
                      </div>
                      {pr.description && <p className="mt-1 line-clamp-3 text-[13px] text-muted">{pr.description}</p>}
                      {pr.technologies && pr.technologies.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {pr.technologies.slice(0, 6).map((tech) => (
                            <span key={tech} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11.5px] text-muted">
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="mt-3 flex gap-3 text-[13px]">
                        {pr.demo_url && <ExtLink href={pr.demo_url}>Демо</ExtLink>}
                        {pr.github_url && <ExtLink href={pr.github_url}>GitHub</ExtLink>}
                        {pr.figma_url && <ExtLink href={pr.figma_url}>Figma</ExtLink>}
                        {pr.video_url && <ExtLink href={pr.video_url}>Видео</ExtLink>}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </Section>
          )}

          {(data.experience?.length || d?.no_commercial_experience) && (
            <Section title="Опыт" icon={<Briefcase className="size-[18px]" />}>
              {d?.no_commercial_experience && !data.experience?.some((e) => e.experience_type === 'commercial') && (
                <p className="mb-3 text-[13px] text-muted">Коммерческого опыта пока нет — открыт к первым проектам.</p>
              )}
              <Timeline
                items={(data.experience ?? []).map((e) => ({
                  title: e.position,
                  subtitle: [e.company, t.options.experienceType[e.experience_type]].filter(Boolean).join(' · '),
                  period: formatPeriod(e.start_date, e.end_date, e.is_current),
                  body: e.description,
                  tags: e.technologies,
                }))}
              />
            </Section>
          )}

          {data.education && data.education.length > 0 && (
            <Section title="Образование" icon={<GraduationCap className="size-[18px]" />}>
              <Timeline
                items={data.education.map((e) => ({
                  title: e.institution,
                  subtitle: [e.specialization, e.degree_level, t.options.educationKind[e.kind]].filter(Boolean).join(' · '),
                  period: formatPeriod(e.start_date, e.end_date),
                  link: e.verification_url,
                }))}
              />
            </Section>
          )}

          {((data.certificates?.length ?? 0) > 0 || (data.achievements?.length ?? 0) > 0) && (
            <Section title="Сертификаты и достижения" icon={<Award className="size-[18px]" />}>
              <ul className="space-y-3">
                {data.certificates?.map((ce, i) => (
                  <li key={`c${i}`} className="flex gap-3">
                    <Award className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      <p className="text-sm font-medium">{ce.title}</p>
                      <p className="text-[12.5px] text-muted">{[ce.issuer, formatDate(ce.issue_date)].filter(Boolean).join(' · ')}</p>
                      {(ce.credential_url || ce.file_url) && <ExtLink href={(ce.credential_url || ce.file_url)!}>Проверить</ExtLink>}
                    </div>
                  </li>
                ))}
                {data.achievements?.map((a, i) => (
                  <li key={`a${i}`} className="flex gap-3">
                    <Trophy className="mt-0.5 size-4 shrink-0 text-warning" />
                    <div>
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-[12.5px] text-muted">
                        {[t.options.achievementType[a.achievement_type], formatDate(a.achieved_on)].filter(Boolean).join(' · ')}
                      </p>
                      {a.description && <p className="mt-0.5 text-[13px] text-muted">{a.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {data.social_accounts?.find((s) => s.provider === 'github' && s.repos?.length) && (
            <Section title="Репозитории GitHub" icon={<BrandIcon brand="github" className="size-[18px]" />}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {data.social_accounts
                  .find((s) => s.provider === 'github')!
                  .repos!.slice(0, 6)
                  .map((r) => (
                    <li key={r.html_url}>
                      <a href={r.html_url} target="_blank" rel="noreferrer noopener" className="block rounded-lg border border-border px-3 py-2.5 hover:border-primary">
                        <p className="truncate text-sm font-medium">{r.name}</p>
                        {r.description && <p className="line-clamp-1 text-[12px] text-muted">{r.description}</p>}
                        <p className="mt-1 flex gap-3 text-[11.5px] text-subtle">
                          {r.language && <span>{r.language}</span>}
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="size-3" /> {r.stargazers_count}
                          </span>
                        </p>
                      </a>
                    </li>
                  ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="space-y-6">
          {data.skills && data.skills.length > 0 && (
            <Section title="Навыки">
              <ul className="space-y-2.5">
                {data.skills.map((s) => (
                  <li key={s.name} className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-[12px] text-muted">{t.options.skillLevel[s.level]}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {d && (d.work_statuses?.length || d.desired_position || d.salary_min != null || d.salary_max != null) && (
            <Section title="Рабочие предпочтения">
              <div className="space-y-3 text-sm">
                {d.work_statuses && d.work_statuses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {d.work_statuses.map((s) => (
                      <Badge key={s} tone={s === 'not_looking' ? 'neutral' : 'success'}>
                        {t.options.workStatus[s as keyof typeof t.options.workStatus]}
                      </Badge>
                    ))}
                  </div>
                )}
                {d.desired_position && <Meta icon={<Briefcase className="size-4" />}>{d.desired_position}</Meta>}
                {d.work_formats && d.work_formats.length > 0 && (
                  <Meta icon={<Globe className="size-4" />}>
                    {d.work_formats.map((f) => t.options.workFormat[f as keyof typeof t.options.workFormat]).join(', ')}
                  </Meta>
                )}
                {d.open_to_relocation && <Meta icon={<Plane className="size-4" />}>Готов к переезду</Meta>}
                {d.available_from && <Meta icon={<CalendarDays className="size-4" />}>Может начать с {formatDate(d.available_from)}</Meta>}
                {(d.salary_min != null || d.salary_max != null) && (
                  <Meta icon={<Wallet className="size-4" />}>{formatMoney(d.salary_min, d.salary_max, d.salary_currency)}</Meta>
                )}
              </div>
            </Section>
          )}

          {c && (c.contact_email || c.phone || c.telegram || c.contact_person_name) && (
            <Section title="Контакты">
              <div className="space-y-2.5 text-sm">
                {c.contact_person_name && (
                  <p>
                    <span className="font-medium">{c.contact_person_name}</span>
                    {c.contact_person_position && <span className="text-muted"> · {c.contact_person_position}</span>}
                  </p>
                )}
                {c.contact_email && (
                  <Meta icon={<Mail className="size-4" />}>
                    <a href={`mailto:${c.contact_email}`} className="hover:text-primary">
                      {c.contact_email}
                    </a>
                  </Meta>
                )}
                {c.phone && (
                  <Meta icon={<Phone className="size-4" />}>
                    <a href={`tel:${c.phone.replace(/[^+\d]/g, '')}`} className="hover:text-primary">
                      {c.phone}
                    </a>
                  </Meta>
                )}
                {c.telegram && (
                  <Meta icon={<BrandIcon brand="telegram" className="size-4" />}>
                    <a href={`https://t.me/${c.telegram.replace(/^@/, '')}`} target="_blank" rel="noreferrer noopener" className="hover:text-primary">
                      {c.telegram}
                    </a>
                  </Meta>
                )}
              </div>
            </Section>
          )}

          {(Object.keys(links).length > 0 || (data.social_accounts?.length ?? 0) > 0) && (
            <Section title="Ссылки">
              <ul className="space-y-2 text-sm">
                {data.social_accounts?.map((s) =>
                  s.profile_url || s.username ? (
                    <li key={s.provider} className="flex items-center gap-2">
                      <BrandIcon brand={s.provider as Brand} className="size-4" />
                      {s.profile_url ? (
                        <a href={s.profile_url} target="_blank" rel="noreferrer noopener" className="truncate hover:text-primary">
                          {s.username ?? s.profile_url.replace(/^https?:\/\//, '')}
                        </a>
                      ) : s.provider === 'telegram' && s.username ? (
                        <a href={`https://t.me/${s.username.replace(/^@/, '')}`} target="_blank" rel="noreferrer noopener" className="hover:text-primary">
                          {s.username}
                        </a>
                      ) : (
                        <span>{s.username}</span>
                      )}
                      {s.is_verified && <BadgeCheck className="size-4 text-success" aria-label="Подтверждено через OAuth" />}
                    </li>
                  ) : null,
                )}
                {LINK_KEYS.filter((k) => links[k]).map((k) => (
                  <li key={k} className="flex items-center gap-2">
                    <LinkIcon k={k} />
                    <a
                      href={k === 'telegram' ? `https://t.me/${links[k]!.replace(/^@/, '')}` : links[k]}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="truncate hover:text-primary"
                    >
                      {t.options.links[k]}
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </aside>
      </div>
    </div>
  )
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-[16px] font-bold">
        {icon && <span className="text-primary">{icon}</span>}
        {title}
      </h2>
      {children}
    </Card>
  )
}

function Meta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-subtle">{icon}</span>
      {children}
    </span>
  )
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
      {children} <ExternalLink className="size-3" />
    </a>
  )
}

function Timeline({
  items,
}: {
  items: Array<{ title: string; subtitle?: string; period?: string; body?: string; tags?: string[]; link?: string }>
}) {
  return (
    <ol className="relative space-y-5 border-l border-border pl-5">
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-surface" />
          <p className="font-semibold">{it.title}</p>
          {it.subtitle && <p className="text-[13px] text-muted">{it.subtitle}</p>}
          {it.period && <p className="text-[12.5px] text-subtle">{it.period}</p>}
          {it.body && <p className="mt-1.5 whitespace-pre-line text-[13.5px] text-muted">{it.body}</p>}
          {it.tags && it.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {it.tags.map((tag) => (
                <span key={tag} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11.5px] text-muted">
                  {tag}
                </span>
              ))}
            </div>
          )}
          {it.link && <ExtLink href={it.link}>Подтверждение</ExtLink>}
        </li>
      ))}
    </ol>
  )
}
