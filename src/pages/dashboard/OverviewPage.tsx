import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  Lock,
  MessagesSquare,
  Package,
  PenSquare,
  Plug,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserRound,
  UserSearch,
  UsersRound,
} from 'lucide-react'
import { AnimatedWaves } from '@/components/ui/AnimatedWaves'
import { Avatar, Badge, Card, CardHeader, ProgressBar, Spinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  ActiveOrders,
  ContinueLearning,
  KpiTile,
  LatestNotifications,
  QuickActions,
  type QuickAction,
} from '@/features/dashboard/DashboardWidgets'
import { ProfileViewsCard } from '@/features/dashboard/ProfileViewsCard'
import { useUnreadNotifications } from '@/features/notifications/hooks'
import { ProfileStatsBar } from '@/features/public-profile/ProfileExtras'
import { useProfileStats } from '@/features/public-profile/useProfileStats'
import { useNavBadges } from '@/hooks/useNavigation'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import { marketService } from '@/services/market.service'
import { companyService } from '@/services/company.service'
import { developerService } from '@/services/developer.service'
import { settingsService } from '@/services/settings.service'
import { socialService } from '@/services/social.service'
import type { CompanyProfileRow, DeveloperProfileRow, Enums } from '@/types/database'
import {
  companyCompleteness,
  developerCompleteness,
  loadDeveloperCounts,
  type CompletenessItem,
  type DeveloperCounts,
} from '@/utils/completeness'
import { pluralize } from '@/utils/format'

type Data = {
  dev?: DeveloperProfileRow | null
  counts?: DeveloperCounts
  company?: CompanyProfileRow | null
  connected: number
  visibility: Enums<'visibility_level'>
}

