import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, Eye, EyeOff, TrendingDown, TrendingUp, UserRound } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/display'
import { Skeleton } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAgo } from '@/features/community/format'
import { UserLine } from '@/features/public-profile/SocialProof'
import { cn } from '@/lib/cn'
import { queryKeys } from '@/lib/queryKeys'
import { socialProofService } from '@/services/socialProof.service'
import { pluralize } from '@/utils/format'
import { INTL_LOCALE } from '@/i18n/locale'

/**
 * «Кто смотрел профиль»: просмотры за 7 и 30 дней, график за две недели, последние зрители.
 * Считаются только вошедшие пользователи, один просмотр в день от каждого.
 */
export function ProfileViewsCard() {
  const { user } = useAuth()
  const q = useQuery({
    queryKey: queryKeys.myProfileViews(user?.id ?? ''),
    queryFn: socialProofService.myViews,
    enabled: !!user,
    staleTime: 60_000,
  })

  return (
    <Card>
      <CardHeader
        title="Кто смотрел профиль"
        description="Вошедшие пользователи за последние 30 дней"
        action={
          <Link to={ROUTES.dashboardAccount} className="inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-primary">
            <EyeOff className="size-3.5" /> Смотреть анонимно
          </Link>
        }
      />
      {q.isPending ? (
        <div className="space-y-3 p-5 sm:p-6">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : q.isError || !q.data ? (
        <p className="p-5 text-sm text-muted sm:p-6">Не удалось загрузить просмотры. Обновите страницу позже.</p>
      ) : (
        <ViewsBody data={q.data} />
      )}
    </Card>
  )
}

function ViewsBody({ data }: { data: NonNullable<Awaited<ReturnType<typeof socialProofService.myViews>>> }) {
  const diff = data.views_7 - data.views_prev_7
  const max = Math.max(1, ...data.by_day.map((d) => d.count))
  const shown = data.viewers.slice(0, 6)

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p className="font-display text-3xl font-extrabold leading-none">{data.views_7}</p>
          <p className="mt-1 flex items-center gap-1 text-[12.5px] text-muted">
            {pluralize(data.views_7, ['просмотр', 'просмотра', 'просмотров'])} за 7 дней
            {diff !== 0 && (
              <span className={cn('inline-flex items-center gap-0.5 font-medium', diff > 0 ? 'text-success' : 'text-danger')}>
                {diff > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                {diff > 0 ? `+${diff}` : diff}
              </span>
            )}
          </p>
        </div>
        <dl className="flex gap-5 text-[12.5px] text-muted">
          <div>
            <dd className="text-base font-bold text-fg">{data.viewers_30}</dd>
            <dt>{pluralize(data.viewers_30, ['человек', 'человека', 'человек'])} за 30 дн.</dt>
          </div>
          <div>
            <dd className="text-base font-bold text-fg">{data.companies_30}</dd>
            <dt>{pluralize(data.companies_30, ['компания', 'компании', 'компаний'])}</dt>
          </div>
        </dl>
      </div>

      {/* Две недели по дням */}
      <div className="flex h-16 items-end gap-1" role="img" aria-label="Просмотры по дням за две недели">
        {data.by_day.map((d) => (
          <span
            key={d.day}
            title={`${new Date(d.day).toLocaleDateString(INTL_LOCALE, { day: 'numeric', month: 'short' })}: ${d.count}`}
            className={cn('flex-1 rounded-t-sm', d.count ? 'bg-primary/70' : 'bg-surface-2')}
            style={{ height: `${Math.max(6, (d.count / max) * 100)}%` }}
          />
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <Eye className="size-4" /> Пока никто не заходил. Заполненный профиль и публикации в сообществе помогают его находить.
        </p>
      ) : (
        <ul className="space-y-3">
          {shown.map((v, i) => (
            <li key={`${v.viewed_at}-${i}`} className="flex items-center justify-between gap-3">
              {v.user && !v.anonymous ? (
                <UserLine user={v.user} size={36} />
              ) : (
                <span className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-subtle">
                    {v.account_type === 'company' ? <Building2 className="size-4" /> : <UserRound className="size-4" />}
                  </span>
                  <span className="text-sm text-muted">
                    Анонимно{v.account_type === 'company' ? ' · компания' : v.account_type === 'developer' ? ' · разработчик' : ''}
                  </span>
                </span>
              )}
              <span className="shrink-0 text-[12px] text-subtle">{formatAgo(v.viewed_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
