import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  Briefcase,
  Building2,
  ExternalLink,
  FolderKanban,
  Lock,
  MessagesSquare,
  Package,
  Plug,
  Search,
  ShieldCheck,
  Store,
  UserRound,
} from 'lucide-react'
import { Avatar, Badge, Card, CardHeader, ProgressBar, Spinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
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

  return (
    <div className="space-y-6">
      {/* Приветствие */}
      <Card className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
          <Avatar src={profile.avatar_url} name={name} size={64} square={!isDev} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">Добро пожаловать</p>
            <h1 className="truncate text-2xl font-bold">{name}</h1>
            <div className="mt-1.5 flex flex-wrap gap-2">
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
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-border-strong px-3.5 py-2 text-sm font-medium transition-colors hover:bg-surface-2 sm:self-center"
            >
              Публичный профиль <ExternalLink className="size-4" />
            </Link>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {completeness && <CompletenessCard percent={completeness.percent} items={completeness.items} isDev={isDev} />}

        <div className="space-y-6">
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
                to={isDev ? ROUTES.dashboardProfile : ROUTES.dashboardCompany}
                Icon={isDev ? UserRound : Building2}
                label={isDev ? 'Редактировать анкету' : 'Редактировать профиль'}
              />
              {isDev && <QuickRow to={ROUTES.dashboardPortfolio} Icon={FolderKanban} label="Портфолио" />}
            </ul>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Скоро на платформе" description="Эти возможности появятся на следующих этапах" />
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4 sm:p-6">
          {(isDev
            ? [
                { Icon: Briefcase, label: 'Вакансии и отклики' },
                { Icon: Package, label: 'Мои услуги' },
                { Icon: Store, label: 'Продажа готовых проектов' },
                { Icon: MessagesSquare, label: 'Сообщения' },
              ]
            : [
                { Icon: Search, label: 'Поиск исполнителей' },
                { Icon: Briefcase, label: 'Вакансии и заказы' },
                { Icon: Store, label: 'Маркетплейс проектов' },
                { Icon: MessagesSquare, label: 'Сообщения' },
              ]
          ).map(({ Icon, label }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-dashed border-border-strong px-4 py-3 text-sm text-muted">
              <Icon className="size-[18px]" /> {label}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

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
                  to={isDev ? `${ROUTES.dashboardProfile}/${i.step ?? 1}` : ROUTES.dashboardCompany}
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
