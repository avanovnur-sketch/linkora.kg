import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Lock, Trash2, Upload, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, CardHeader, EmptyState, PageHeader, Spinner } from '@/components/ui/display'
import { HistoryNav } from '@/components/ui/HistoryNav'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import {
  COMMUNITY_IMAGE_HINT,
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  GROUP_SLUG_RE,
  GROUP_VISIBILITY,
  normalizeTag,
  POST_TAGS_MAX,
  slugFromName,
  TAG_RE,
} from '@/constants/community'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { GroupAvatar } from '@/features/community/GroupAvatar'
import { ConfirmDialog } from '@/features/messenger/dialogs'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { communityService } from '@/services/community.service'
import { validateFileSync } from '@/services/storage.service'
import type { Group, GroupVisibility } from '@/types/community'

/** Создание (/community/groups/new) и настройки группы (/community/groups/:slug/edit) */
export default function GroupEditorPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.group(slug ?? '', user?.id ?? null),
    queryFn: () => communityService.group(slug!),
    enabled: !!slug,
    retry: false,
  })

  if (!slug) return <GroupForm group={null} />
  if (query.isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Загрузка…" />
      </div>
    )
  }
  const g = query.data
  const allowed = g && (g.my_state === 'owner' || g.my_state === 'admin' || g.is_moderator)
  if (!g || !allowed) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          icon={<UsersRound className="size-5" />}
          title={g ? 'Нет доступа' : 'Группа не найдена'}
          description={g ? 'Настройки доступны только администраторам группы.' : 'Возможно, её удалили.'}
          action={
            <Link to={g ? ROUTES.communityGroup(g.slug) : ROUTES.communityGroups}>
              <Button size="sm" variant="outline">
                Назад
              </Button>
            </Link>
          }
        />
      </div>
    )
  }
  return <GroupForm key={g.id} group={g} />
}

