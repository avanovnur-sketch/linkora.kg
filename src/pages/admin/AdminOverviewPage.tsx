import type { ComponentType } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, Briefcase, Building2, EyeOff, Flag, MessageSquareText, Pin, UserPlus, UsersRound, UserX, Wallet } from 'lucide-react'
import { Card, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { adminService } from '@/services/admin.service'

type Stat = {
  label: string
  value: number
  icon: ComponentType<{ className?: string }>
  to?: string
  /** Требует внимания, если больше нуля */
  attention?: boolean
  hint?: string
}

function StatCard({ s }: { s: Stat }) {
  const hot = s.attention && s.value > 0
  const body = (
    <Card className={cn('h-full p-5 transition-colors', s.to && 'hover:border-border-strong', hot && 'border-warning/50 bg-warning-soft')}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{s.label}</p>
        <s.icon className={cn('size-4', hot ? 'text-warning' : 'text-subtle')} />
      </div>
      <p className="mt-2 text-3xl font-bold">{s.value}</p>
      {s.hint && <p className="mt-1 text-[12px] text-subtle">{s.hint}</p>}
    </Card>
  )
  return s.to ? (
    <Link to={s.to} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-primary">
      {body}
    </Link>
  ) : (
    body
  )
}

export default function AdminOverviewPage() {
  const q = useQuery({ queryKey: queryKeys.adminOverview(), queryFn: adminService.overview, refetchInterval: 60_000 })

  return (
    <>
      <PageHeader title="Администрирование" description="Что требует внимания и как растёт платформа. Цифры — из базы в реальном времени." />
      {q.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : q.isError ? (
        <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-[15px] font-semibold">Требует внимания</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard s={{ label: 'Открытые жалобы', value: q.data.reports_open, icon: Flag, to: ROUTES.adminReports, attention: true }} />
              {q.data.is_admin && (
                <StatCard
                  s={{
                    label: 'Заявки на проверку компаний',
                    value: q.data.verifications_pending,
                    icon: BadgeCheck,
                    to: ROUTES.adminCompanies,
                    attention: true,
                  }}
                />
              )}
              {q.data.is_admin && q.data.billing_pending !== null && (
                <StatCard
                  s={{ label: 'Оплаты на проверке', value: q.data.billing_pending, icon: Wallet, to: ROUTES.adminBilling, attention: true }}
                />
              )}
              <StatCard s={{ label: 'Скрытые отзывы о работодателях', value: q.data.reviews_hidden, icon: EyeOff, to: ROUTES.adminReviews }} />
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-semibold">Пользователи</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard s={{ label: 'Всего аккаунтов', value: q.data.users_total, icon: UsersRound, to: q.data.is_admin ? ROUTES.adminUsers : undefined }} />
              <StatCard s={{ label: 'Новых за 7 дней', value: q.data.users_7d, icon: UserPlus }} />
              <StatCard s={{ label: 'Специалисты', value: q.data.developers, icon: UsersRound }} />
              <StatCard s={{ label: 'Компании', value: q.data.companies, icon: Building2 }} />
              <StatCard
                s={{ label: 'Не закончили регистрацию', value: q.data.not_onboarded, icon: UserX, hint: 'Вошли, но не заполнили профиль' }}
              />
              <StatCard s={{ label: 'Подтверждённые компании', value: q.data.companies_verified, icon: BadgeCheck }} />
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-semibold">Активность</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard s={{ label: 'Открытые вакансии', value: q.data.jobs_open, icon: Briefcase, to: ROUTES.jobs }} />
              <StatCard s={{ label: 'Публикаций за 7 дней', value: q.data.posts_7d, icon: MessageSquareText, to: ROUTES.community }} />
              <StatCard s={{ label: 'Закреплённые вакансии', value: q.data.jobs_featured, icon: Pin }} />
              {q.data.is_admin && q.data.billing_paid_30d !== null && (
                <StatCard
                  s={{ label: 'Подтверждено оплат за 30 дней', value: q.data.billing_paid_30d, icon: Wallet, to: ROUTES.adminBilling, hint: 'Сумма в сомах' }}
                />
              )}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
