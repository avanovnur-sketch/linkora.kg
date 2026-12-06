import { memo, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  BadgeCheck,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Globe,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Repeat2,
  SmilePlus,
  Flag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { Button, ButtonAnchor } from '@/components/ui/Button'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { DropdownMenu, Popover, type MenuItem } from '@/components/ui/Popover'
import { useToast } from '@/components/ui/Toast'
import { EVENT_TYPE_LABELS, POST_KIND_LABELS, REACTION_EMOJI, REACTIONS } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { ConfirmDialog } from '@/features/messenger/dialogs'
import { splitLinks } from '@/features/messenger/format'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { communityService } from '@/services/community.service'
import type { GroupBrief, Post, PostCore, ReactionKey } from '@/types/community'
import type { UserCard } from '@/types/projects'
import { usePostCache } from './cache'
import { useCommunityActions, useMemberGuard } from './context'
import { GroupAvatar } from './GroupAvatar'
import { displayHost, eventDayParts, formatAgo, formatCount, formatEventDate, plural, postPreview, videoEmbedUrl } from './format'

const LONG_TEXT = 600

/** Текст со ссылками */
export function RichText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn('whitespace-pre-wrap break-words [overflow-wrap:anywhere]', className)}>
      {splitLinks(text).map((part, i) =>
        part.href ? (
          <a key={i} href={part.href} target="_blank" rel="noreferrer noopener nofollow" className="text-primary underline-offset-2 hover:underline">
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  )
}

function AuthorLine({ author, createdAt, edited, postId, extra }: { author: UserCard; createdAt: string; edited?: boolean; postId: string; extra?: ReactNode }) {
  const [now] = useState(() => Date.now())
  const name = (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate font-semibold">{author.name}</span>
      {author.is_verified && <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Подтверждённая компания" />}
    </span>
  )
  return (
    <div className="flex min-w-0 items-center gap-3">
      {author.username ? (
        <Link to={ROUTES.publicProfile(author.username)} tabIndex={-1} aria-hidden>
          <Avatar src={author.avatar_url} name={author.name} size={42} square={author.account_type === 'company'} />
        </Link>
      ) : (
        <Avatar src={author.avatar_url} name={author.name} size={42} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          {author.username ? (
            <Link to={ROUTES.publicProfile(author.username)} className="min-w-0 hover:text-primary">
              {name}
            </Link>
          ) : (
            name
          )}
          {extra}
        </div>
        <p className="truncate text-[12.5px] text-subtle">
          {author.headline && <>{author.headline} · </>}
          <Link to={ROUTES.communityPost(postId)} className="hover:underline">
            <time dateTime={createdAt}>{formatAgo(createdAt, now)}</time>
          </Link>
          {edited && ' · изм.'}
        </p>
      </div>
    </div>
  )
}

function ImageGrid({ images, compact }: { images: string[]; compact?: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!images.length) return null
  const shown = compact ? images.slice(0, 1) : images
  return (
    <>
      <div className={cn('mt-3 grid gap-1.5 overflow-hidden rounded-xl', shown.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
        {shown.map((p, i) => (
          <button
            key={p}
            type="button"
            onClick={() => setOpen(i)}
            className={cn(
              'relative block overflow-hidden bg-surface-2',
              shown.length === 1 ? 'max-h-[480px]' : 'aspect-[4/3]',
              shown.length === 3 && i === 0 && 'col-span-2 aspect-[2/1]',
            )}
            aria-label={`Открыть фото ${i + 1}`}
          >
            <img src={communityService.imageUrl(p)} alt="" loading="lazy" className="size-full object-cover" />
            {compact && images.length > 1 && (
              <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[12px] text-white">+{images.length - 1}</span>
            )}
          </button>
        ))}
      </div>
      {open !== null && <Lightbox images={images} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}

function Lightbox({ images, index, onIndex, onClose }: { images: string[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onIndex((index + 1) % images.length)
      if (e.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [index, images.length, onIndex, onClose])

  return (
    <div role="dialog" aria-modal aria-label="Просмотр фото" className="fixed inset-0 z-modal grid place-items-center bg-black/85 p-4" onClick={onClose}>
      <img
        src={communityService.imageUrl(images[index])}
        alt=""
        className="max-h-[90dvh] max-w-full rounded-lg object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button type="button" onClick={onClose} aria-label="Закрыть" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
        <X className="size-5" />
      </button>
      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Предыдущее фото"
            onClick={(e) => {
              e.stopPropagation()
              onIndex((index - 1 + images.length) % images.length)
            }}
            className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronLeft className="size-6" />
          </button>
          <button
            type="button"
            aria-label="Следующее фото"
            onClick={(e) => {
              e.stopPropagation()
              onIndex((index + 1) % images.length)
            }}
            className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronRight className="size-6" />
          </button>
          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-white/80">
            {index + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  )
}

function LinkBlock({ url }: { url: string }) {
  const embed = videoEmbedUrl(url)
  if (embed) {
    return (
      <div className="mt-3 aspect-video overflow-hidden rounded-xl bg-black">
        <iframe
          src={embed}
          title="Видео"
          className="size-full"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        />
      </div>
    )
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener nofollow"
      className="mt-3 flex items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 text-sm transition-colors hover:bg-surface-2"
    >
      <Globe className="size-4 shrink-0 text-muted" />
      <span className="min-w-0 flex-1 truncate">{displayHost(url)}</span>
      <ExternalLink className="size-4 shrink-0 text-subtle" />
    </a>
  )
}

function PollBlock({ post, interactive }: { post: PostCore; interactive: boolean }) {
  const poll = post.poll!
  const toast = useToast()
  const cache = usePostCache()
  const { guard } = useMemberGuard()
  const [busy, setBusy] = useState(false)
  const showResults = poll.my_vote !== null || poll.closed || !interactive

  const vote = async (i: number) => {
    if (!guard() || busy) return
    setBusy(true)
    try {
      cache.update(await communityService.vote(post.id, i))
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {poll.options.map((opt, i) => {
        const count = poll.counts[i] ?? 0
        const pct = poll.total ? Math.round((count / poll.total) * 100) : 0
        return showResults ? (
          <div key={i} className="relative overflow-hidden rounded-lg border border-border px-3 py-2 text-sm">
            <div
              className={cn('absolute inset-y-0 left-0 transition-[width] duration-500', poll.my_vote === i ? 'bg-primary-soft' : 'bg-surface-2')}
              style={{ width: `${pct}%` }}
              aria-hidden
            />
            <div className="relative flex items-center justify-between gap-3">
              <span className={cn('flex items-center gap-1.5', poll.my_vote === i && 'font-semibold')}>
                {poll.my_vote === i && <CheckCircle2 className="size-4 text-primary" />}
                {opt}
              </span>
              <span className="shrink-0 tabular-nums text-muted">{pct}%</span>
            </div>
          </div>
        ) : (
          <button
            key={i}
            type="button"
            disabled={busy}
            onClick={() => void vote(i)}
            className="block w-full rounded-lg border border-border-strong px-3 py-2 text-left text-sm font-medium transition-colors hover:border-primary hover:bg-primary-soft disabled:opacity-60"
          >
            {opt}
          </button>
        )
      })}
      <p className="text-[12.5px] text-subtle">
        {poll.total} {plural(poll.total, 'голос', 'голоса', 'голосов')}
        {poll.closed ? ' · опрос завершён' : poll.ends_at ? ` · до ${formatEventDate(poll.ends_at, null)}` : ''}
      </p>
    </div>
  )
}

function EventBlock({ post, interactive }: { post: PostCore; interactive: boolean }) {
  const ev = post.event!
  const toast = useToast()
  const cache = usePostCache()
  const { guard } = useMemberGuard()
  const [busy, setBusy] = useState(false)
  const { day, month } = eventDayParts(ev.starts_at)

  const toggle = async () => {
    if (!guard() || busy) return
    setBusy(true)
    try {
      cache.update(await communityService.going(post.id))
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2/50 p-4">
      <div className="flex gap-4">
        <div className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-xl border border-border bg-surface text-center">
          <span className="w-full bg-primary py-0.5 text-[11px] font-semibold uppercase text-primary-fg">{month}</span>
          <span className="py-1 text-xl font-extrabold">{day}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <p className="flex items-center gap-1.5 text-muted">
            <CalendarDays className="size-4 shrink-0" /> {formatEventDate(ev.starts_at, ev.ends_at)}
          </p>
          <p className="flex items-center gap-1.5 text-muted">
            {ev.online ? <Globe className="size-4 shrink-0" /> : <MapPin className="size-4 shrink-0" />}
            <span className="truncate">{ev.online ? `Онлайн${ev.location ? ` · ${ev.location}` : ''}` : ev.location}</span>
          </p>
          <p className="text-muted">
            {ev.going_count > 0 ? `${ev.going_count} ${plural(ev.going_count, 'человек пойдёт', 'человека пойдут', 'человек пойдут')}` : 'Пока никто не отметился'}
          </p>
        </div>
      </div>
      {interactive && (
        <div className="mt-3 flex flex-wrap gap-2">
          {ev.finished ? (
            <Badge>Событие прошло</Badge>
          ) : (
            <Button size="sm" variant={ev.i_going ? 'secondary' : 'primary'} loading={busy} onClick={() => void toggle()}>
              <UserCheck className="size-4" /> {ev.i_going ? 'Вы идёте' : 'Пойду'}
            </Button>
          )}
          {ev.url && (
            <ButtonAnchor href={ev.url} target="_blank" rel="noreferrer noopener nofollow" size="sm" variant="outline">
              Регистрация <ExternalLink className="size-3.5" />
            </ButtonAnchor>
          )}
        </div>
      )}
    </div>
  )
}

function KindBadge({ post }: { post: PostCore }) {
  if (post.kind === 'post') return null
  if (post.kind === 'question')
    return post.accepted_comment_id ? (
      <Badge tone="success">
        <CheckCircle2 className="size-3.5" /> Решён
      </Badge>
    ) : (
      <Badge tone="warning">Вопрос</Badge>
    )
  if (post.kind === 'event') return <Badge tone="primary">{post.event ? EVENT_TYPE_LABELS[post.event.type] : 'Событие'}</Badge>
  return <Badge tone="primary">{POST_KIND_LABELS[post.kind]}</Badge>
}

/** Содержимое публикации: заголовок, текст, фото, ссылки, опрос, событие, теги */
function PostContent({ post, detailed, compact }: { post: PostCore; detailed?: boolean; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const long = !detailed && post.body.length > LONG_TEXT
  return (
    <>
      {post.title && (
        <h3 className={cn('mt-3 font-bold leading-snug', detailed ? 'text-xl' : 'text-[17px]')}>
          {detailed ? post.title : <Link to={ROUTES.communityPost(post.id)} className="hover:text-primary">{post.title}</Link>}
        </h3>
      )}
      {post.body && (
        <div className="mt-2 text-[15px] leading-relaxed">
          <RichText text={long && !expanded ? `${post.body.slice(0, LONG_TEXT).trimEnd()}…` : post.body} className={cn(compact && 'line-clamp-4')} />
          {long && !compact && (
            <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-sm font-medium text-primary hover:underline">
              {expanded ? 'Свернуть' : 'Показать полностью'}
            </button>
          )}
        </div>
      )}
      {post.kind === 'event' && post.event && <EventBlock post={post} interactive={!compact} />}
      {post.kind === 'showcase' && (post.link_url || post.repo_url) && !compact && (
        <div className="mt-3 flex flex-wrap gap-2">
          {post.link_url && (
            <ButtonAnchor href={post.link_url} target="_blank" rel="noreferrer noopener nofollow" size="sm" variant="outline">
              <FolderGit2 className="size-4" /> Демо
            </ButtonAnchor>
          )}
          {post.repo_url && (
            <ButtonAnchor href={post.repo_url} target="_blank" rel="noreferrer noopener nofollow" size="sm" variant="outline">
              <GitBranch className="size-4" /> Репозиторий
            </ButtonAnchor>
          )}
        </div>
      )}
      <ImageGrid images={post.images} compact={compact} />
      {post.link_url && post.kind !== 'showcase' && !compact && <LinkBlock url={post.link_url} />}
      {post.poll && <PollBlock post={post} interactive={!compact} />}
      {post.tags.length > 0 && !compact && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.tags.map((t) => (
            <Link key={t} to={ROUTES.communityTag(t)} className="rounded-md bg-surface-2 px-2 py-0.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-primary-soft hover:text-primary">
              #{t}
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

/** Оригинал внутри репоста (и в окне «Поделиться») */
export function RepostPreview({ post }: { post: PostCore }) {
  return (
    <div className="rounded-xl border border-border p-3.5">
      <AuthorLine author={post.author} createdAt={post.created_at} postId={post.id} extra={<KindBadge post={post} />} />
      <PostContent post={post} compact />
      <Link to={ROUTES.communityPost(post.id)} className="mt-2 inline-block text-[13px] font-medium text-primary hover:underline">
        Открыть публикацию
      </Link>
    </div>
  )
}

function ReactionButton({ post }: { post: Post }) {
  const toast = useToast()
  const cache = usePostCache()
  const { guard } = useMemberGuard()
  const [busy, setBusy] = useState(false)
  const top = (Object.entries(post.reactions) as Array<[ReactionKey, number]>)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  const react = async (key: ReactionKey) => {
    if (!guard() || busy) return
    setBusy(true)
    try {
      cache.update(await communityService.react(post.id, key))
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => void react(post.my_reaction ?? 'like')}
        aria-pressed={!!post.my_reaction}
        aria-label={post.my_reaction ? 'Убрать реакцию' : 'Нравится'}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-l-lg pl-2.5 pr-2 text-[13.5px] font-medium transition-colors active:scale-95',
          post.my_reaction ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
        )}
      >
        {top.length > 0 ? (
          <span className="flex -space-x-1 text-[15px]">
            {top.map(([k]) => (
              <span key={k}>{REACTION_EMOJI[k]}</span>
            ))}
          </span>
        ) : (
          <span className="text-[15px] grayscale">👍</span>
        )}
        {post.reactions_count > 0 && <span className="tabular-nums">{formatCount(post.reactions_count)}</span>}
      </button>
      <Popover
        align="start"
        side="auto"
        label="Реакции"
        className="min-w-0"
        trigger={(p) => (
          <button
            {...p}
            type="button"
            aria-label="Выбрать реакцию"
            className={cn(
              'grid h-9 w-7 place-items-center rounded-r-lg transition-colors',
              post.my_reaction ? 'bg-primary-soft text-primary' : 'text-subtle hover:bg-surface-2 hover:text-fg',
            )}
          >
            <SmilePlus className="size-4" />
          </button>
        )}
      >
        {(close) => (
          <div className="flex gap-0.5 p-1.5">
            {REACTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                title={r.label}
                aria-label={r.label}
                onClick={() => {
                  close()
                  void react(r.key)
                }}
                className={cn(
                  'grid size-10 place-items-center rounded-lg text-xl transition-transform hover:scale-125 hover:bg-surface-2',
                  post.my_reaction === r.key && 'bg-primary-soft',
                )}
              >
                {r.emoji}
              </button>
            ))}
          </div>
        )}
      </Popover>
    </div>
  )
}

function PostCardImpl({ post, detailed, hideGroup, onDeleted }: { post: Post; detailed?: boolean; hideGroup?: boolean; onDeleted?: () => void }) {
  const toast = useToast()
  const cache = usePostCache()
  const actions = useCommunityActions()
  const { guard, isGuest } = useMemberGuard()
  const { user } = useAuth()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const original = post.repost_of && 'kind' in post.repost_of ? post.repost_of : null
  const shareTarget = original ?? post
  const closedGroup = shareTarget.group?.visibility === 'closed'
  const canRepost = !shareTarget.is_mine && !closedGroup
  const repostTitle = canRepost || isGuest ? 'Поделиться в ленте' : closedGroup ? 'Публикацию закрытой группы нельзя репостить' : 'Это ваша публикация'

  const bookmark = async () => {
    if (isGuest) return guard()
    if (busy) return
    setBusy(true)
    try {
      const next = await communityService.bookmark(post.id)
      cache.update(next)
      toast.success(next.bookmarked ? 'Добавлено в закладки' : 'Убрано из закладок')
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const copyLink = () => {
    const url = `${window.location.origin}${ROUTES.communityPost(post.id)}`
    navigator.clipboard.writeText(url).then(
      () => toast.success('Ссылка скопирована'),
      () => toast.error('Не удалось скопировать ссылку'),
    )
  }

  const menu: MenuItem[] = [
    { label: 'Скопировать ссылку', icon: <Link2 />, onSelect: copyLink },
    ...(post.is_mine ? [{ label: 'Изменить', icon: <Pencil />, onSelect: () => actions.compose({ mode: 'edit', post }) }] : []),
    ...(post.is_mine || post.can_moderate
      ? [{ type: 'separator' as const }, { label: post.is_mine ? 'Удалить' : 'Удалить как модератор', icon: <Trash2 />, danger: true, onSelect: () => setConfirmDelete(true) }]
      : []),
    ...(!post.is_mine && !isGuest
      ? [
          { type: 'separator' as const },
          {
            label: 'Пожаловаться',
            icon: <Flag />,
            danger: true,
            onSelect: () => actions.report({ type: 'post', id: post.id, label: postPreview(post) }),
          },
        ]
      : []),
  ]

  return (
    <Card className="p-4 sm:p-5">
      {original || post.repost_of ? (
        <p className="mb-3 flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
          <Repeat2 className="size-4" /> Репост
        </p>
      ) : null}
      {post.group && !hideGroup && <GroupLine group={post.group} />}

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <AuthorLine author={post.author} createdAt={post.created_at} edited={!!post.edited_at} postId={post.id} extra={<KindBadge post={post} />} />
        </div>
        <DropdownMenu
          label="Действия с публикацией"
          items={menu}
          trigger={(p) => (
            <button {...p} type="button" aria-label="Действия" className="grid size-9 shrink-0 place-items-center rounded-lg text-subtle hover:bg-surface-2 hover:text-fg">
              <MoreHorizontal className="size-[18px]" />
            </button>
          )}
        />
      </div>

      <PostContent post={post} detailed={detailed} />

      {post.repost_of && (
        <div className="mt-3">
          {original ? (
            <RepostPreview post={original} />
          ) : (
            <div className="rounded-xl border border-dashed border-border-strong px-4 py-3 text-sm text-muted">Публикация удалена или недоступна</div>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center gap-1 border-t border-border pt-3">
        <ReactionButton post={post} />
        <Link
          to={`${ROUTES.communityPost(post.id)}#comments`}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label={`Комментарии: ${post.comments_count}`}
        >
          <MessageCircle className="size-[18px]" />
          {post.comments_count > 0 && <span className="tabular-nums">{formatCount(post.comments_count)}</span>}
        </Link>
        <button
          type="button"
          disabled={!canRepost && !isGuest}
          title={repostTitle}
          onClick={() => guard() && actions.compose({ mode: 'repost', post: shareTarget })}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-40"
          aria-label="Поделиться"
        >
          <Repeat2 className="size-[18px]" />
          {shareTarget.reposts_count > 0 && <span className="tabular-nums">{formatCount(shareTarget.reposts_count)}</span>}
        </button>
        <button
          type="button"
          onClick={() => void bookmark()}
          aria-pressed={post.bookmarked}
          aria-label={post.bookmarked ? 'Убрать из закладок' : 'В закладки'}
          className={cn(
            'ml-auto grid size-9 place-items-center rounded-lg transition-colors hover:bg-surface-2',
            post.bookmarked ? 'text-primary' : 'text-muted hover:text-fg',
          )}
        >
          <Bookmark className={cn('size-[18px]', post.bookmarked && 'fill-current')} />
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Удалить публикацию?"
        description="Публикация исчезнет из ленты вместе с фото. Отменить это нельзя."
        confirmLabel="Удалить"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          try {
            await communityService.remove(post.id, user!.id)
            cache.remove(post.id)
            void cache.invalidate()
            toast.success('Публикация удалена')
            onDeleted?.()
          } catch (e) {
            toast.error(getErrorMessage(e))
          }
        }}
      />
    </Card>
  )
}

/** «в группе …» над публикацией */
function GroupLine({ group }: { group: GroupBrief }) {
  return (
    <Link
      to={ROUTES.communityGroup(group.slug)}
      className="mb-3 inline-flex max-w-full items-center gap-2 rounded-lg text-[12.5px] font-medium text-muted hover:text-primary"
    >
      <GroupAvatar group={group} size={20} />
      <span className="truncate">{group.name}</span>
      {group.visibility === 'closed' && <Lock className="size-3.5 shrink-0" aria-label="Закрытая группа" />}
    </Link>
  )
}

export const PostCard = memo(PostCardImpl)
