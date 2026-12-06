import { useRef, useState, type FormEvent } from 'react'
import { CalendarDays, FolderGit2, HelpCircle, ImagePlus, ListChecks, Newspaper, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Spinner } from '@/components/ui/display'
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import {
  COMMUNITY_IMAGE_HINT,
  EVENT_TYPE_LABELS,
  normalizeTag,
  POLL_OPTIONS_MAX,
  POST_BODY_MAX,
  POST_IMAGES_MAX,
  POST_KIND_LABELS,
  POST_TAGS_MAX,
  POST_TITLE_MAX,
  TAG_RE,
} from '@/constants/community'
import { useAuth } from '@/features/auth/AuthProvider'
import { toDateTimeLocal } from '@/features/jobs/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { communityService } from '@/services/community.service'
import { validateFileSync } from '@/services/storage.service'
import type { EventType, Post, PostInput, PostKind } from '@/types/community'
import { usePostCache } from './cache'
import type { ComposerRequest } from './context'
import { GroupAvatar } from './GroupAvatar'
import { RepostPreview } from './PostCard'

const KIND_ICONS = { post: Newspaper, question: HelpCircle, event: CalendarDays, showcase: FolderGit2 } as const
const POLL_DURATIONS = [
  { value: '', label: 'Без срока' },
  { value: '1', label: '1 день' },
  { value: '3', label: '3 дня' },
  { value: '7', label: '7 дней' },
  { value: '30', label: '30 дней' },
]

type Img = { path: string; url: string; isNew: boolean }

