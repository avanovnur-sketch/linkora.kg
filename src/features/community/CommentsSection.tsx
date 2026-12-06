import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Flag, Heart, MessageCircle, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { COMMENT_MAX } from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { ConfirmDialog } from '@/features/messenger/dialogs'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import type { Post, PostComment } from '@/types/community'
import { usePostCache } from './cache'
import { useCommunityActions, useMemberGuard } from './context'
import { formatAgo } from './format'
import { RichText } from './PostCard'

type Reply = { parentId: string; mention?: string } | null

export function CommentsSection({ post }: { post: Post }) {
  const { user, roles } = useAuth()
  const viewerId = user?.id ?? null
  const queryClient = useQueryClient()
  const cache = usePostCache()
  const toast = useToast()
  const { isMember, isGuest, guard } = useMemberGuard()
  const [reply, setReply] = useState<Reply>(null)
  const [deleting, setDeleting] = useState<PostComment | null>(null)
  const isMod = roles.includes('moderator') || roles.includes('admin')

  const query = useQuery({
    queryKey: queryKeys.comments(post.id, viewerId),
    queryFn: () => communityService.comments(post.id),
  })

  // Верхний уровень + ответы. Ответы на скрытые комментарии не показываем.
  const { top, replies } = useMemo(() => {
    const all = query.data ?? []
    const ids = new Set(all.map((c) => c.id))
    const map = new Map<string, PostComment[]>()
    for (const c of all) {
      if (c.parent_id && ids.has(c.parent_id)) map.set(c.parent_id, [...(map.get(c.parent_id) ?? []), c])
    }
    let list = all.filter((c) => !c.parent_id)
    if (post.accepted_comment_id) {
      const acc = list.find((c) => c.id === post.accepted_comment_id)
      if (acc) list = [acc, ...list.filter((c) => c !== acc)]
    }
    return { top: list, replies: map }
  }, [query.data, post.accepted_comment_id])

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['community', 'comments', post.id] })
    try {
      cache.update(await communityService.post(post.id))
    } catch {
      /* публикация могла быть удалена — лента обновится сама */
    }
  }

  const accept = async (c: PostComment | null) => {
    try {
      cache.update(await communityService.acceptAnswer(post.id, c?.id ?? null))
      toast.success(c ? 'Ответ отмечен как лучший' : 'Отметка снята')
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const canDelete = (c: PostComment) => c.is_mine || post.is_mine || isMod || post.can_moderate
  const isQuestion = post.kind === 'question'

  const renderComment = (c: PostComment, isReply: boolean) => (
    <CommentItem
      key={c.id}
      c={c}
      isReply={isReply}
      accepted={c.id === post.accepted_comment_id}
      canAccept={isQuestion && post.is_mine && !isReply && !c.is_mine && !c.deleted}
      canDelete={canDelete(c)}
      canReport={!isGuest && !c.is_mine}
      onReply={() => {
        if (!guard()) return
        setReply({ parentId: c.parent_id ?? c.id, mention: isReply ? c.author?.name : undefined })
      }}
      onAccept={() => void accept(c.id === post.accepted_comment_id ? null : c)}
      onDelete={() => setDeleting(c)}
      onChanged={refresh}
    />
  )

  const count = post.comments_count

  return (
    <section id="comments" className="scroll-mt-24">
      <h2 className="mb-3 text-lg font-bold">
        {isQuestion ? 'Ответы' : 'Комментарии'}
        {count > 0 && <span className="ml-2 text-base font-medium text-muted">{count}</span>}
      </h2>

      <Card className="p-4 sm:p-5">
        {isMember ? (
          <CommentForm postId={post.id} placeholder={isQuestion ? 'Ваш ответ…' : 'Написать комментарий…'} onDone={refresh} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <span>{isGuest ? 'Войдите, чтобы участвовать в обсуждении.' : 'Заполните профиль, чтобы комментировать.'}</span>
            <Button size="sm" onClick={() => guard()}>
              {isGuest ? 'Войти' : 'Заполнить профиль'}
            </Button>
          </div>
        )}

        <div className="mt-4">
          {query.isPending ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : query.isError ? (
            <ErrorState title="Не удалось загрузить комментарии" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
          ) : top.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">{isQuestion ? 'Ответов пока нет — помогите первым.' : 'Комментариев пока нет.'}</p>
          ) : (
            <ul className="divide-y divide-border">
              {top.map((c) => (
                <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                  {renderComment(c, false)}
                  {(replies.get(c.id)?.length || reply?.parentId === c.id) && (
                    <div className="ml-11 mt-2 space-y-3 border-l-2 border-border pl-3 sm:ml-12">
                      {replies.get(c.id)?.map((r) => renderComment(r, true))}
                      {reply?.parentId === c.id && (
                        <CommentForm
                          key={`${c.id}-${reply.mention ?? ''}`}
                          postId={post.id}
                          parentId={c.id}
                          initial={reply.mention ? `${reply.mention}, ` : ''}
                          placeholder="Ваш ответ…"
                          autoFocus
                          onCancel={() => setReply(null)}
                          onDone={async () => {
                            setReply(null)
                            await refresh()
                          }}
                        />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={!!deleting}
        title="Удалить комментарий?"
        description={deleting?.is_mine ? 'Отменить это нельзя.' : 'Комментарий будет удалён для всех. Отменить это нельзя.'}
        confirmLabel="Удалить"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          try {
            await communityService.deleteComment(deleting.id)
            await refresh()
          } catch (e) {
            toast.error(getErrorMessage(e))
          }
        }}
      />
    </section>
  )
}

function CommentItem({
  c,
  isReply,
  accepted,
  canAccept,
  canDelete,
  canReport,
  onReply,
  onAccept,
  onDelete,
  onChanged,
}: {
  c: PostComment
  isReply: boolean
  accepted: boolean
  canAccept: boolean
  canDelete: boolean
  canReport: boolean
  onReply: () => void
  onAccept: () => void
  onDelete: () => void
  onChanged: () => Promise<void>
}) {
  const toast = useToast()
  const actions = useCommunityActions()
  const { guard } = useMemberGuard()
  const [editing, setEditing] = useState(false)
  const [like, setLike] = useState({ liked: c.liked, count: c.likes_count, for: c })
  const [now] = useState(() => Date.now())
  // Новые данные с сервера — сбрасываем локальный счётчик
  if (like.for !== c) setLike({ liked: c.liked, count: c.likes_count, for: c })

  if (c.deleted) {
    return <p className="py-1 text-sm italic text-subtle">Комментарий удалён</p>
  }

  const toggleLike = async () => {
    if (!guard()) return
    try {
      const r = await communityService.likeComment(c.id)
      setLike({ liked: r.liked, count: r.likes_count, for: c })
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const menu: MenuItem[] = [
    ...(canAccept
      ? [{ label: accepted ? 'Снять отметку «лучший»' : 'Отметить как лучший ответ', icon: <CheckCircle2 />, onSelect: onAccept }]
      : []),
    ...(c.is_mine ? [{ label: 'Изменить', icon: <Pencil />, onSelect: () => setEditing(true) }] : []),
    ...(canDelete ? [{ label: 'Удалить', icon: <Trash2 />, danger: true, onSelect: onDelete }] : []),
    ...(canReport
      ? [
          {
            label: 'Пожаловаться',
            icon: <Flag />,
            danger: true,
            onSelect: () => actions.report({ type: 'comment', id: c.id, label: (c.body ?? '').slice(0, 120) }),
          },
        ]
      : []),
  ]
  const author = c.author!

  return (
    <div className={cn('flex gap-3', accepted && 'rounded-xl border border-success/40 bg-success-soft/40 p-3')}>
      {author.username ? (
        <Link to={ROUTES.publicProfile(author.username)} tabIndex={-1} aria-hidden>
          <Avatar src={author.avatar_url} name={author.name} size={isReply ? 30 : 36} square={author.account_type === 'company'} />
        </Link>
      ) : (
        <Avatar src={author.avatar_url} name={author.name} size={isReply ? 30 : 36} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 text-[13.5px]">
              {author.username ? (
                <Link to={ROUTES.publicProfile(author.username)} className="font-semibold hover:text-primary">
                  {author.name}
                </Link>
              ) : (
                <span className="font-semibold">{author.name}</span>
              )}
              <span className="text-[12px] text-subtle">
                {formatAgo(c.created_at, now)}
                {c.edited_at && ' · изм.'}
              </span>
              {accepted && (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success">
                  <CheckCircle2 className="size-3.5" /> Лучший ответ
                </span>
              )}
            </p>
          </div>
          {menu.length > 0 && !editing && (
            <DropdownMenu
              label="Действия с комментарием"
              items={menu}
              side="auto"
              trigger={(p) => (
                <button {...p} type="button" aria-label="Действия" className="grid size-7 shrink-0 place-items-center rounded-lg text-subtle hover:bg-surface-2 hover:text-fg">
                  <MoreHorizontal className="size-4" />
                </button>
              )}
            />
          )}
        </div>

        {editing ? (
          <div className="mt-2">
            <CommentForm
              commentId={c.id}
              initial={c.body ?? ''}
              autoFocus
              onCancel={() => setEditing(false)}
              onDone={async () => {
                setEditing(false)
                await onChanged()
              }}
            />
          </div>
        ) : (
          <>
            <RichText text={c.body ?? ''} className="mt-0.5 text-[14.5px] leading-relaxed" />
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => void toggleLike()}
                aria-pressed={like.liked}
                className={cn(
                  'flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] font-medium transition-colors',
                  like.liked ? 'text-danger' : 'text-subtle hover:bg-surface-2 hover:text-fg',
                )}
                aria-label={like.liked ? 'Убрать лайк' : 'Нравится'}
              >
                <Heart className={cn('size-3.5', like.liked && 'fill-current')} />
                {like.count > 0 && like.count}
              </button>
              <button
                type="button"
                onClick={onReply}
                className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] font-medium text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
              >
                <MessageCircle className="size-3.5" /> Ответить
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Новый комментарий, ответ или правка (commentId) */
function CommentForm({
  postId,
  parentId,
  commentId,
  initial = '',
  placeholder,
  autoFocus,
  onCancel,
  onDone,
}: {
  postId?: string
  parentId?: string
  commentId?: string
  initial?: string
  placeholder?: string
  autoFocus?: boolean
  onCancel?: () => void
  onDone: () => Promise<void> | void
}) {
  const toast = useToast()
  const [text, setText] = useState(initial)
  const { run, pending } = useSubmitLock()
  const ref = useRef<HTMLTextAreaElement>(null)
  const tooLong = text.length > COMMENT_MAX

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || tooLong) return
    void run(async () => {
      try {
        if (commentId) await communityService.editComment(commentId, body)
        else await communityService.addComment(postId!, body, parentId)
        setText('')
        await onDone()
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      submit()
    }
    if (e.key === 'Escape' && onCancel) onCancel()
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        ref={ref}
        rows={2}
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => {
          setText(e.target.value)
          e.target.style.height = 'auto'
          e.target.style.height = `${Math.min(e.target.scrollHeight, 240)}px`
        }}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={placeholder ?? 'Комментарий'}
        className={cn(
          'scrollbar-thin block w-full resize-none rounded-xl border border-border-strong bg-bg px-3.5 py-2.5 text-[14.5px] leading-snug outline-none transition-colors focus:border-primary',
          tooLong && 'border-danger focus:border-danger',
        )}
      />
      <div className="flex items-center justify-end gap-2">
        <span className={cn('mr-auto text-[12px]', tooLong ? 'text-danger' : 'text-subtle')}>
          {text.length > COMMENT_MAX - 200 ? `${text.length}/${COMMENT_MAX}` : 'Ctrl + Enter — отправить'}
        </span>
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Отмена
          </Button>
        )}
        <Button type="submit" size="sm" loading={pending} disabled={!text.trim() || tooLong}>
          {commentId ? 'Сохранить' : 'Отправить'}
        </Button>
      </div>
    </form>
  )
}
