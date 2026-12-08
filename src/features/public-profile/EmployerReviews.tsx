import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { Flag, MessageSquareReply, Pencil, Star, ThumbsDown, ThumbsUp, Trash2, UserRound } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAgo } from '@/features/community/format'
import { ReportDialog, type ReportTargetState } from '@/features/messenger/dialogs'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { socialProofService } from '@/services/socialProof.service'
import type { CompanyReview, CompanyReviewInput, CompanyReviewRelation } from '@/types/social-proof'
import { UserLine } from './SocialProof'

const PAGE = 20

const REVIEW_RELATION_LABEL: Record<CompanyReviewRelation, string> = {
  employee: 'Сотрудник',
  former_employee: 'Бывший сотрудник',
  intern: 'Стажёр',
  contractor: 'Подрядчик',
  candidate: 'Кандидат на собеседовании',
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex text-warning', className)} aria-label={`Оценка ${value} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('size-4', i <= Math.round(value) ? 'fill-current' : 'opacity-30')} />
      ))}
    </span>
  )
}

/**
 * Вкладка «Отзывы сотрудников» в профиле компании.
 * Пишут только разработчики, по одному отзыву на компанию; по умолчанию анонимно.
 * Отзывы публикуются сразу, нарушения скрывает модератор по жалобе.
 */
