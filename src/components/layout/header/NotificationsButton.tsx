import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Bell, BellOff, CheckCheck } from 'lucide-react'
import { ErrorState } from '@/components/ui/ErrorState'
import { Popover } from '@/components/ui/Popover'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useMarkNotificationsRead, useUnreadNotifications } from '@/features/notifications/hooks'
import { NotificationItem } from '@/features/notifications/NotificationItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { notificationsService } from '@/services/notifications.service'
import type { AppNotification } from '@/types/notifications'

/** Колокольчик в шапке: число непрочитанных и последние уведомления */
export function NotificationsButton() {
  const count = useUnreadNotifications()
  return (
    <Popover
      label="Уведомления"
      className="w-[min(24rem,calc(100vw-1.5rem))]"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={count ? `Уведомления: ${count} новых` : 'Уведомления'}
          className="relative grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Bell className="size-[18px]" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10.5px] font-bold leading-none text-white ring-2 ring-bg">
              {count > 99 ? '99+' : count}
            </span>
          )}
        </button>
      )}
    >
      {(close) => <NotificationsPanel unread={count} close={close} />}
    </Popover>
  )
}

function NotificationsPanel({ unread, close }: { unread: number; close: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const markRead = useMarkNotificationsRead()
  const q = useQuery({
    queryKey: queryKeys.notificationsLatest(user!.id),
    queryFn: () => notificationsService.list(undefined, false, 20),
  })

  const open = (n: AppNotification) => {
    close()
    if (!n.read_at) void markRead([n.id]).catch((e) => toast.error(getErrorMessage(e)))
  }

  const markAll = () => {
    markRead().catch((e) => toast.error(getErrorMessage(e)))
  }

  return (
    <div className="flex max-h-[min(32rem,calc(100dvh-6rem))] flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Уведомления</p>
        {unread > 0 && (
          <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-primary hover:underline">
            <CheckCheck className="size-3.5" /> Прочитать все
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        {q.isPending ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-4/5" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : q.isError ? (
          <div className="p-4">
            <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
          </div>
        ) : q.data.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-8 text-center">
            <span className="mb-3 grid size-10 place-items-center rounded-xl bg-surface-2 text-subtle">
              <BellOff className="size-5" />
            </span>
            <p className="text-sm font-medium">Уведомлений пока нет</p>
            <p className="mt-1 text-[12.5px] text-muted">Здесь появятся отклики, заказы, комментарии, подписчики и заявки.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {q.data.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpen={open} compact />
            ))}
          </div>
        )}
      </div>

      <Link
        to={ROUTES.notifications}
        onClick={close}
        className="border-t border-border px-4 py-2.5 text-center text-[13px] font-medium text-primary hover:bg-surface-2"
      >
        Все уведомления
      </Link>
    </div>
  )
}
