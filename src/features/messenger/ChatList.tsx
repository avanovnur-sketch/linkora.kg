import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Archive, BellOff, MessagesSquare, Pin, Plus, Search, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/inputs'
import { Skeleton } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'
import type { ChatListItem } from '@/types/messenger'
import { chatTitle, contentPreview, formatChatTime } from './format'

function useChats() {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.chats(user!.id),
    queryFn: () => messengerService.chats(),
    refetchInterval: 60_000,
  })
}

/** Список чатов с поиском. view = 'all' — обычные, 'archive' — архив. */
export function ChatList({
  view,
  activeId,
  onNewChat,
}: {
  view: 'all' | 'archive'
  activeId?: string
  onNewChat: () => void
}) {
  const query = useChats()
  const [search, setSearch] = useState('')

  const { items, archivedCount, archivedUnread } = useMemo(() => {
    const all = query.data ?? []
    const q = search.trim().toLowerCase()
    const archived = all.filter((c) => c.is_archived)
    const list = all
      .filter((c) => (view === 'archive' ? c.is_archived : !c.is_archived))
      .filter((c) => !q || chatTitle(c).toLowerCase().includes(q) || c.peer?.username?.toLowerCase().includes(q))
    return {
      items: list,
      archivedCount: archived.length,
      archivedUnread: archived.reduce((s, c) => s + (c.is_muted ? 0 : c.unread), 0),
    }
  }, [query.data, search, view])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-border p-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">{view === 'archive' ? 'Архив' : 'Чаты'}</h1>
          <Button size="sm" onClick={onNewChat}>
            <Plus className="size-4" /> Новый чат
          </Button>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по чатам"
          aria-label="Поиск по чатам"
          leftIcon={<Search className="size-4" />}
        />
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {view === 'archive' ? (
          <Link to={ROUTES.messages} className="block border-b border-border px-4 py-2.5 text-[13px] font-medium text-primary hover:bg-surface-2">
            ← Все чаты
          </Link>
        ) : (
          archivedCount > 0 && (
            <Link
              to={ROUTES.messagesArchive}
              className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-[13.5px] text-muted hover:bg-surface-2"
            >
              <Archive className="size-4" />
              <span className="flex-1">Архив</span>
              <span className="text-[12px] text-subtle">{archivedUnread > 0 ? `${archivedUnread} новых` : archivedCount}</span>
            </Link>
          )
        )}

        {query.isPending ? (
          <div className="space-y-1 p-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="size-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="p-3">
            <ErrorState title="Не удалось загрузить чаты" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="mb-3 grid size-11 place-items-center rounded-xl bg-surface-2 text-muted">
              <MessagesSquare className="size-5" />
            </span>
            <p className="font-medium">{search ? 'Ничего не найдено' : view === 'archive' ? 'В архиве пусто' : 'Пока нет переписки'}</p>
            {!search && view === 'all' && (
              <p className="mt-1 text-[13px] text-muted">
                Начните чат по имени пользователя или кнопкой «Написать на Linkora» в профиле.
              </p>
            )}
          </div>
        ) : (
          <ul>
            {items.map((c) => (
              <li key={c.id}>
                <ChatRow chat={c} active={c.id === activeId} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function ChatRow({ chat, active }: { chat: ChatListItem; active: boolean }) {
  const { user } = useAuth()
  const title = chatTitle(chat)
  const last = chat.last_message
  const mine = last?.sender_id === user!.id
  const preview = !last
    ? chat.kind === 'group'
      ? `${chat.members_count ?? 1} участн.`
      : 'Нет сообщений'
    : last.kind === 'system'
      ? last.body ?? ''
      : `${mine ? 'Вы: ' : ''}${contentPreview(last)}`

  return (
    <Link
      to={ROUTES.chat(chat.id)}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 px-4 py-3 transition-colors',
        active ? 'bg-primary-soft' : 'hover:bg-surface-2',
      )}
    >
      {chat.kind === 'group' ? (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <UsersRound className="size-5" />
        </span>
      ) : (
        <Avatar src={chat.peer?.avatar_url} name={title} size={44} square={chat.peer?.account_type === 'company'} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className={cn('min-w-0 flex-1 truncate text-[14.5px]', chat.unread > 0 ? 'font-bold' : 'font-semibold')}>{title}</p>
          {chat.is_pinned && <Pin className="size-3.5 shrink-0 text-subtle" aria-label="Закреплён" />}
          {chat.is_muted && <BellOff className="size-3.5 shrink-0 text-subtle" aria-label="Без звука" />}
          <span className="shrink-0 text-[11.5px] text-subtle">{formatChatTime(chat.last_message_at ?? chat.created_at)}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <p className={cn('min-w-0 flex-1 truncate text-[13px]', chat.unread > 0 ? 'text-fg' : 'text-muted')}>{preview}</p>
          {chat.unread > 0 && (
            <span
              className={cn(
                'grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-semibold',
                chat.is_muted ? 'bg-border-strong text-fg' : 'bg-primary text-primary-fg',
              )}
            >
              {chat.unread > 99 ? '99+' : chat.unread}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
