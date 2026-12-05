import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { ArrowLeft, Ban, Info, MessageSquareDashed, Pin, UsersRound, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, EmptyState, Spinner } from '@/components/ui/display'
import { useToast } from '@/components/ui/Toast'
import { MESSAGES_PAGE_SIZE } from '@/constants/messenger'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'
import type { Message } from '@/types/messenger'
import { ChatInfo } from './ChatInfo'
import { Composer } from './Composer'
import { ConfirmDialog, ReportDialog, type ReportTargetState } from './dialogs'
import { dayKey, detailTitle, formatDayLabel, messagePreview } from './format'
import { MessageItem, type MessageActions } from './MessageItem'

type Pages = InfiniteData<Message[], string | undefined>
const GROUP_GAP_MS = 5 * 60 * 1000

export function ChatView({ chatId }: { chatId: string }) {
  const { user } = useAuth()
  const myId = user!.id
  const queryClient = useQueryClient()
  const toast = useToast()

  const chatQ = useQuery({
    queryKey: queryKeys.chat(chatId),
    queryFn: () => messengerService.chat(chatId),
    retry: false,
  })
  const msgsQ = useInfiniteQuery({
    queryKey: queryKeys.chatMessages(chatId),
    queryFn: ({ pageParam }) => messengerService.messages(chatId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < MESSAGES_PAGE_SIZE ? undefined : last[last.length - 1]?.created_at),
    enabled: chatQ.isSuccess,
  })

  const chat = chatQ.data
  // Новые сверху вниз: [0] — самое новое
  const messages = useMemo(() => msgsQ.data?.pages.flat() ?? [], [msgsQ.data])

  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editing, setEditing] = useState<Message | null>(null)
  const [deleting, setDeleting] = useState<Message | null>(null)
  const [report, setReport] = useState<ReportTargetState>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [highlight, setHighlight] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const members = chat?.members
  const memberMap = useMemo(() => new Map((members ?? []).map((m) => [m.id, m])), [members])
  const nameOf = useCallback(
    (id: string | null) => (id ? (memberMap.get(id)?.name ?? 'Участник') : 'Удалённый пользователь'),
    [memberMap],
  )
  // Самая поздняя отметка о прочтении среди собеседников
  const othersReadAt = useMemo(
    () =>
      (members ?? [])
        .filter((m) => m.active && m.id !== myId)
        .reduce((max, m) => Math.max(max, new Date(m.last_read_at).getTime()), 0),
    [members, myId],
  )

  const refreshLists = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chats(myId) })
    void queryClient.invalidateQueries({ queryKey: queryKeys.unreadTotal(myId) })
  }, [queryClient, myId])

  // Отметить прочитанным, когда пришло чужое сообщение и вкладка видна
  const newest = messages[0]
  const newestForeignId = newest && newest.sender_id !== myId ? newest.id : null
  useEffect(() => {
    if (!newestForeignId) return
    const mark = () => {
      if (document.hidden) return
      messengerService.markRead(chatId).then(refreshLists, () => undefined)
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [newestForeignId, chatId, refreshLists])

  // Подгрузка истории, когда пользователь докрутил до верха
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = msgsQ
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
      },
      { root: listRef.current, rootMargin: '200px 0px 0px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const patchMessage = useCallback(
    (id: string, patch: (m: Message) => Message) => {
      queryClient.setQueryData<Pages>(queryKeys.chatMessages(chatId), (data) =>
        data ? { ...data, pages: data.pages.map((p) => p.map((m) => (m.id === id ? patch(m) : m))) } : data,
      )
    },
    [queryClient, chatId],
  )

  const onSent = useCallback(
    (m: Message) => {
      queryClient.setQueryData<Pages>(queryKeys.chatMessages(chatId), (data) => {
        if (!data || data.pages.some((p) => p.some((x) => x.id === m.id))) return data
        const [first = [], ...rest] = data.pages
        return { ...data, pages: [[m, ...first], ...rest] }
      })
      setReplyTo(null)
      refreshLists()
      listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [queryClient, chatId, refreshLists],
  )

  const jumpTo = useCallback(
    (id: string) => {
      const el = document.getElementById(`msg-${id}`)
      if (!el) return toast.info('Сообщение выше в истории — прокрутите вверх')
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      setHighlight(id)
      window.setTimeout(() => setHighlight((h) => (h === id ? null : h)), 1600)
    },
    [toast],
  )

  const actions = useMemo<MessageActions>(
    () => ({
      reply: (m) => {
        setEditing(null)
        setReplyTo(m)
      },
      edit: (m) => {
        setReplyTo(null)
        setEditing(m)
      },
      remove: (m) => setDeleting(m),
      react: (m, emoji) => {
        messengerService.react(m.id, emoji).then(
          (reactions) => patchMessage(m.id, (x) => ({ ...x, reactions })),
          (err) => toast.error(getErrorMessage(err)),
        )
      },
      pin: (m, pinned) => {
        messengerService.pin(m.id, pinned).then(
          () => {
            patchMessage(m.id, (x) => ({ ...x, is_pinned: pinned }))
            void queryClient.invalidateQueries({ queryKey: queryKeys.chat(chatId) })
          },
          (err) => toast.error(getErrorMessage(err)),
        )
      },
      report: (m) => setReport({ type: 'message', id: m.id, label: messagePreview(m).slice(0, 120) }),
      copy: (m) => {
        if (!m.body) return
        navigator.clipboard.writeText(m.body).then(
          () => toast.success('Текст скопирован'),
          () => toast.error('Не удалось скопировать'),
        )
      },
      jumpTo,
    }),
    [patchMessage, queryClient, chatId, toast, jumpTo],
  )

  if (chatQ.isPending) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner label="Загрузка чата" />
      </div>
    )
  }
  if (chatQ.isError || !chat) {
    return (
      <div className="grid h-full place-items-center p-6">
        <EmptyState
          icon={<MessageSquareDashed className="size-5" />}
          title="Чат недоступен"
          description="Чат не найден или вы больше в нём не участвуете."
          action={
            <Link to={ROUTES.messages}>
              <Button size="sm" variant="outline">
                К списку чатов
              </Button>
            </Link>
          }
        />
      </div>
    )
  }

  const isGroup = chat.kind === 'group'
  const isAdmin = chat.my_role === 'owner' || chat.my_role === 'admin'
  const title = detailTitle(chat, myId)
  const peer = isGroup ? undefined : chat.members.find((m) => m.id !== myId)
  const pinned = chat.pinned[0]

  // Строки ленты (снизу вверх): сообщение, а над ним — разделитель дня, если день сменился
  const rows: ReactNode[] = []
  messages.forEach((m, i) => {
    const older = messages[i + 1]
    const newDay = !older || dayKey(older.created_at) !== dayKey(m.created_at)
    const showHeader =
      newDay ||
      !older ||
      older.kind === 'system' ||
      older.sender_id !== m.sender_id ||
      new Date(m.created_at).getTime() - new Date(older.created_at).getTime() > GROUP_GAP_MS
    rows.push(
      <MessageItem
        key={m.id}
        m={m}
        myId={myId}
        isGroup={isGroup}
        showHeader={showHeader}
        sender={m.sender_id ? memberMap.get(m.sender_id) : undefined}
        nameOf={nameOf}
        read={m.sender_id === myId && new Date(m.created_at).getTime() <= othersReadAt}
        canPin={!isGroup || isAdmin}
        canModerate={isGroup && isAdmin}
        highlighted={highlight === m.id}
        actions={actions}
      />,
    )
    if (newDay) {
      rows.push(
        <div key={`d-${m.id}`} className="sticky top-0 z-[1] flex justify-center py-2">
          <span className="rounded-full bg-surface/90 px-3 py-0.5 text-[12px] font-medium text-muted shadow-card ring-1 ring-border backdrop-blur">
            {formatDayLabel(m.created_at)}
          </span>
        </div>,
      )
    }
  })

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
        <Link to={ROUTES.messages} aria-label="К списку чатов" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 md:hidden">
          <ArrowLeft className="size-5" />
        </Link>
        <button type="button" onClick={() => setInfoOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {isGroup ? (
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
              <UsersRound className="size-5" />
            </span>
          ) : (
            <Avatar src={peer?.avatar_url} name={title} size={40} square={peer?.account_type === 'company'} />
          )}
          <span className="min-w-0">
            <span className="block truncate font-semibold">{title}</span>
            <span className="block truncate text-[12.5px] text-muted">
              {isGroup
                ? `${chat.members.filter((m) => m.active).length} участн.`
                : peer?.username
                  ? `@${peer.username}${peer.headline ? ` · ${peer.headline}` : ''}`
                  : 'Аккаунт удалён'}
            </span>
          </span>
        </button>
        <Button variant="ghost" size="icon" onClick={() => setInfoOpen(true)} aria-label="Информация о чате">
          <Info className="size-[18px]" />
        </Button>
      </header>

      {pinned && (
        <div className="flex items-center gap-2 border-b border-border bg-surface px-3 py-1.5 sm:px-4">
          <Pin className="size-4 shrink-0 text-primary" />
          <button type="button" onClick={() => jumpTo(pinned.id)} className="min-w-0 flex-1 text-left">
            <span className="block text-[12px] font-semibold text-primary">
              Закреплённое{chat.pinned.length > 1 ? ` (${chat.pinned.length})` : ''}
            </span>
            <span className="block truncate text-[13px] text-muted">{messagePreview(pinned)}</span>
          </button>
          {(!isGroup || isAdmin) && (
            <button
              type="button"
              onClick={() => actions.pin(pinned, false)}
              aria-label="Открепить"
              className="grid size-7 place-items-center rounded-full text-subtle hover:bg-surface-2"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}

      <div ref={listRef} className="scrollbar-thin flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain bg-bg pb-3">
        {msgsQ.isPending ? (
          <div className="grid flex-1 place-items-center">
            <Spinner />
          </div>
        ) : msgsQ.isError ? (
          <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">
            <p>
              Не удалось загрузить сообщения.{' '}
              <button type="button" className="text-primary underline" onClick={() => msgsQ.refetch()}>
                Повторить
              </button>
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="grid flex-1 place-items-center p-6 text-center">
            <div>
              <p className="font-medium">Сообщений пока нет</p>
              <p className="mt-1 text-sm text-muted">Напишите первое сообщение — {isGroup ? 'его увидят все участники' : 'собеседник увидит его сразу'}.</p>
            </div>
          </div>
        ) : (
          <>
            {rows}
            <div ref={sentinelRef} className="h-1 shrink-0" />
            {isFetchingNextPage && (
              <div className="flex justify-center py-3">
                <Spinner />
              </div>
            )}
            {!hasNextPage && <p className="py-4 text-center text-[12px] text-subtle">Начало переписки</p>}
          </>
        )}
      </div>

      {chat.can_send ? (
        <Composer
          key={chatId}
          chatId={chatId}
          replyTo={replyTo}
          editing={editing}
          nameOf={nameOf}
          onCancelReply={() => setReplyTo(null)}
          onCancelEdit={() => setEditing(null)}
          onSent={onSent}
          onEdited={(m) => {
            patchMessage(m.id, () => m)
            setEditing(null)
            refreshLists()
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border bg-surface px-4 py-3.5 text-center text-sm text-muted">
          <Ban className="size-4" />
          {!chat.peer_id
            ? 'Собеседник удалил аккаунт — отправка сообщений недоступна.'
            : chat.i_blocked
              ? 'Вы заблокировали этого пользователя.'
              : 'Пользователь ограничил переписку с вами.'}
          {chat.i_blocked && chat.peer_id && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                messengerService.unblock(chat.peer_id!).then(
                  () => {
                    void queryClient.invalidateQueries({ queryKey: queryKeys.chat(chatId) })
                    toast.success('Пользователь разблокирован')
                  },
                  (err) => toast.error(getErrorMessage(err)),
                )
              }
            >
              Разблокировать
            </Button>
          )}
        </div>
      )}

      <ChatInfo chat={chat} open={infoOpen} onClose={() => setInfoOpen(false)} onReport={(t) => {
        setInfoOpen(false)
        setReport(t)
      }} />
      <ReportDialog target={report} onClose={() => setReport(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Удалить сообщение у всех?"
        description="Сообщение исчезнет у всех участников. Отменить это нельзя."
        confirmLabel="Удалить"
        danger
        onConfirm={async () => {
          if (!deleting) return
          try {
            await messengerService.remove(deleting.id)
            patchMessage(deleting.id, (x) => ({ ...x, deleted_at: new Date().toISOString(), body: null, attachment: null, reactions: {}, is_pinned: false }))
            if (editing?.id === deleting.id) setEditing(null)
            if (replyTo?.id === deleting.id) setReplyTo(null)
            void queryClient.invalidateQueries({ queryKey: queryKeys.chat(chatId) })
            refreshLists()
          } catch (err) {
            toast.error(getErrorMessage(err))
          }
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}
