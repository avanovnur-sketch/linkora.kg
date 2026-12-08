import { Link } from 'react-router'
import { Avatar } from '@/components/ui/display'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAgo } from '@/features/community/format'
import { cn } from '@/lib/cn'
import type { AppNotification } from '@/types/notifications'
import { describeNotification } from './describe'

/** Одно уведомление: аватар автора (или значок события), текст, время, отметка «новое» */
export function NotificationItem({
  notification: n,
  onOpen,
  compact,
}: {
  notification: AppNotification
  /** Вызывается при переходе по уведомлению (отметить прочитанным, закрыть панель) */
  onOpen: (n: AppNotification) => void
  compact?: boolean
}) {
  const { profile } = useAuth()
  const view = describeNotification(n, profile?.username)
  const Icon = view.icon
  const unread = !n.read_at
  const name = n.actor?.display_name || (n.actor?.username ? `@${n.actor.username}` : null)

  const body = (
    <>
      <span className="relative shrink-0">
        {n.actor ? (
          <Avatar src={n.actor.avatar_url} name={name} size={compact ? 36 : 40} />
        ) : (
          <span className={cn('grid place-items-center rounded-full bg-primary-soft text-primary', compact ? 'size-9' : 'size-10')}>
            <Icon className="size-[18px]" />
          </span>
        )}
        {n.actor && (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full bg-surface text-primary ring-2 ring-surface">
            <Icon className="size-3" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[13.5px] leading-snug', unread ? 'text-fg' : 'text-muted')}>
          {name && <span className="font-semibold text-fg">{name} </span>}
          {view.text}
        </span>
        {view.excerpt && <span className="mt-0.5 block truncate text-[12.5px] text-subtle">{view.excerpt}</span>}
        <span className="mt-0.5 block text-[12px] text-subtle">{formatAgo(n.created_at)}</span>
      </span>
      {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Новое" />}
    </>
  )

  const cls = cn(
    'flex w-full items-start gap-3 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none',
    compact ? 'px-4 py-3' : 'rounded-xl px-3 py-3 sm:px-4',
    unread && 'bg-primary-soft/40',
  )

  return view.href ? (
    <Link to={view.href} onClick={() => onOpen(n)} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={() => onOpen(n)} className={cls}>
      {body}
    </button>
  )
}