export function EmployerReviews({ username, name, isOwner }: { username: string; name: string; isOwner: boolean }) {
  const { user, profile } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const key = queryKeys.companyReviews(username, user?.id ?? null)
  const q = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => socialProofService.companyReviews(username, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + (p?.items.length ?? 0), 0)
      return last && last.items.length === PAGE && loaded < last.count ? loaded : undefined
    },
  })
  const [editing, setEditing] = useState<CompanyReview | 'new' | null>(null)
  const [replying, setReplying] = useState<CompanyReview | null>(null)
  const [report, setReport] = useState<ReportTargetState>(null)

  const refresh = () => qc.invalidateQueries({ queryKey: ['public-profile'] })

  if (q.isPending) return <SkeletonCard />
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  const first = q.data.pages[0]
  if (!first) return <p className="text-sm text-muted">Отзывы скрыты настройками приватности.</p>

  const items = q.data.pages.flatMap((p) => p?.items ?? [])
  const mine = items.find((r) => r.is_mine) ?? null
  const isDeveloper = profile?.account_type === 'developer' && !!profile.onboarding_completed
  const canWrite = !!user && isDeveloper && !isOwner

  const remove = async (r: CompanyReview) => {
    const ok = await confirm({ title: 'Удалить ваш отзыв?', description: 'Его можно будет написать заново.', confirmLabel: 'Удалить', tone: 'danger' })
    if (!ok) return
    try {
      await socialProofService.deleteCompanyReview(r.id)
      await refresh()
      toast.success('Отзыв удалён')
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  return (
    <div className="space-y-4">
      <Card className="grid gap-5 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-6">
        <div className="text-center sm:min-w-32">
          <p className="text-4xl font-extrabold">{first.rating != null ? first.rating.toFixed(1) : '—'}</p>
          <Stars value={first.rating ?? 0} className="mt-1" />
          <p className="mt-1 text-[12.5px] text-muted">{first.count > 0 ? `${first.count} отз.` : 'Отзывов пока нет'}</p>
        </div>
        <div className="min-w-0 space-y-1.5">
          {(['5', '4', '3', '2', '1'] as const).map((k) => {
            const n = first.distribution[k] ?? 0
            const pct = first.count ? Math.round((n / first.count) * 100) : 0
            return (
              <div key={k} className="flex items-center gap-2 text-[12.5px]">
                <span className="w-3 text-muted">{k}</span>
                <Star className="size-3 text-warning" />
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-warning" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-6 text-right text-muted">{n}</span>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 sm:col-span-2">
          <p className="max-w-xl text-[13px] text-muted">
            {isOwner
              ? 'Отзывы пишут сотрудники, стажёры и кандидаты. Вы можете ответить на каждый. Если отзыв нарушает правила — пожалуйтесь, его проверит модератор.'
              : 'Отзывы пишут разработчики, которые работали в компании или проходили собеседование. По умолчанию — анонимно.'}
          </p>
          {canWrite && (
            <Button size="sm" onClick={() => setEditing(mine ?? 'new')}>
              {mine ? <Pencil className="size-4" /> : <Star className="size-4" />}
              {mine ? 'Изменить мой отзыв' : 'Оставить отзыв'}
            </Button>
          )}
          {!user && (
            <Link to={`${ROUTES.login}?next=${encodeURIComponent(`${ROUTES.publicProfile(username)}?tab=employer-reviews`)}`}>
              <Button size="sm" variant="outline">
                Войти, чтобы оставить отзыв
              </Button>
            </Link>
          )}
        </div>
      </Card>

      {items.map((r) => (
        <Card key={r.id} className={cn('p-5 sm:p-6', r.status === 'hidden' && 'opacity-70')}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            {r.author ? (
              <UserLine user={r.author} meta={[REVIEW_RELATION_LABEL[r.relation], r.position].filter(Boolean).join(' · ')} />
            ) : (
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-subtle">
                  <UserRound className="size-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">Анонимно{r.is_mine && ' (это вы)'}</span>
                  <span className="block text-[12.5px] text-muted">{[REVIEW_RELATION_LABEL[r.relation], r.position].filter(Boolean).join(' · ')}</span>
                </span>
              </div>
            )}
            <div className="flex flex-col items-end gap-1">
              <Stars value={r.rating} />
              {r.status === 'hidden' && <Badge tone="warning">Скрыт модератором</Badge>}
            </div>
          </div>

          <h3 className="mt-3 font-semibold">{r.title}</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
                <ThumbsUp className="size-3.5" /> Плюсы
              </p>
              <p className="mt-1 whitespace-pre-line text-[13.5px] text-muted">{r.pros}</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
                <ThumbsDown className="size-3.5" /> Минусы
              </p>
              <p className="mt-1 whitespace-pre-line text-[13.5px] text-muted">{r.cons}</p>
            </div>
          </div>

          {r.company_reply && (
            <div className="mt-4 rounded-xl bg-surface-2 p-4">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold">
                <Avatar name={name} size={20} square /> Ответ компании
                {r.replied_at && <span className="font-normal text-subtle">· {formatAgo(r.replied_at)}</span>}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-[13.5px] text-muted">{r.company_reply}</p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-subtle">
              {formatAgo(r.created_at)}
              {r.updated_at !== r.created_at && ' · изменён'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {first.is_company && (
                <Button size="sm" variant="outline" onClick={() => setReplying(r)}>
                  <MessageSquareReply className="size-4" /> {r.company_reply ? 'Изменить ответ' : 'Ответить'}
                </Button>
              )}
              {r.is_mine && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(r)} title="Изменить">
                    <Pencil className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(r)} title="Удалить">
                    <Trash2 className="size-4" />
                  </Button>
                </>
              )}
              {user && !r.is_mine && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setReport({ type: 'company_review', id: r.id, label: `Отзыв «${r.title}»` })}
                  title="Пожаловаться"
                >
                  <Flag className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      ))}

      {q.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Показать ещё
          </Button>
        </div>
      )}

      <ReviewForm
        open={editing !== null}
        username={username}
        name={name}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <ReplyForm review={replying} onClose={() => setReplying(null)} onSaved={refresh} />
      <ReportDialog target={report} onClose={() => setReport(null)} />
    </div>
  )
}

const EMPTY: CompanyReviewInput = { relation: 'employee', position: '', rating: 0, title: '', pros: '', cons: '', anonymous: true }

function ReviewForm({
  open,
  username,
  name,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean
  username: string
  name: string
  initial: CompanyReview | null
  onClose: () => void
  onSaved: () => Promise<unknown>
}) {
  const toast = useToast()
  const [v, setV] = useState<CompanyReviewInput>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  // Заполняем форму при каждом открытии
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  const openKey = open ? (initial?.id ?? 'new') : null
  if (openKey !== openedFor) {
    setOpenedFor(openKey)
    if (openKey) {
      setV(
        initial
          ? {
              relation: initial.relation,
              position: initial.position ?? '',
              rating: initial.rating,
              title: initial.title,
              pros: initial.pros,
              cons: initial.cons,
              anonymous: initial.is_anonymous,
            }
          : EMPTY,
      )
      setError(null)
    }
  }
  const set = <K extends keyof CompanyReviewInput>(k: K, val: CompanyReviewInput[K]) => setV((s) => ({ ...s, [k]: val }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problem =
      v.rating < 1
        ? 'Поставьте оценку от 1 до 5.'
        : v.title.trim().length < 5
          ? 'Заголовок — хотя бы 5 символов.'
          : v.pros.trim().length < 20 || v.cons.trim().length < 20
            ? 'Опишите плюсы и минусы — хотя бы по 20 символов.'
            : null
    if (problem) return setError(problem)
    setError(null)
    void run(async () => {
      try {
        await socialProofService.writeCompanyReview(username, v)
        await onSaved()
        toast.success(initial ? 'Отзыв обновлён' : 'Спасибо! Отзыв опубликован')
        onClose()
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={initial ? 'Изменить отзыв' : `Отзыв о компании ${name}`}
      description="Пишите о своём опыте: условия, задачи, команда, процесс найма. Без оскорблений и личных данных."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="company-review-form" loading={pending}>
            Опубликовать
          </Button>
        </>
      }
    >
      <form id="company-review-form" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ваша связь с компанией" htmlFor="cr-relation">
            <Select id="cr-relation" value={v.relation} onChange={(e) => set('relation', e.target.value as CompanyReviewRelation)}>
              {(Object.keys(REVIEW_RELATION_LABEL) as CompanyReviewRelation[]).map((k) => (
                <option key={k} value={k}>
                  {REVIEW_RELATION_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Должность" htmlFor="cr-position" optional>
            <Input id="cr-position" maxLength={100} value={v.position} onChange={(e) => set('position', e.target.value)} />
          </Field>
        </div>
        <Field label="Общая оценка" required>
          <div className="flex gap-1" role="radiogroup" aria-label="Оценка">
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={v.rating === i}
                aria-label={`${i} из 5`}
                onClick={() => set('rating', i)}
                className="rounded-md p-0.5 text-warning transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Star className={cn('size-7', i <= v.rating ? 'fill-current' : 'opacity-30')} />
              </button>
            ))}
          </div>
        </Field>
        <Field label="Заголовок" htmlFor="cr-title" required hint="Одной фразой: главное впечатление">
          <Input id="cr-title" maxLength={120} value={v.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="Плюсы" htmlFor="cr-pros" required hint={`${v.pros.trim().length} / 3000, минимум 20`}>
          <Textarea id="cr-pros" rows={4} maxLength={3000} value={v.pros} onChange={(e) => set('pros', e.target.value)} />
        </Field>
        <Field label="Минусы" htmlFor="cr-cons" required hint={`${v.cons.trim().length} / 3000, минимум 20`}>
          <Textarea id="cr-cons" rows={4} maxLength={3000} value={v.cons} onChange={(e) => set('cons', e.target.value)} />
        </Field>
        <Checkbox
          checked={v.anonymous}
          onChange={(e) => set('anonymous', e.target.checked)}
          label="Опубликовать анонимно"
          description="Компания и другие пользователи не увидят ваше имя. Модератор видит автора, чтобы разбирать жалобы."
        />
      </form>
    </Modal>
  )
}

function ReplyForm({ review, onClose, onSaved }: { review: CompanyReview | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if ((review?.id ?? null) !== openedFor) {
    setOpenedFor(review?.id ?? null)
    if (review) {
      setText(review.company_reply ?? '')
      setError(null)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!review) return
    void run(async () => {
      try {
        await socialProofService.replyCompanyReview(review.id, text)
        await onSaved()
        toast.success(text.trim() ? 'Ответ опубликован' : 'Ответ удалён')
        onClose()
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <Modal
      open={!!review}
      onClose={onClose}
      title="Ответ компании"
      description={review ? `На отзыв «${review.title}». Ответ виден всем под отзывом. Оставьте поле пустым, чтобы убрать ответ.` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="company-reply-form" loading={pending}>
            Сохранить
          </Button>
        </>
      }
    >
      <form id="company-reply-form" onSubmit={submit} className="space-y-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Текст ответа" htmlFor="cr-reply" hint={`${text.trim().length} / 2000`}>
          <Textarea id="cr-reply" rows={5} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
