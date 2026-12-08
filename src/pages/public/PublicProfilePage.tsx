import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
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
  MessagesSquare,
  Pencil,
  Phone,
  Plane,
  Share2,
  Star,
  Trophy,
  Wallet,
} from 'lucide-react'
import { AnimatedProfileCover } from '@/components/ui/AnimatedWaves'
import { BrandIcon, type Brand } from '@/components/ui/BrandIcon'
import { Button, ButtonAnchor } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { HistoryNav } from '@/components/ui/HistoryNav'
import { Avatar, Badge, Card, EmptyState } from '@/components/ui/display'
import { PageSkeleton } from '@/components/ui/Skeleton'
import { StarField } from '@/components/ui/StarField'
import { useToast } from '@/components/ui/Toast'
import { LINK_KEYS, type LinkKey } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { FollowBar } from '@/features/community/Follow'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { UserPosts } from '@/features/community/UserPosts'
import { LinkIcon } from '@/features/developer-profile/steps/LinksStep'
import {
  CoverControl,
  ProfileCourses,
  ProfileJobs,
  ProfileProjects,
  ProfileReviews,
  ProfileServices,
  ProfileStatsBar,
} from '@/features/public-profile/ProfileExtras'
import { EmployerReviews } from '@/features/public-profile/EmployerReviews'
import { ProfileRecommendations, ProfileSkills } from '@/features/public-profile/SocialProof'
import { useRecordProfileView } from '@/features/public-profile/useRecordProfileView'
import { useProfileStats } from '@/features/public-profile/useProfileStats'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { profileService } from '@/services/profile.service'
import type { PublicProfile } from '@/types/public-profile'
import { formatDate, formatMoney, formatMonthYear, formatPeriod } from '@/utils/format'

type Loaded = Extract<PublicProfile, { restricted: false }>
type ProfileTab =
  | 'overview'
  | 'portfolio'
  | 'services'
  | 'projects'
  | 'courses'
  | 'jobs'
  | 'reviews'
  | 'recommendations'
  | 'employer-reviews'
  | 'posts'