/** Окно публикации. key у компонента меняется на каждое открытие — состояние каждый раз начинается заново. */
export function PostComposer({ request, onClose }: { request: ComposerRequest; onClose: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const cache = usePostCache()
  const { run, pending } = useSubmitLock()
  const editing: Post | null = request.mode === 'edit' ? request.post : null
  const reposting = request.mode === 'repost' ? request.post : editing?.repost_of && 'kind' in editing.repost_of ? editing.repost_of : null
  const isRepost = request.mode === 'repost' || !!editing?.repost_of
  const group = request.mode === 'new' ? request.group : (editing?.group ?? null)

  const [kind, setKind] = useState<PostKind>(editing?.kind ?? (request.mode === 'new' ? (request.kind ?? 'post') : 'post'))
  const [title, setTitle] = useState(editing?.title ?? '')
  const [body, setBody] = useState(editing?.body ?? '')
  const [images, setImages] = useState<Img[]>(() =>
    (editing?.images ?? []).map((path) => ({ path, url: communityService.imageUrl(path), isNew: false })),
  )
  const [uploading, setUploading] = useState(0)
  const [link, setLink] = useState(editing?.link_url ?? '')
  const [repo, setRepo] = useState(editing?.repo_url ?? '')
  const [tags, setTags] = useState<string[]>(editing?.tags ?? [])
  const [pollOn, setPollOn] = useState(!!editing?.poll)
  const [pollOptions, setPollOptions] = useState<string[]>(editing?.poll?.options ?? ['', ''])
  const [pollDays, setPollDays] = useState('')
  const ev = editing?.event
  const [evType, setEvType] = useState<EventType>(ev?.type ?? 'meetup')
  const [evStart, setEvStart] = useState(toDateTimeLocal(ev?.starts_at ?? null))
  const [evEnd, setEvEnd] = useState(toDateTimeLocal(ev?.ends_at ?? null))
  const [evOnline, setEvOnline] = useState(ev?.online ?? false)
  const [evLocation, setEvLocation] = useState(ev?.location ?? '')
  const [evUrl, setEvUrl] = useState(ev?.url ?? '')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const pollVoted = (editing?.poll?.total ?? 0) > 0

  const close = () => {
    // Загруженные в этом окне, но не опубликованные фото — удаляем
    const fresh = images.filter((i) => i.isNew).map((i) => i.path)
    if (fresh.length) void communityService.discardImages(user!.id, fresh)
    onClose()
  }

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const list = Array.from(files).slice(0, POST_IMAGES_MAX - images.length)
    if (files.length > list.length) toast.info(`Можно прикрепить не больше ${POST_IMAGES_MAX} фото`)
    for (const f of list) {
      const err = validateFileSync('community', f)
      if (err) {
        toast.error(err)
        continue
      }
      setUploading((n) => n + 1)
      try {
        const path = await communityService.uploadImage(user!.id, f)
        setImages((prev) => [...prev, { path, url: communityService.imageUrl(path), isNew: true }])
      } catch (e) {
        toast.error(getErrorMessage(e))
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const removeImage = (img: Img) => {
    setImages((prev) => prev.filter((i) => i.path !== img.path))
    if (img.isNew) void communityService.discardImages(user!.id, [img.path])
  }

  const buildInput = (): PostInput | string => {
    if (body.length > POST_BODY_MAX) return `Текст — не длиннее ${POST_BODY_MAX} символов`
    if (isRepost) return { body: body.trim(), ...(request.mode === 'repost' ? { repost_of: request.post.id } : {}) }

    const cleanTags = [...new Set(tags.map(normalizeTag).filter(Boolean))]
    const badTag = cleanTags.find((t) => !TAG_RE.test(t))
    if (badTag) return `Тег «${badTag}» недопустим: буквы, цифры и + # . _ -, до 30 символов`
    if (cleanTags.length > POST_TAGS_MAX) return `Не больше ${POST_TAGS_MAX} тегов`

    const base: PostInput = { kind, body: body.trim(), tags: cleanTags, images: images.map((i) => i.path) }
    if (request.mode === 'new' && request.group) base.group_id = request.group.id
    if (kind !== 'post' && title.trim().length < 3) return 'Заголовок — от 3 до 150 символов'
    if (kind === 'post') {
      const input: PostInput = { ...base, link_url: link.trim() }
      if (pollOn) {
        const opts = pollOptions.map((o) => o.trim()).filter(Boolean)
        if (opts.length < 2) return 'В опросе нужно минимум 2 варианта'
        input.poll_options = opts
        input.poll_ends_at = pollDays
          ? new Date(Date.now() + Number(pollDays) * 86_400_000).toISOString()
          : (editing?.poll?.ends_at ?? null)
      }
      return input
    }
    if (kind === 'question') return { ...base, title: title.trim(), link_url: link.trim() }
    if (kind === 'showcase') return { ...base, title: title.trim(), link_url: link.trim(), repo_url: repo.trim() }
    if (!evStart) return 'Укажите дату и время начала'
    return {
      ...base,
      title: title.trim(),
      event_type: evType,
      event_starts_at: new Date(evStart).toISOString(),
      event_ends_at: evEnd ? new Date(evEnd).toISOString() : null,
      event_online: evOnline,
      event_location: evLocation.trim(),
      event_url: evUrl.trim(),
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const input = buildInput()
    if (typeof input === 'string') return setError(input)
    void run(async () => {
      try {
        const saved = await communityService.save(editing?.id ?? null, input)
        // Фото, убранные при правке, удаляем из хранилища
        const removed = (editing?.images ?? []).filter((p) => !saved.images.includes(p))
        if (removed.length) void communityService.discardImages(user!.id, removed)
        if (editing) cache.update(saved)
        void cache.invalidate()
        toast.success(editing ? 'Изменения сохранены' : request.mode === 'repost' ? 'Вы поделились публикацией' : 'Опубликовано')
        onClose()
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  const titleText = editing ? 'Редактирование' : isRepost ? 'Поделиться публикацией' : 'Новая публикация'

  return (
    <Modal
      open
      onClose={close}
      title={titleText}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Отмена
          </Button>
          <Button type="submit" form="post-composer" loading={pending} disabled={uploading > 0}>
            {editing ? 'Сохранить' : isRepost ? 'Поделиться' : 'Опубликовать'}
          </Button>
        </>
      }
    >
      <form id="post-composer" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}

        {group && (
          <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-muted">
            <GroupAvatar group={group} size={22} />
            <span className="min-w-0 truncate">
              В группе <b className="text-fg">{group.name}</b>
              {group.visibility === 'closed' && ' · увидят только участники'}
            </span>
          </p>
        )}

        {!editing && !isRepost && (
          <div role="tablist" aria-label="Вид публикации" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:grid-cols-4">
            {(Object.keys(POST_KIND_LABELS) as PostKind[]).map((k) => {
              const Icon = KIND_ICONS[k]
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={kind === k}
                  onClick={() => setKind(k)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] font-medium transition-colors',
                    kind === k ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
                  )}
                >
                  <Icon className="size-4" /> {POST_KIND_LABELS[k]}
                </button>
              )
            })}
          </div>
        )}

        {!isRepost && kind !== 'post' && (
          <Field
            label={kind === 'question' ? 'Вопрос' : kind === 'event' ? 'Название события' : 'Название проекта'}
            htmlFor="post-title"
          >
            <Input
              id="post-title"
              value={title}
              maxLength={POST_TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'question'
                  ? 'Например: как настроить CI для монорепозитория?'
                  : kind === 'event'
                    ? 'Например: Frontend-митап в Бишкеке'
                    : 'Например: Трекер привычек на React Native'
              }
            />
          </Field>
        )}

        <Field
          label={isRepost ? 'Ваш комментарий' : kind === 'post' ? 'Текст' : kind === 'question' ? 'Подробности' : 'Описание'}
          htmlFor="post-body"
          hint={isRepost ? 'Необязательно' : kind === 'showcase' ? 'Что за проект и какой отзыв вы хотите получить' : undefined}
        >
          <Textarea
            id="post-body"
            rows={isRepost ? 3 : 6}
            maxLength={POST_BODY_MAX}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={isRepost ? 'Что вы об этом думаете?' : 'Чем хотите поделиться?'}
          />
        </Field>

        {isRepost && reposting && <RepostPreview post={reposting} />}

        {!isRepost && kind === 'event' && (
          <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
            <Field label="Тип" htmlFor="ev-type">
              <Select id="ev-type" value={evType} onChange={(e) => setEvType(e.target.value as EventType)}>
                {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((t) => (
                  <option key={t} value={t}>
                    {EVENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end pb-2">
              <Switch checked={evOnline} onChange={setEvOnline} label="Онлайн" />
            </div>
            <Field label="Начало" htmlFor="ev-start">
              <Input id="ev-start" type="datetime-local" value={evStart} onChange={(e) => setEvStart(e.target.value)} />
            </Field>
            <Field label="Окончание" htmlFor="ev-end" hint="Необязательно">
              <Input id="ev-end" type="datetime-local" value={evEnd} min={evStart || undefined} onChange={(e) => setEvEnd(e.target.value)} />
            </Field>
            <Field label={evOnline ? 'Площадка' : 'Место проведения'} htmlFor="ev-loc" hint={evOnline ? 'Необязательно: Zoom, Google Meet…' : undefined}>
              <Input id="ev-loc" value={evLocation} maxLength={200} onChange={(e) => setEvLocation(e.target.value)} placeholder="Бишкек, ул. …" />
            </Field>
            <Field label="Ссылка на регистрацию" htmlFor="ev-url" hint="Необязательно">
              <Input id="ev-url" type="url" value={evUrl} onChange={(e) => setEvUrl(e.target.value)} placeholder="https://" />
            </Field>
          </div>
        )}

        {!isRepost && kind === 'showcase' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Демо" htmlFor="sc-link">
              <Input id="sc-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            </Field>
            <Field label="Репозиторий" htmlFor="sc-repo">
              <Input id="sc-repo" type="url" value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/…" />
            </Field>
          </div>
        )}

        {!isRepost && (kind === 'post' || kind === 'question') && (
          <Field label="Ссылка или видео" htmlFor="post-link" hint="Ссылки YouTube и Vimeo покажутся как видео">
            <Input id="post-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
          </Field>
        )}

        {!isRepost && (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Фото</span>
              <span className="text-[12px] text-subtle">{COMMUNITY_IMAGE_HINT}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {images.map((img) => (
                <div key={img.path} className="group relative size-24 overflow-hidden rounded-lg border border-border">
                  <img src={img.url} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(img)}
                    aria-label="Убрать фото"
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {uploading > 0 && (
                <div className="grid size-24 place-items-center rounded-lg border border-dashed border-border-strong">
                  <Spinner />
                </div>
              )}
              {images.length + uploading < POST_IMAGES_MAX && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid size-24 place-items-center rounded-lg border border-dashed border-border-strong text-muted transition-colors hover:border-primary hover:text-primary"
                  aria-label="Добавить фото"
                >
                  <ImagePlus className="size-6" />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => {
                  void addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </div>
          </div>
        )}

        {!isRepost && kind === 'post' && (
          <div className="rounded-xl border border-border p-4">
            <Switch
              checked={pollOn}
              onChange={setPollOn}
              label={
                <span className="inline-flex items-center gap-1.5">
                  <ListChecks className="size-4" /> Опрос
                </span>
              }
              description={pollVoted ? 'В опросе уже голосовали — варианты изменить нельзя' : undefined}
            />
            {pollOn && (
              <div className="mt-3 space-y-2">
                {pollOptions.map((o, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={o}
                      maxLength={100}
                      disabled={pollVoted}
                      onChange={(e) => setPollOptions((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                      placeholder={`Вариант ${i + 1}`}
                      aria-label={`Вариант ${i + 1}`}
                    />
                    {pollOptions.length > 2 && !pollVoted && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))}
                        aria-label="Убрать вариант"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {pollOptions.length < POLL_OPTIONS_MAX && !pollVoted ? (
                    <Button variant="ghost" size="sm" onClick={() => setPollOptions((prev) => [...prev, ''])}>
                      <Plus className="size-4" /> Вариант
                    </Button>
                  ) : (
                    <span />
                  )}
                  <label className="flex items-center gap-2 text-[13px] text-muted">
                    Длительность
                    <Select value={pollDays} onChange={(e) => setPollDays(e.target.value)} className="h-8 w-auto py-0 text-[13px]">
                      {POLL_DURATIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {!isRepost && (
          <Field label="Теги" htmlFor="post-tags" hint={`До ${POST_TAGS_MAX}: react, python, карьера… Enter — добавить`}>
            <TagInput id="post-tags" value={tags} onChange={setTags} placeholder="#тег" max={POST_TAGS_MAX} maxLength={31} />
          </Field>
        )}
      </form>
    </Modal>
  )
}
