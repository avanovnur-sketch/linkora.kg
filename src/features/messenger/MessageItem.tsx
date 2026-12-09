import { memo, useState } from 'react'
import { Link } from 'react-router'
import {
  Check,
  CheckCheck,
  Copy,
  Flag,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Reply,
  SmilePlus,
  Trash2,
} from 'lucide-react'
import { Avatar } from '@/components/ui/display'
import { DropdownMenu, Popover, type MenuItem } from '@/components/ui/Popover'
import { EDIT_WINDOW_MS, REACTIONS } from '@/constants/messenger'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/cn'
import type { ChatMember, Message } from '@/types/messenger'
import { ChatFile, ChatImage, ChatVoice } from './attachments'
import { formatTime, messagePreview, splitLinks } from './format'

export type MessageActions = {
  reply: (m: Message) => void
  edit: (m: Message) => void
  remove: (m: Message) => void
  react: (m: Message, emoji: string) => void
  pin: (m: Message, pinned: boolean) => void
  report: (m: Message) => void
  copy: (m: Message) => void
  jumpTo: (id: string) => void
}

type Props = {
  m: Message
  myId: string
  isGroup: boolean
  /** Первое сообщение в серии от одного отправителя — показываем имя и аватар */
  showHeader: boolean
  sender: ChatMember | undefined
  nameOf: (userId: string | null) => string
  read: boolean
  canPin: boolean
  canModerate: boolean
  highlighted: boolean
  actions: MessageActions
}