function GroupForm({ group }: { group: Group | null }) {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { run, pending } = useSubmitLock()
  const isOwner = !group || group.my_state === 'owner'
  const canEdit = !group || group.my_state === 'owner' || group.my_state === 'admin'
  const canDelete = !!group && (group.my_state === 'owner' || group.is_moderator)

  const [name, setName] = useState(group?.name ?? '')
  const [slug, setSlug] = useState(group?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(false)
  const [description, setDescription] = useState(group?.description ?? '')
  const [tags, setTags] = useState<string[]>(group?.tags ?? [])
  const [visibility, setVisibility] = useState<GroupVisibility>(group?.visibility ?? 'open')
  const [avatar, setAvatar] = useState<string | null>(group?.avatar ?? null)
  const [cover, setCover] = useState<string | null>(group?.cover ?? null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Файлы, загруженные в этой форме: не сохранённые удаляются при уходе со страницы
  const fresh = useRef(new Set<string>())
  const saved = useRef(false)
  useEffect(() => {
    const set = fresh.current
    return () => {
      if (!saved.current && set.size && user) void communityService.discardImages(user.id, [...set])
    }
  }, [user])

  const effectiveSlug = group ? group.slug : slugTouched ? slug : slugFromName(name)

  const setImage = (kind: 'avatar' | 'cover', path: string | null) => {
    const prev = kind === 'avatar' ? avatar : cover
    // Заменённый файл, загруженный здесь же, сразу не нужен
    if (prev && fresh.current.has(prev)) {
      fresh.current.delete(prev)
      void communityService.discardImages(user!.id, [prev])
    }
    if (kind === 'avatar') setAvatar(path)
    else setCover(path)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const cleanTags = [...new Set(tags.map(normalizeTag).filter(Boolean))]
    const badTag = cleanTags.find((t) => !TAG_RE.test(t))
    if (name.trim().length < 3) return setError('Название — от 3 до 80 символов')
    if (!group && !GROUP_SLUG_RE.test(effectiveSlug)) return setError('Адрес — от 3 до 40 символов: латинские буквы, цифры и дефис')
    if (badTag) return setError(`Тег «${badTag}» недопустим: буквы, цифры и + # . _ -, до 30 символов`)

    void run(async () => {
      try {
        const next = await communityService.saveGroup(group?.id ?? null, {
          ...(group ? {} : { slug: effectiveSlug }),
          name: name.trim(),
          description: description.trim(),
          tags: cleanTags,
          avatar,
          cover,
          visibility,
        })
        saved.current = true
        // Старые картинки, которые заменили или убрали, удаляем из хранилища (только свои)
        const dropped = [group?.avatar, group?.cover].filter((p): p is string => !!p && p !== next.avatar && p !== next.cover)
        if (dropped.length) void communityService.discardImages(user!.id, dropped)
        await qc.invalidateQueries({ queryKey: ['community'] })
        toast.success(group ? 'Настройки сохранены' : 'Группа создана')
        navigate(ROUTES.communityGroup(next.slug), { replace: true })
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <HistoryNav fallback={group ? ROUTES.communityGroup(group.slug) : ROUTES.communityGroups} />
      <PageHeader
        title={group ? 'Настройки группы' : 'Новая группа'}
        description={group ? group.name : 'Объедините людей вокруг технологии, города или профессии.'}
      />

      {canEdit && (
        <form onSubmit={submit} className="space-y-6">
          {error && <Alert tone="danger">{error}</Alert>}

          <Card>
            <CardHeader title="Основное" />
            <div className="space-y-4 p-5 sm:p-6">
              <Field label="Название" htmlFor="g-name">
                <Input id="g-name" value={name} maxLength={GROUP_NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Например: React Бишкек" />
              </Field>
              <Field
                label="Адрес"
                htmlFor="g-slug"
                hint={group ? 'Адрес группы не меняется' : 'Латинские буквы, цифры и дефис. Изменить потом нельзя.'}
              >
                <div className="flex items-center overflow-hidden rounded-xl border border-border-strong bg-surface focus-within:border-primary">
                  <span className="shrink-0 border-r border-border bg-surface-2 px-3 py-2.5 text-[13px] text-subtle">/community/groups/</span>
                  <input
                    id="g-slug"
                    value={effectiveSlug}
                    disabled={!!group}
                    maxLength={40}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                    }}
                    className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[14.5px] outline-none disabled:text-muted"
                  />
                </div>
              </Field>
              <Field label="Описание" htmlFor="g-desc" hint="О чём группа, кому она будет полезна, правила">
                <Textarea id="g-desc" rows={5} maxLength={GROUP_DESCRIPTION_MAX} value={description} onChange={(e) => setDescription(e.target.value)} />
              </Field>
              <Field label="Теги" htmlFor="g-tags" hint={`До ${POST_TAGS_MAX}: react, бишкек, дизайн… Enter — добавить`}>
                <TagInput id="g-tags" value={tags} onChange={setTags} placeholder="#тег" max={POST_TAGS_MAX} maxLength={31} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Оформление" description={COMMUNITY_IMAGE_HINT.replace(', не больше 6 фото', '')} />
            <div className="space-y-5 p-5 sm:p-6">
              <ImagePick
                label="Аватар"
                value={avatar}
                onUploaded={(p) => {
                  fresh.current.add(p)
                  setImage('avatar', p)
                }}
                onRemove={() => setImage('avatar', null)}
                preview={(url) => <GroupAvatar group={{ name: name || 'Группа', avatar: url }} size={76} />}
              />
              <ImagePick
                label="Обложка"
                value={cover}
                onUploaded={(p) => {
                  fresh.current.add(p)
                  setImage('cover', p)
                }}
                onRemove={() => setImage('cover', null)}
                preview={(url) => (
                  <div
                    className="h-20 w-48 rounded-xl bg-[linear-gradient(120deg,var(--primary-soft),transparent_75%)] bg-cover bg-center"
                    style={url ? { backgroundImage: `url(${communityService.imageUrl(url)})` } : undefined}
                  />
                )}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Тип группы" description={isOwner ? undefined : 'Менять тип может только владелец'} />
            <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
              {(Object.keys(GROUP_VISIBILITY) as GroupVisibility[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={!isOwner}
                  aria-pressed={visibility === v}
                  onClick={() => setVisibility(v)}
                  className={cn(
                    'rounded-xl border px-4 py-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60',
                    visibility === v ? 'border-primary bg-primary-soft/60 ring-1 ring-primary' : 'border-border-strong hover:border-subtle',
                  )}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {v === 'closed' ? <Lock className="size-4" /> : <UsersRound className="size-4" />} {GROUP_VISIBILITY[v].label}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted">{GROUP_VISIBILITY[v].hint}</span>
                </button>
              ))}
              {group?.visibility === 'closed' && visibility === 'open' && (
                <Alert tone="warning" className="sm:col-span-2">
                  Все заявки будут одобрены, а прежние публикации группы станут видны всем.
                </Alert>
              )}
            </div>
          </Card>

          <div className="flex justify-end gap-2">
            <Link to={group ? ROUTES.communityGroup(group.slug) : ROUTES.communityGroups}>
              <Button variant="ghost">Отмена</Button>
            </Link>
            <Button type="submit" loading={pending}>
              {group ? 'Сохранить' : 'Создать группу'}
            </Button>
          </div>
        </form>
      )}

      {canDelete && group && (
        <Card className="border-danger/30">
          <CardHeader
            title="Удаление группы"
            description="Группа и её публикации перестанут быть доступны, участники будут исключены. Отменить это нельзя."
            action={
              <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" /> Удалить группу
              </Button>
            }
          />
        </Card>
      )}

      {group && (
        <ConfirmDialog
          open={confirmDelete}
          title={`Удалить группу «${group.name}»?`}
          description="Публикации группы исчезнут для всех, участники будут исключены. Отменить это нельзя."
          confirmLabel="Удалить"
          danger
          onClose={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await communityService.deleteGroup(group.id, user!.id)
              await qc.invalidateQueries({ queryKey: ['community'] })
              toast.success('Группа удалена')
              navigate(ROUTES.communityGroups, { replace: true })
            } catch (e) {
              toast.error(getErrorMessage(e))
            }
          }}
        />
      )}
    </div>
  )
}

function ImagePick({
  label,
  value,
  onUploaded,
  onRemove,
  preview,
}: {
  label: string
  value: string | null
  onUploaded: (path: string) => void
  onRemove: () => void
  preview: (path: string | null) => ReactNode
}) {
  const { user } = useAuth()
  const toast = useToast()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const err = validateFileSync('community', file)
    if (err) return toast.error(err)
    setBusy(true)
    try {
      onUploaded(await communityService.uploadImage(user!.id, file))
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        {preview(value)}
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-xl bg-black/40 text-white">
            <Spinner className="text-white" />
          </span>
        )}
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">{label}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>
            {value ? <Upload className="size-4" /> : <ImagePlus className="size-4" />} {value ? 'Заменить' : 'Загрузить'}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
              <Trash2 className="size-4" /> Убрать
            </Button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
    </div>
  )
}