export default function OverviewPage() {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const [data, setData] = useState<Data | null>(null)
  const isDev = profile?.account_type === 'developer'
  const uid = user?.id ?? ''
  const notifications = useUnreadNotifications()
  const messages = useNavBadges().messages ?? 0
  const { data: stats } = useProfileStats(profile?.username ?? '')
  const orders = useQuery({ queryKey: queryKeys.orders(uid), queryFn: () => marketService.myOrders(), enabled: !!uid })
  const learning = useQuery({ queryKey: queryKeys.myLearning(uid), queryFn: coursesService.myLearning, enabled: !!uid })
  const active = (orders.data ?? []).filter((o) => o.status === 'pending' || o.status === 'in_progress' || o.status === 'delivered')

  useEffect(() => {
    if (!user) return
    const uid = user.id
    ;(async () => {
      const [socials, vis] = await Promise.all([socialService.list(uid), settingsService.getVisibility(uid)])
      const base = { connected: socials.length, visibility: vis?.profile_level ?? 'public' }
      if (isDev) {
        const [dev, counts] = await Promise.all([developerService.getProfile(uid), loadDeveloperCounts(uid)])
        setData({ ...base, dev, counts })
      } else {
        setData({ ...base, company: await companyService.getProfile(uid) })
      }
    })().catch(() => setData({ connected: 0, visibility: 'public' }))
  }, [user, isDev])

  if (!profile || !data) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner label={t.common.loading} />
      </div>
    )
  }

  const completeness =
    isDev && data.dev && data.counts
      ? developerCompleteness(profile, data.dev, data.counts)
      : !isDev && data.company
        ? companyCompleteness(profile, data.company)
        : null

  const name = profile.display_name || profile.first_name || ''
  const firstName = profile.first_name || name.split(' ')[0] || ''
  const inLearning = (learning.data ?? []).filter((i) => i.status === 'active' && !i.completed_at).length
  const summary = [
    notifications > 0 && `${notifications} ${pluralize(notifications, ['новое уведомление', 'новых уведомления', 'новых уведомлений'])}`,
    messages > 0 && `${messages} ${pluralize(messages, ['непрочитанный чат', 'непрочитанных чата', 'непрочитанных чатов'])}`,
    active.length > 0 && `${active.length} ${pluralize(active.length, ['активный заказ', 'активных заказа', 'активных заказов'])}`,
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      {/* Приветствие на живых волнах */}
      <section className="group relative overflow-hidden rounded-3xl border border-border bg-surface">
        <AnimatedWaves variant="cover" className="absolute inset-0" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface/95 via-surface/70 to-transparent"
        />
        <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <Avatar src={profile.avatar_url} name={name} size={72} square={!isDev} className="ring-4 ring-surface" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{greeting()}</p>
            <h1 className="truncate text-2xl font-extrabold sm:text-3xl">{firstName ? `${firstName}!` : 'Добро пожаловать!'}</h1>
            <p className="mt-1.5 text-sm text-muted">
              {summary.length ? `У вас ${summary.join(', ')}.` : 'Всё спокойно — новых событий нет.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="primary">{isDev ? 'Разработчик' : 'Компания / клиент'}</Badge>
              {isDev && data.dev?.headline && <Badge>{data.dev.headline}</Badge>}
              {!isDev && data.company?.is_verified && (
                <Badge tone="success">
                  <ShieldCheck className="size-3.5" /> Подтверждена
                </Badge>
              )}
            </div>
          </div>
          {profile.username && (
            <Link
              to={ROUTES.publicProfile(profile.username)}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-border-strong bg-surface/80 px-3.5 py-2 text-sm font-medium backdrop-blur transition-colors hover:bg-surface-2 sm:self-center"
            >
              Мой профиль <ExternalLink className="size-4" />
            </Link>
          )}
        </div>
      </section>

      {/* Цифры дня */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile to={ROUTES.notifications} icon={Bell} value={notifications} label="новых уведомлений" accent={notifications > 0} />
        <KpiTile to={ROUTES.messages} icon={MessagesSquare} value={messages} label="непрочитанных чатов" accent={messages > 0} />
        <KpiTile to={ROUTES.servicesOrders} icon={ShoppingBag} value={orders.isPending ? '…' : active.length} label="активных заказов" />
        {isDev ? (
          <KpiTile to={ROUTES.coursesLearning} icon={GraduationCap} value={learning.isPending ? '…' : inLearning} label="курсов в процессе" />
        ) : (
          <KpiTile to={ROUTES.jobsMy} icon={Briefcase} value={stats?.jobs_open ?? '…'} label="открытых вакансий" />
        )}
      </div>

      {stats && <ProfileStatsBar stats={stats} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {(isDev || inLearning > 0) && <ContinueLearning items={learning.data} loading={learning.isPending} />}
          <ActiveOrders orders={active} loading={orders.isPending} />
          <LatestNotifications />
        </div>

        <div className="space-y-6">
          {completeness && completeness.percent < 100 && (
            <CompletenessCard percent={completeness.percent} items={completeness.items} isDev={isDev} />
          )}
          <ProfileViewsCard />
          <QuickActions actions={isDev ? DEV_ACTIONS : COMPANY_ACTIONS} />
          {isDev && data.counts && (
            <Card>
              <CardHeader title="Профиль в цифрах" />
              <dl className="grid grid-cols-3 divide-x divide-border">
                {[
                  { label: pluralize(data.counts.skills, ['навык', 'навыка', 'навыков']), value: data.counts.skills },
                  { label: pluralize(data.counts.portfolio, ['проект', 'проекта', 'проектов']), value: data.counts.portfolio },
                  { label: pluralize(data.counts.experience, ['место опыта', 'места опыта', 'мест опыта']), value: data.counts.experience },
                ].map((s) => (
                  <div key={s.label} className="px-4 py-5 text-center">
                    <dd className="font-display text-2xl font-extrabold">{s.value}</dd>
                    <dt className="mt-0.5 text-[12px] text-muted">{s.label}</dt>
                  </div>
                ))}
              </dl>
            </Card>
          )}
          <Card>
            <CardHeader title="Аккаунт" />
            <ul className="divide-y divide-border text-sm">
              <QuickRow to={ROUTES.dashboardPrivacy} Icon={Lock} label="Видимость профиля" value={t.options.visibilityProfile[data.visibility]} />
              <QuickRow
                to={ROUTES.dashboardConnections}
                Icon={Plug}
                label="Подключённые аккаунты"
                value={data.connected ? `${data.connected}` : 'Нет'}
              />
              <QuickRow
                to={isDev ? ROUTES.developerProfile : ROUTES.companyProfile}
                Icon={isDev ? UserRound : Building2}
                label={isDev ? 'Редактировать анкету' : 'Редактировать профиль'}
              />
              {isDev && <QuickRow to={ROUTES.developerPortfolio} Icon={FolderKanban} label="Портфолио" />}
            </ul>
          </Card>
        </div>
      </div>

    </div>
  )
}

function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return 'Доброй ночи,'
  if (h < 12) return 'Доброе утро,'
  if (h < 18) return 'Добрый день,'
  return 'Добрый вечер,'
}

const DEV_ACTIONS: QuickAction[] = [
  { to: ROUTES.servicesNew, icon: Package, label: 'Создать услугу', hint: 'Начните получать заказы' },
  { to: ROUTES.projectsNew, icon: Store, label: 'Продать проект', hint: 'Готовый сайт или приложение' },
  { to: ROUTES.jobs, icon: Search, label: 'Найти работу', hint: 'Вакансии и стажировки' },
  { to: ROUTES.community, icon: PenSquare, label: 'Написать пост', hint: 'Поделитесь опытом' },
  { to: ROUTES.coursesNew, icon: BookOpen, label: 'Создать курс', hint: 'Научите других' },
  { to: ROUTES.developerResume, icon: FileText, label: 'Резюме в PDF', hint: 'Из вашей анкеты, для печати' },
]

const COMPANY_ACTIONS: QuickAction[] = [
  { to: ROUTES.jobsNew, icon: Briefcase, label: 'Разместить вакансию', hint: 'Найдите сотрудника' },
  { to: ROUTES.jobsCandidates, icon: UsersRound, label: 'Кандидаты', hint: 'Отклики на вакансии' },
  { to: ROUTES.services, icon: Search, label: 'Найти исполнителя', hint: 'Каталог услуг' },
  { to: ROUTES.projects, icon: Store, label: 'Купить проект', hint: 'Готовые решения' },
  { to: ROUTES.people, icon: UserSearch, label: 'Найти специалиста', hint: 'Поиск по навыкам и городу' },
  { to: ROUTES.community, icon: PenSquare, label: 'Написать пост', hint: 'Расскажите о компании' },
]

function CompletenessCard({ percent, items, isDev }: { percent: number; items: CompletenessItem[]; isDev: boolean }) {
  const todo = items.filter((i) => !i.done)
  return (
    <Card>
      <CardHeader title="Заполненность профиля" description="Полный профиль вызывает больше доверия" />
      <div className="p-5 sm:p-6">
        <div className="flex items-end gap-3">
          <span className="font-display text-4xl font-extrabold">{percent}%</span>
          <span className="mb-1.5 text-sm text-muted">{percent === 100 ? 'Отлично!' : `осталось ${todo.length} ${pluralize(todo.length, ['пункт', 'пункта', 'пунктов'])}`}</span>
        </div>
        <ProgressBar value={percent} className="mt-3" />
        {todo.length > 0 && (
          <ul className="mt-5 space-y-1">
            {todo.slice(0, 5).map((i) => (
              <li key={i.key}>
                <Link
                  to={isDev ? `${ROUTES.developerProfile}/${i.step ?? 1}` : ROUTES.companyProfile}
                  className="group flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-surface-2"
                >
                  <span>{i.label}</span>
                  <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function QuickRow({
  to,
  Icon,
  label,
  value,
}: {
  to: string
  Icon: typeof Lock
  label: string
  value?: string
}) {
  return (
    <li>
      <Link to={to} className={cn('flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2 sm:px-6')}>
        <Icon className="size-[18px] text-muted" />
        <span className="flex-1">{label}</span>
        {value && <span className="text-muted">{value}</span>}
        <ArrowRight className="size-4 text-subtle" />
      </Link>
    </li>
  )
}