export default function PublicProfilePage() {
  const { username = '' } = useParams()
  const { session } = useAuth()
  // Видимость зависит от зрителя, поэтому id зрителя входит в ключ кэша
  const viewerId = session?.user.id ?? null
  const query = useQuery({
    queryKey: queryKeys.publicProfile(username.toLowerCase(), viewerId),
    queryFn: () => profileService.getPublicProfile(username.toLowerCase()),
  })
  const titleProfile = query.data && !query.data.restricted ? query.data.profile : null
  usePageTitle(titleProfile && (titleProfile.display_name || `@${titleProfile.username}`))
  const state = query.isPending
    ? ({ status: 'loading' } as const)
    : query.isError
      ? ({ status: 'error', message: getErrorMessage(query.error) } as const)
      : ({ status: 'done', data: query.data ?? null } as const)

  return (
    <div>
        <StarField />
        <HistoryNav className="mb-4" />
        {state.status === 'loading' && (
          <PageSkeleton cards={2} />
        )}
        {state.status === 'error' && <ErrorState title="Не удалось загрузить профиль" description={state.message} onRetry={() => query.refetch()} />}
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
  // Telegram разработчика: из ссылок анкеты или из подключённого аккаунта.
  // Он показывается в «Контактах», поэтому из «Ссылок» убирается.
  const devTelegram = links.telegram || data.social_accounts?.find((s) => s.provider === 'telegram')?.username || undefined
  const linkKeys = LINK_KEYS.filter((k) => links[k] && k !== 'telegram')
  const socials = (data.social_accounts ?? []).filter((s) => s.provider !== 'telegram')
  const github = data.social_accounts?.find((s) => s.provider === 'github' && s.repos?.length)
  const portfolioCount = data.portfolio?.length ?? 0

  // Вкладки показываются только для разделов, где есть что смотреть
  const hasOverview = !!(
    d?.about ||
    data.experience?.length ||
    d?.no_commercial_experience ||
    data.education?.length ||
    data.certificates?.length ||
    data.achievements?.length
  )
  const { user } = useAuth()
  const stats = useProfileStats(p.username).data ?? null
  useRecordProfileView(p.username, !data.is_owner)
  const tabs = [
    hasOverview && { id: 'overview' as const, label: 'Обзор' },
    (portfolioCount > 0 || github) && { id: 'portfolio' as const, label: portfolioCount > 0 ? `Портфолио · ${portfolioCount}` : 'Портфолио' },
    stats?.services && { id: 'services' as const, label: `Услуги · ${stats.services}` },
    stats?.projects && { id: 'projects' as const, label: `Проекты · ${stats.projects}` },
    stats?.courses_taught && { id: 'courses' as const, label: `Курсы · ${stats.courses_taught}` },
    stats?.jobs_open && { id: 'jobs' as const, label: `Вакансии · ${stats.jobs_open}` },
    stats?.reviews && { id: 'reviews' as const, label: `Отзывы · ${stats.reviews}` },
    // Рекомендации и отзывы сотрудников видны всегда: пустая вкладка зовёт написать первую
    isDev && { id: 'recommendations' as const, label: stats?.recommendations ? `Рекомендации · ${stats.recommendations}` : 'Рекомендации' },
    !isDev && {
      id: 'employer-reviews' as const,
      label: stats?.employer_reviews ? `Отзывы сотрудников · ${stats.employer_reviews}` : 'Отзывы сотрудников',
    },
    { id: 'posts' as const, label: 'Публикации' },
  ].filter(Boolean) as Array<{ id: ProfileTab; label: string }>
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab')
  const tab: ProfileTab = tabs.find((x) => x.id === rawTab)?.id ?? tabs[0].id
  const setTab = (id: ProfileTab) => {
    const next = new URLSearchParams(params)
    if (id === tabs[0].id) next.delete('tab')
    else next.set('tab', id)
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {data.is_owner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-soft px-4 py-3 text-sm">
          <span>Так ваш профиль видят другие пользователи (с учётом ваших настроек приватности — вы видите всё).</span>
          <Link to={isDev ? ROUTES.developerProfile : ROUTES.companyProfile} className="inline-flex items-center gap-1 font-medium text-primary">
            <Pencil className="size-4" /> Редактировать
          </Link>
        </div>
      )}

      <Card className="group relative overflow-hidden">
        <div className="relative">
          {p.cover_path ? (
            <img src={profileService.coverUrl(p.cover_path)} alt="" className="h-28 w-full object-cover sm:h-40" />
          ) : (
            <AnimatedProfileCover className="h-28 sm:h-32" />
          )}
          {data.is_owner && user && (
            <div className="absolute right-3 top-3">
              <CoverControl userId={user.id} hasCover={!!p.cover_path} />
            </div>
          )}
        </div>
        <div className="relative px-5 pb-6 sm:px-8">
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <FollowBar username={p.username} isOwner={data.is_owner} />
            <ShareProfile username={p.username} name={name} />
          </div>
        </div>
      </Card>

      {stats && <ProfileStatsBar stats={stats} />}

      {tabs.length > 1 && <SegmentTabs label="Разделы профиля" tabs={tabs} value={tab} onChange={setTab} className="w-fit" />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {tab === 'overview' && (
            <>
          {d?.about && (
            <Section title="О себе">
              <p className="whitespace-pre-line leading-relaxed text-muted">{d.about}</p>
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

            </>
          )}
          {tab === 'portfolio' && (
            <>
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

            </>
          )}
          {tab === 'services' && <ProfileServices username={p.username} />}
          {tab === 'projects' && <ProfileProjects username={p.username} />}
          {tab === 'courses' && <ProfileCourses username={p.username} />}
          {tab === 'jobs' && <ProfileJobs username={p.username} />}
          {tab === 'reviews' && <ProfileReviews username={p.username} />}
          {tab === 'recommendations' && <ProfileRecommendations username={p.username} isOwner={data.is_owner} name={name} />}
          {tab === 'employer-reviews' && <EmployerReviews username={p.username} isOwner={data.is_owner} name={name} />}
          {tab === 'posts' && <UserPosts username={p.username} isOwner={data.is_owner} />}
        </div>

        <aside className="space-y-6">
          {data.is_owner && <ProfileCompleteness data={data} telegram={devTelegram} editTo={isDev ? ROUTES.developerProfile : ROUTES.companyProfile} />}

          {data.skills && data.skills.length > 0 && <ProfileSkills username={p.username} skills={data.skills} isOwner={data.is_owner} />}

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

          <ContactsSection
            username={p.username}
            isOwner={data.is_owner}
            isCompany={!isDev}
            editTo={isDev ? ROUTES.developerProfile : ROUTES.companyProfile}
            person={c?.contact_person_name}
            position={c?.contact_person_position}
            email={c?.contact_email}
            phone={c?.phone}
            telegram={c?.telegram ?? devTelegram}
          />

          {(linkKeys.length > 0 || socials.length > 0) && (
            <Section title="Ссылки">
              <ul className="space-y-2 text-sm">
                {socials.map((s) =>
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
                {linkKeys.map((k) => (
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

/**
 * Контакты и способы связи: Telegram, звонок, почта и сообщение через сайт.
 * Сервер отдаёт контакты только тем, кому их разрешил показать владелец.
 */
function ContactsSection({
  username,
  isOwner,
  isCompany,
  editTo,
  person,
  position,
  email,
  phone,
  telegram,
}: {
  username: string
  isOwner: boolean
  isCompany: boolean
  editTo: string
  person?: string
  position?: string
  email?: string
  phone?: string
  telegram?: string
}) {
  const { session } = useAuth()
  const tg = telegram?.trim().replace(/^@/, '') || undefined
  const tel = phone?.replace(/[^+\d]/g, '') || undefined
  const hasAny = !!(email || tel || tg || person)
  const missing = [isCompany && !tel && 'телефон', !tg && 'Telegram'].filter(Boolean) as string[]

  const actions = [
    tg && { key: 'tg', href: `https://t.me/${tg}`, external: true, icon: <BrandIcon brand="telegram" className="size-4" />, label: 'Написать в Telegram' },
    tel && { key: 'tel', href: `tel:${tel}`, external: false, icon: <Phone className="size-4" />, label: 'Позвонить' },
    email && { key: 'mail', href: `mailto:${email}`, external: false, icon: <Mail className="size-4" />, label: 'Написать на почту' },
  ].filter(Boolean) as Array<{ key: string; href: string; external: boolean; icon: ReactNode; label: string }>

  return (
    <Section title="Контакты" icon={<MessagesSquare className="size-[18px]" />}>
      {person && (
        <p className="mb-3 text-sm">
          <span className="font-medium">{person}</span>
          {position && <span className="text-muted"> · {position}</span>}
        </p>
      )}

      {(email || tel || tg) && (
        <ul className="space-y-2.5 text-sm">
          {tel && (
            <li>
              <Meta icon={<Phone className="size-4" />}>
                <a href={`tel:${tel}`} className="hover:text-primary">
                  {phone}
                </a>
              </Meta>
            </li>
          )}
          {tg && (
            <li>
              <Meta icon={<BrandIcon brand="telegram" className="size-4" />}>
                <a href={`https://t.me/${tg}`} target="_blank" rel="noreferrer noopener" className="hover:text-primary">
                  @{tg}
                </a>
              </Meta>
            </li>
          )}
          {email && (
            <li>
              <Meta icon={<Mail className="size-4" />}>
                <a href={`mailto:${email}`} className="break-all hover:text-primary">
                  {email}
                </a>
              </Meta>
            </li>
          )}
        </ul>
      )}

      {!hasAny && !session && (
        <p className="text-[13px] text-muted">Контакты видны только зарегистрированным пользователям.</p>
      )}

      {!isOwner && (
        <div className="mt-4 grid gap-2">
          {actions.map((a, i) => (
            <ButtonAnchor
              key={a.key}
              href={a.href}
              variant={i === 0 ? 'primary' : 'outline'}
              {...(a.external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
            >
              {a.icon} {a.label}
            </ButtonAnchor>
          ))}
          {session ? (
            <Link to={ROUTES.messageTo(username)}>
              <Button variant={actions.length ? 'secondary' : 'primary'} className="w-full">
                <MessagesSquare className="size-4" /> Написать на Linkora
              </Button>
            </Link>
          ) : (
            <Link to={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.publicProfile(username))}`}>
              <Button variant={actions.length ? 'secondary' : 'primary'} className="w-full">
                Войти, чтобы связаться
              </Button>
            </Link>
          )}
        </div>
      )}

      {isOwner && missing.length > 0 && (
        <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-muted">
          Добавьте {missing.join(' и ')}, чтобы с вами было проще связаться.{' '}
          <Link to={editTo} className="font-medium text-primary hover:underline">
            Заполнить
          </Link>
        </p>
      )}
    </Section>
  )
}

/** «Поделиться»: системное меню на телефоне, иначе копирование ссылки */
function ShareProfile({ username, name }: { username: string; name: string }) {
  const toast = useToast()
  const share = async () => {
    const url = `${window.location.origin}${ROUTES.publicProfile(username)}`
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: `${name} — Linkora`, url })
      } catch {
        // пользователь закрыл меню
      }
      return
    }
    navigator.clipboard.writeText(url).then(
      () => toast.success('Ссылка на профиль скопирована'),
      () => toast.error('Не удалось скопировать ссылку'),
    )
  }
  return (
    <Button variant="outline" size="sm" onClick={share}>
      <Share2 className="size-4" /> Поделиться
    </Button>
  )
}

/** Насколько заполнен профиль — видит только владелец, с подсказками, что добавить */
function ProfileCompleteness({ data, telegram, editTo }: { data: Loaded; telegram?: string; editTo: string }) {
  const p = data.profile
  const d = data.developer
  const c = data.company
  const checks: Array<[boolean, string]> =
    p.account_type === 'developer'
      ? [
          [!!p.avatar_url, 'фото'],
          [!!d?.headline, 'заголовок профиля'],
          [!!d?.short_bio, 'короткое описание'],
          [!!d?.about, 'раздел «О себе»'],
          [(data.skills?.length ?? 0) >= 3, 'хотя бы 3 навыка'],
          [(data.portfolio?.length ?? 0) > 0, 'работу в портфолио'],
          [!!(data.experience?.length || data.education?.length), 'опыт или образование'],
          [!!telegram, 'Telegram для связи'],
          [!!(p.city || p.country), 'город'],
        ]
      : [
          [!!p.avatar_url, 'логотип'],
          [!!c?.short_description, 'описание компании'],
          [!!c?.website, 'сайт'],
          [!!(c?.telegram || c?.phone), 'телефон или Telegram'],
          [!!c?.contact_email, 'почту для связи'],
          [!!(p.city || p.country), 'город'],
        ]
  const done = checks.filter(([ok]) => ok).length
  const percent = Math.round((done / checks.length) * 100)
  if (percent === 100) return null
  const missing = checks.filter(([ok]) => !ok).map(([, label]) => label)

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">Профиль заполнен</h2>
        <span className="text-sm font-semibold text-primary">{percent}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-[13px] text-muted">
        Добавьте {missing.slice(0, 3).join(', ')}
        {missing.length > 3 && ` и ещё ${missing.length - 3}`} — так профиль чаще находят и ему больше доверяют.
      </p>
      <Link to={editTo} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        <Pencil className="size-4" /> Заполнить
      </Link>
    </Card>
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
