import { useSearchParams } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { BellOff, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { useMarkNotificationsRead, useUnreadNotifications } from '@/features/notifications/hooks'
import { NotificationItem } from '@/features/notifications/NotificationItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { NOTIFICATIONS_PAGE, notificationsService } from '@/services/notifications.service'
import type { AppNotification } from '@/types/notifications'

type Filter = 'all' | 'unread'

export default function NotificationsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const markRead = useMarkNotificationsRead()
  const unread = useUnreadNotifications()
  const [params, setParams] = useSearchParams()
  const filter: Filter = params.get('filter') === 'unread' ? 'unread' : 'all'

  const q = useInfiniteQuery({
    queryKey: queryKeys.notifications(user!.id, filter === 'unread'),
    queryFn: ({ pageParam }) => notificationsService.list(pageParam, filter === 'unread'),
    initialPageParam: undefined as { before: string; beforeId: string } | undefined,
    getNextPageParam: (last) => {
      const tail = last[last.length - 1]
      return last.length < NOTIFICATIONS_PAGE || !tail ? undefined : { before: tail.created_at, beforeId: tail.id }
    },
  })

  const open = (n: AppNotification) => {
    if (!n.read_at) void markRead([n.id]).catch((e) => toast.error(getErrorMessage(e)))
  }

  const items = q.data?.pages.flat() ?? []

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Уведомления"
        description="Отклики, заказы, комментарии, подписчики, заявки в группы и на курсы."
        action={
          unread > 0 && (
            <Button variant="outline" size="sm" onClick={() => markRead().catch((e) => toast.error(getErrorMessage(e)))}>
              <CheckCheck className="size-4" /> Прочитать все
            </Button>
          )
        }
      />

      <SegmentTabs
        label="Фильтр уведомлений"
        className="mb-4 w-fit"
        value={filter}
        onChange={(f) => setParams(f === 'unread' ? { filter: 'unread' } : {}, { replace: true })}
        tabs={[
          { id: 'all', label: 'Все' },
          { id: 'unread', label: unread > 0 ? `Непрочитанные · ${unread}` : 'Непрочитанные' },
        ]}
      />

      {q.isPending ? (
        <Card className="space-y-4 p-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          ))}
        </Card>
      ) : q.isError ? (
        <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BellOff className="size-5" />}
          title={filter === 'unread' ? 'Всё прочитано' : 'Уведомлений пока нет'}
          description={
            filter === 'unread'
              ? 'Новые уведомления появятся здесь сразу, как только что-то произойдёт.'
              : 'Здесь появятся отклики на вакансии, заказы, комментарии к публикациям, новые подписчики и заявки.'
          }
        />
      ) : (
        <div className="space-y-4">
          <Card className="divide-y divide-border overflow-hidden p-1.5">
            {items.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpen={open} />
            ))}
          </Card>
          {q.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
                Показать ещё
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
