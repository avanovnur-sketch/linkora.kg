import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BellOff, GraduationCap, ShoppingBag, type LucideIcon } from 'lucide-react'
import { Badge, Card, CardHeader, ProgressBar } from '@/components/ui/display'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMarkNotificationsRead } from '@/features/notifications/hooks'
import { NotificationItem } from '@/features/notifications/NotificationItem'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { notificationsService } from '@/services/notifications.service'
import type { LearningItem } from '@/types/courses'
import type { OrderSummary } from '@/types/services'

/** Плитка с цифрой: значок, число, подпись; ведёт в нужный раздел */
export function KpiTile({
  to,
  icon: Icon,
  value,
  label,
  hint,
  accent,
}: {
  to: string
  icon: LucideIcon
  value: ReactNode
  label: string
  hint?: string
  accent?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group relative flex flex-col gap-3 overflow-hidden rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-card sm:p-5',
        accent ? 'border-primary/30 bg-primary-soft/60' : 'border-border bg-surface',
      )}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-5" />
      </span>
      <span>
        <span className="block font-display text-3xl font-extrabold leading-none">{value}</span>
        <span className="mt-1.5 block text-[13px] text-muted">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] text-subtle">{hint}</span>}
      </span>
      <ArrowRight className="absolute right-4 top-4 size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  )
}

function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 p-5 sm:p-6">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  )
}

/** «Продолжить обучение»: активные курсы с прогрессом и ссылкой на следующий урок */
export function ContinueLearning({ items, loading }: { items: LearningItem[] | undefined; loading: boolean }) {
  const active = (items ?? []).filter((i) => i.status === 'active' && !i.completed_at).slice(0, 3)
  const done = (items ?? []).filter((i) => i.completed_at).length
  return (
    <Card>
      <CardHeader
        title="Продолжить обучение"
        description={done ? `Пройдено курсов: ${done}` : 'Курсы, которые вы проходите сейчас'}
        action={
          <Link to={ROUTES.coursesLearning} className="text-[13px] font-medium text-primary hover:underline">
            Моё обучение
          </Link>
        }
      />
      {loading ? (
        <ListSkeleton />
      ) : active.length === 0 ? (
        <EmptyRow icon={GraduationCap} text="Сейчас вы не проходите курсы." to={ROUTES.courses} action="Выбрать курс" />
      ) : (
        <ul className="divide-y divide-border">
          {active.map((i) => {
            const lesson = i.next_lesson_id ?? i.last_lesson_id
            const href = lesson ? ROUTES.courseLesson(i.course.id, lesson) : ROUTES.courseDetail(i.course.id)
            return (
              <li key={i.enrollment_id}>
                <Link to={href} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2 sm:px-6">
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary-soft text-primary">
                    {i.course.cover ? <img src={i.course.cover} alt="" className="size-full object-cover" /> : <GraduationCap className="size-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{i.course.title}</span>
                    <span className="mt-2 flex items-center gap-3">
                      <ProgressBar value={i.progress.percent} className="h-1.5 flex-1" />
                      <span className="text-[12px] tabular-nums text-muted">{i.progress.percent}%</span>
                    </span>
                    <span className="mt-1 block text-[12px] text-subtle">
                      {i.progress.done} из {i.progress.total} уроков
                    </span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** Активные заказы — и как покупателя, и как исполнителя (список уже отфильтрован) */
export function ActiveOrders({ orders, loading }: { orders: OrderSummary[]; loading: boolean }) {
  const list = orders.slice(0, 4)
  return (
    <Card>
      <CardHeader
        title="Активные заказы"
        description="Ждут подтверждения, в работе или сданы на проверку"
        action={
          <Link to={ROUTES.servicesOrders} className="text-[13px] font-medium text-primary hover:underline">
            Все заказы
          </Link>
        }
      />
      {loading ? (
        <ListSkeleton />
      ) : list.length === 0 ? (
        <EmptyRow icon={ShoppingBag} text="Активных заказов нет." to={ROUTES.services} action="Каталог услуг" />
      ) : (
        <ul className="divide-y divide-border">
          {list.map((o) => (
            <li key={o.id}>
              <Link to={ROUTES.serviceOrder(o.id)} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2 sm:px-6">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{o.title}</span>
                    {o.unread && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Новые сообщения" />}
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                    №{o.number} · {o.role === 'seller' ? 'вы исполнитель' : 'вы покупатель'} · {o.counterpart.name}
                  </span>
                </span>
                <Badge tone={ORDER_STATUS_TONES[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Пять последних уведомлений */
export function LatestNotifications() {
  const { user } = useAuth()
  const toast = useToast()
  const markRead = useMarkNotificationsRead()
  const q = useQuery({
    queryKey: queryKeys.notificationsLatest(user!.id),
    queryFn: () => notificationsService.list(undefined, false, 20),
  })
  const list = (q.data ?? []).slice(0, 5)
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Последние события"
        action={
          <Link to={ROUTES.notifications} className="text-[13px] font-medium text-primary hover:underline">
            Все
          </Link>
        }
      />
      {q.isPending ? (
        <ListSkeleton rows={3} />
      ) : list.length === 0 ? (
        <EmptyRow icon={BellOff} text="Пока тихо. Здесь появятся отклики, заказы, комментарии и подписчики." />
      ) : (
        <div className="divide-y divide-border">
          {list.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              compact
              onOpen={(x) => {
                if (!x.read_at) void markRead([x.id]).catch((e) => toast.error(getErrorMessage(e)))
              }}
            />
          ))}
        </div>
      )}
    </Card>
  )
}

export type QuickAction = { to: string; icon: LucideIcon; label: string; hint: string }

/** Быстрые действия — самое частое в один клик */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <Card>
      <CardHeader title="Быстрые действия" />
      <div className="grid grid-cols-2 gap-2 p-3 sm:p-4">
        {actions.map(({ to, icon: Icon, label, hint }) => (
          <Link
            key={label}
            to={to}
            className="group flex flex-col gap-2 rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
          >
            <Icon className="size-[18px] text-primary" />
            <span>
              <span className="block text-[13.5px] font-semibold leading-tight">{label}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-muted">{hint}</span>
            </span>
          </Link>
        ))}
      </div>
    </Card>
  )
}

function EmptyRow({ icon: Icon, text, to, action }: { icon: LucideIcon; text: string; to?: string; action?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-subtle">
        <Icon className="size-5" />
      </span>
      <p className="max-w-xs text-[13px] text-muted">{text}</p>
      {to && action && (
        <Link to={to} className="text-[13px] font-medium text-primary hover:underline">
          {action}
        </Link>
      )}
    </div>
  )
}
