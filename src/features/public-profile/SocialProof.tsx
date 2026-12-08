import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, Check, EyeOff, Flag, Pencil, Quote, ThumbsUp, Trash2 } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Badge, Card } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Select, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAgo } from '@/features/community/format'
import { ReportDialog, type ReportTargetState } from '@/features/messenger/dialogs'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { socialProofService } from '@/services/socialProof.service'
import type { Enums } from '@/types/database'
import type { UserCard } from '@/types/projects'
import type { Recommendation, RecommendationRelationship } from '@/types/social-proof'

const loginHref = (username: string, tab?: string) =>
  `${ROUTES.login}?next=${encodeURIComponent(`${ROUTES.publicProfile(username)}${tab ? `?tab=${tab}` : ''}`)}`

const userName = (u: UserCard) => u.name || `@${u.username}`

/** Ссылка на профиль с аватаром и подписью — для авторов рекомендаций и отзывов */
export function UserLine({ user, meta, size = 40 }: { user: UserCard; meta?: string; size?: number }) {
  const body = (
    <>
      <Avatar src={user.avatar_url} name={userName(user)} size={size} square={user.account_type === 'company'} />
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-sm font-semibold group-hover:text-primary">
          <span className="truncate">{userName(user)}</span>
          {user.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Подтверждённая компания" />}
        </span>
        {(meta || user.headline) && <span className="block truncate text-[12.5px] text-muted">{meta || user.headline}</span>}
      </span>
    </>
  )
  const cls = 'group flex min-w-0 items-center gap-3'
  return user.username ? (
    <Link to={ROUTES.publicProfile(user.username)} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

// --- Навыки с подтверждениями ------------------------------------------------

type Skill = { name: string; level: Enums<'skill_level'> }

/** Навыки в боковой колонке: уровень, число подтверждений, кнопка «Подтвердить» */
export function ProfileSkills({ username, skills, isOwner }: { username: string; skills: Skill[]; isOwner: boolean }) {
  const { t } = useI18n()
  const { user, profile } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const key = queryKeys.endorsements(username, user?.id ?? null)
  const q = useQuery({ queryKey: key, queryFn: () => socialProofService.endorsements(username) })
  const [busy, setBusy] = useState<string | null>(null)

  const byName = new Map((q.data ?? []).map((e) => [e.skill.toLowerCase(), e]))
  // Подтверждать могут вошедшие пользователи с заполненным профилем, кроме владельца
  const canEndorse = !!user && !isOwner && !!profile?.onboarding_completed
  // Сначала навыки с большим числом подтверждений
  const sorted = [...skills].sort((a, b) => (byName.get(b.name.toLowerCase())?.count ?? 0) - (byName.get(a.name.toLowerCase())?.count ?? 0))

  const toggle = async (skill: string, on: boolean) => {
    setBusy(skill)
    try {
      await socialProofService.endorse(username, skill, on)
      await qc.invalidateQueries({ queryKey: key })
      if (on) toast.success(`Навык «${skill}» подтверждён`)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-1 text-[16px] font-bold">Навыки</h2>
      <p className="mb-4 text-[12.5px] text-muted">
        {isOwner
          ? 'Коллеги и заказчики могут подтвердить ваши навыки — это видно всем.'
          : canEndorse
            ? 'Работали вместе? Подтвердите навыки, в которых уверены.'
            : 'Подтверждения ставят другие пользователи платформы.'}
      </p>
      <ul className="space-y-3">
        {sorted.map((s) => {
          const e = byName.get(s.name.toLowerCase())
          const mine = !!e?.endorsed_by_me
          return (
            <li key={s.name} className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{s.name}</p>
                <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                  {t.options.skillLevel[s.level]}
                  {e && e.count > 0 && (
                    <span className="inline-flex items-center gap-1" title={e.endorsers.map(userName).join(', ')}>
                      · <ThumbsUp className="size-3" /> {e.count}
                      <span className="ml-0.5 flex -space-x-1.5">
                        {e.endorsers.slice(0, 3).map((u) => (
                          <Avatar key={u.id} src={u.avatar_url} name={userName(u)} size={18} className="ring-2 ring-surface" />
                        ))}
                      </span>
                    </span>
                  )}
                </p>
              </div>
              {canEndorse && (
                <Button
                  size="sm"
                  variant={mine ? 'secondary' : 'outline'}
                  loading={busy === s.name}
                  disabled={busy !== null && busy !== s.name}
                  onClick={() => toggle(s.name, !mine)}
                  aria-pressed={mine}
                  title={mine ? 'Убрать подтверждение' : 'Подтвердить навык'}
                  className="h-7 shrink-0 px-2 text-[12px]"
                >
                  {mine ? <Check className="size-3.5" /> : <ThumbsUp className="size-3.5" />}
                  {mine ? 'Вы подтвердили' : 'Подтвердить'}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {!user && (
        <p className="mt-4 text-[12.5px] text-muted">
          <Link to={loginHref(username)} className="font-medium text-primary hover:underline">
            Войдите
          </Link>
          , чтобы подтверждать навыки.
        </p>
      )}
    </Card>
  )
}

// --- Рекомендации ------------------------------------------------------------

const RELATIONSHIP_LABEL: Record<RecommendationRelationship, string> = {
  colleague: 'Коллега',
  manager: 'Руководитель',
  report: 'Подчинённый',
  client: 'Заказчик',
  mentor: 'Наставник',
  student: 'Ученик',
  other: 'Другое',
}

const BODY_MIN = 50
const BODY_MAX = 2000

/** Вкладка «Рекомендации»: отзывы коллег о человеке, публикуются после одобрения владельцем */
export function ProfileRecommendations({ username, isOwner, name }: { username: string; isOwner: boolean; name: string }) {
  const { user, profile } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: queryKeys.recommendations(username, user?.id ?? null),
    queryFn: () => socialProofService.recommendations(username),
  })
  const [editing, setEditing] = useState<Recommendation | 'new' | null>(null)
  const [report, setReport] = useState<ReportTargetState>(null)
  const [busy, setBusy] = useState<string | null>(null)

  // Профиль, статистика и счётчики используют общий префикс
  const refresh = () => qc.invalidateQueries({ queryKey: ['public-profile'] })

  const act = async (id: string, fn: () => Promise<void>, done: string) => {
    setBusy(id)
    try {
      await fn()
      await refresh()
      toast.success(done)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const remove = async (r: Recommendation) => {
    const ok = await confirm({
      title: r.is_mine ? 'Удалить вашу рекомендацию?' : 'Удалить рекомендацию?',
      description: r.is_mine ? 'Её можно будет написать заново.' : 'Автор сможет написать её снова.',
      confirmLabel: 'Удалить',
      tone: 'danger',
    })
    if (ok) void act(r.id, () => socialProofService.deleteRecommendation(r.id), 'Рекомендация удалена')
  }

  if (q.isPending) return <SkeletonCard />
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  if (!q.data) return <p className="text-sm text-muted">Рекомендации скрыты настройками приватности.</p>

  const { items, pending_count } = q.data
  const mine = items.find((r) => r.is_mine) ?? null
  const canWrite = !!user && !isOwner && !!profile?.onboarding_completed

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="max-w-xl text-[13.5px] text-muted">
          {isOwner
            ? 'Рекомендации пишут коллеги, руководители и заказчики. Они появляются в профиле только после вашего одобрения.'
            : 'Рекомендации от коллег, руководителей и заказчиков. Владелец профиля публикует их сам.'}
        </p>
        {canWrite && (
          <Button size="sm" onClick={() => setEditing(mine ?? 'new')}>
            {mine ? <Pencil className="size-4" /> : <Quote className="size-4" />}
            {mine ? 'Изменить мою рекомендацию' : 'Написать рекомендацию'}
          </Button>
        )}
        {!user && (
          <Link to={loginHref(username, 'recommendations')}>
            <Button size="sm" variant="outline">
              Войти, чтобы написать
            </Button>
          </Link>
        )}
      </Card>

      {isOwner && !!pending_count && (
        <Alert tone="info">
          Ждут вашего решения: {pending_count}. Опубликуйте те, что хотите показать в профиле, остальные можно скрыть.
        </Alert>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-muted">{isOwner ? 'Рекомендаций пока нет. Попросите коллег написать пару слов о работе с вами.' : 'Рекомендаций пока нет.'}</p>
      ) : (
        items.map((r) => (
          <Card key={r.id} className={cn('p-5 sm:p-6', r.status === 'pending' && 'border-primary/40', r.status === 'hidden' && 'opacity-70')}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <UserLine user={r.author} />
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge>{RELATIONSHIP_LABEL[r.relationship]}</Badge>
                {r.status === 'pending' && <Badge tone="warning">{isOwner ? 'Ждёт решения' : 'На проверке у владельца'}</Badge>}
                {r.status === 'hidden' && <Badge>Скрыта</Badge>}
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line text-[14px] leading-relaxed">{r.body}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] text-subtle">
                {formatAgo(r.created_at)}
                {r.updated_at !== r.created_at && ' · изменена'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {isOwner && r.status !== 'published' && (
                  <Button
                    size="sm"
                    loading={busy === r.id}
                    onClick={() => act(r.id, () => socialProofService.setRecommendationStatus(r.id, 'published'), 'Рекомендация опубликована')}
                  >
                    <Check className="size-4" /> Опубликовать
                  </Button>
                )}
                {isOwner && r.status !== 'hidden' && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === r.id}
                    onClick={() => act(r.id, () => socialProofService.setRecommendationStatus(r.id, 'hidden'), 'Рекомендация скрыта')}
                  >
                    <EyeOff className="size-4" /> Скрыть
                  </Button>
                )}
                {(isOwner || r.is_mine) && (
                  <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => remove(r)} title="Удалить">
                    <Trash2 className="size-4" />
                  </Button>
                )}
                {user && !isOwner && !r.is_mine && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setReport({ type: 'recommendation', id: r.id, label: `Рекомендация от ${userName(r.author)}` })}
                    title="Пожаловаться"
                  >
                    <Flag className="size-4" />
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))
      )}

      <RecommendationForm
        open={editing !== null}
        username={username}
        name={name}
        initial={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <ReportDialog target={report} onClose={() => setReport(null)} />
    </div>
  )
}

function RecommendationForm({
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
  initial: Recommendation | null
  onClose: () => void
  onSaved: () => Promise<unknown>
}) {
  const toast = useToast()
  const [relationship, setRelationship] = useState<RecommendationRelationship>('colleague')
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  // Заполняем форму при каждом открытии
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  const openKey = open ? (initial?.id ?? 'new') : null
  if (openKey !== openedFor) {
    setOpenedFor(openKey)
    if (openKey) {
      setRelationship(initial?.relationship ?? 'colleague')
      setBody(initial?.body ?? '')
      setError(null)
    }
  }

  const length = body.trim().length
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (length < BODY_MIN) return setError(`Напишите хотя бы ${BODY_MIN} символов — так рекомендация будет полезнее.`)
    setError(null)
    void run(async () => {
      try {
        await socialProofService.writeRecommendation(username, relationship, body)
        await onSaved()
        toast.success('Рекомендация отправлена. Она появится в профиле, когда владелец её опубликует.')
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
      title={initial ? 'Изменить рекомендацию' : 'Рекомендация'}
      description={`Для ${name}. Расскажите, что делали вместе и в чём человек силён.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="recommendation-form" loading={pending}>
            Отправить
          </Button>
        </>
      }
    >
      <form id="recommendation-form" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Кем вы приходитесь" htmlFor="rec-relationship">
          <Select id="rec-relationship" value={relationship} onChange={(e) => setRelationship(e.target.value as RecommendationRelationship)}>
            {(Object.keys(RELATIONSHIP_LABEL) as RecommendationRelationship[]).map((k) => (
              <option key={k} value={k}>
                {RELATIONSHIP_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Текст"
          htmlFor="rec-body"
          required
          hint={`${length} / ${BODY_MAX}, минимум ${BODY_MIN}`}
        >
          <Textarea id="rec-body" rows={7} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        {initial && (
          <p className="text-[12.5px] text-muted">После изменения рекомендация снова уйдёт на проверку владельцу профиля.</p>
        )}
      </form>
    </Modal>
  )
}
