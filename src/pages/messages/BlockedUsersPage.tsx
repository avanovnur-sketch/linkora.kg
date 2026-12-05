import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDayLabel } from '@/features/messenger/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'

export default function BlockedUsersPage() {
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: queryKeys.blocks(user!.id), queryFn: () => messengerService.blocks() })

  const unblock = async (id: string) => {
    try {
      await messengerService.unblock(id)
      void queryClient.invalidateQueries({ queryKey: queryKeys.messengerAll() })
      toast.success('Пользователь разблокирован')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Чёрный список"
        description="Заблокированные пользователи не могут писать вам, а вы — им. Они не получают об этом уведомлений."
      />
      {query.isPending ? (
        <Card className="space-y-3 p-4">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : query.isError ? (
        <ErrorState title="Не удалось загрузить список" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={<Ban className="size-5" />}
          title="Список пуст"
          description="Заблокировать пользователя можно в окне чата: «Информация о чате» → «Заблокировать»."
        />
      ) : (
        <Card className="divide-y divide-border p-0">
          {query.data.map((b) => (
            <div key={b.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar src={b.avatar_url} name={b.name} size={40} square={b.account_type === 'company'} />
              <div className="min-w-0 flex-1">
                {b.username ? (
                  <Link to={ROUTES.publicProfile(b.username)} className="block truncate font-medium hover:text-primary">
                    {b.name}
                  </Link>
                ) : (
                  <p className="truncate font-medium">{b.name}</p>
                )}
                <p className="truncate text-[12.5px] text-subtle">
                  {b.username ? `@${b.username} · ` : ''}заблокирован {formatDayLabel(b.blocked_at).toLowerCase()}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void unblock(b.id)}>
                Разблокировать
              </Button>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