function MessageItemImpl({ m, myId, isGroup, showHeader, sender, nameOf, read, canPin, canModerate, highlighted, actions }: Props) {
  // Момент отрисовки для окна редактирования (48 ч); через useState, чтобы рендер был «чистым»
  const [renderedAt] = useState(() => Date.now())
  const mine = m.sender_id === myId
  const deleted = !!m.deleted_at

  if (m.kind === 'system') {
    return (
      <div className="flex justify-center py-1.5">
        <p className="max-w-[85%] rounded-full bg-surface-2 px-3 py-1 text-center text-[12.5px] text-muted">
          <span className="font-medium">{mine ? 'Вы' : nameOf(m.sender_id)}</span> {m.body}
        </p>
      </div>
    )
  }

  const editable = mine && !deleted && m.kind !== 'voice' && renderedAt - new Date(m.created_at).getTime() < EDIT_WINDOW_MS
  const menu: MenuItem[] = deleted
    ? []
    : [
        { label: 'Ответить', icon: <Reply />, onSelect: () => actions.reply(m) },
        ...(m.body ? [{ label: 'Копировать текст', icon: <Copy />, onSelect: () => actions.copy(m) }] : []),
        ...(canPin
          ? [
              m.is_pinned
                ? { label: 'Открепить', icon: <PinOff />, onSelect: () => actions.pin(m, false) }
                : { label: 'Закрепить', icon: <Pin />, onSelect: () => actions.pin(m, true) },
            ]
          : []),
        ...(editable ? [{ label: 'Изменить', icon: <Pencil />, onSelect: () => actions.edit(m) }] : []),
        ...(mine || canModerate
          ? [{ type: 'separator' as const }, { label: 'Удалить у всех', icon: <Trash2 />, danger: true, onSelect: () => actions.remove(m) }]
          : []),
        ...(!mine ? [{ type: 'separator' as const }, { label: 'Пожаловаться', icon: <Flag />, danger: true, onSelect: () => actions.report(m) }] : []),
      ]

  const reactions = Object.entries(m.reactions ?? {}).filter(([, users]) => users.length > 0)
  const showAvatar = isGroup && !mine

  return (
    <div id={`msg-${m.id}`} className={cn('group flex gap-2 px-3 sm:px-4', mine ? 'justify-end' : 'justify-start', showHeader ? 'pt-2.5' : 'pt-0.5')}>
      {showAvatar && (
        <div className="w-8 shrink-0 self-end">
          {showHeader && sender?.username ? (
            <Link to={ROUTES.publicProfile(sender.username)} aria-label={sender.name} tabIndex={-1}>
              <Avatar src={sender.avatar_url} name={sender.name} size={32} />
            </Link>
          ) : showHeader ? (
            <Avatar name={nameOf(m.sender_id)} size={32} />
          ) : null}
        </div>
      )}

      <div className={cn('flex max-w-[82%] items-center gap-1 sm:max-w-[70%]', mine && 'flex-row-reverse')}>
        <div className="min-w-0">
          {showAvatar && showHeader && <p className="mb-0.5 px-1 text-[12px] font-semibold text-primary">{nameOf(m.sender_id)}</p>}
          <div
            className={cn(
              'rounded-2xl px-3 py-2 text-[14.5px] leading-snug transition-shadow',
              mine ? 'rounded-br-md bg-primary text-primary-fg' : 'rounded-bl-md border border-border bg-surface',
              deleted && 'opacity-70',
              highlighted && 'ring-2 ring-warning ring-offset-2 ring-offset-bg',
            )}
          >
            {m.reply_to && !deleted && (
              <button
                type="button"
                onClick={() => actions.jumpTo(m.reply_to!.id)}
                className={cn(
                  'mb-1.5 block w-full max-w-72 border-l-2 py-0.5 pl-2 text-left text-[12.5px]',
                  mine ? 'border-white/70' : 'border-primary',
                )}
              >
                <span className={cn('block font-semibold', !mine && 'text-primary')}>
                  {m.reply_to.sender_id === myId ? 'Вы' : nameOf(m.reply_to.sender_id)}
                </span>
                <span className="line-clamp-2 opacity-85">{messagePreview(m.reply_to)}</span>
              </button>
            )}

            {deleted ? (
              <p className="italic">Сообщение удалено</p>
            ) : (
              <>
                {m.attachment && m.kind === 'image' && <ChatImage attachment={m.attachment} />}
                {m.attachment && m.kind === 'voice' && <ChatVoice attachment={m.attachment} mine={mine} />}
                {m.attachment && m.kind === 'file' && <ChatFile attachment={m.attachment} mine={mine} />}
                {m.body && (
                  <p className={cn('whitespace-pre-wrap break-words [overflow-wrap:anywhere]', m.attachment && 'mt-1.5')}>
                    {splitLinks(m.body).map((part, i) =>
                      part.href ? (
                        <a
                          key={i}
                          href={part.href}
                          target="_blank"
                          rel="noreferrer noopener nofollow"
                          className={cn('underline underline-offset-2', mine ? 'decoration-white/60' : 'text-primary')}
                        >
                          {part.text}
                        </a>
                      ) : (
                        <span key={i}>{part.text}</span>
                      ),
                    )}
                  </p>
                )}
              </>
            )}

            <p className={cn('mt-1 flex items-center justify-end gap-1 text-[11px] tabular-nums', mine ? 'text-primary-fg/75' : 'text-subtle')}>
              {m.is_pinned && <Pin className="size-3" aria-label="Закреплено" />}
              {m.edited_at && !deleted && <span>изм.</span>}
              <time dateTime={m.created_at}>{formatTime(m.created_at)}</time>
              {mine && !deleted && (read ? <CheckCheck className="size-3.5" aria-label="Прочитано" /> : <Check className="size-3.5" aria-label="Отправлено" />)}
            </p>
          </div>

          {reactions.length > 0 && (
            <div className={cn('mt-1 flex flex-wrap gap-1', mine && 'justify-end')}>
              {reactions.map(([emoji, users]) => {
                const active = users.includes(myId)
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => actions.react(m, emoji)}
                    title={users.map((u) => (u === myId ? 'Вы' : nameOf(u))).join(', ')}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[12.5px] transition-transform active:scale-90',
                      active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-muted hover:border-border-strong',
                    )}
                  >
                    <span>{emoji}</span>
                    <span className="font-medium">{users.length}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {!deleted && (
          <div className="flex shrink-0 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            <Popover
              align={mine ? 'end' : 'start'}
              side="auto"
              label="Реакции"
              // Своя ширина по содержимому: иначе панель сжимается до ширины кнопки и эмодзи встают в столбик
              className="w-max min-w-0"
              trigger={(p) => (
                <button {...p} type="button" aria-label="Реакция" className="grid size-7 place-items-center rounded-full text-subtle hover:bg-surface-2 hover:text-fg">
                  <SmilePlus className="size-4" />
                </button>
              )}
            >
              {(close) => (
                <div className="grid grid-cols-5 gap-0.5 p-1.5">
                  {REACTIONS.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => {
                        close()
                        actions.react(m, e)
                      }}
                      className="grid size-9 place-items-center rounded-lg text-lg transition-transform hover:scale-125 hover:bg-surface-2"
                      aria-label={`Реакция ${e}`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </Popover>
            <DropdownMenu
              label="Действия с сообщением"
              align={mine ? 'end' : 'start'}
              side="auto"
              items={menu}
              trigger={(p) => (
                <button {...p} type="button" aria-label="Действия" className="grid size-7 place-items-center rounded-full text-subtle hover:bg-surface-2 hover:text-fg">
                  <MoreHorizontal className="size-4" />
                </button>
              )}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export const MessageItem = memo(MessageItemImpl)
