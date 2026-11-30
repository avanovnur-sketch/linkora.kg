import { useRef, useState } from 'react'
import { ImagePlus, LoaderCircle, Trash2, Upload } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { BUCKET_RULES, storageService, validateFileSync, type Bucket } from '@/services/storage.service'
import { Avatar } from './display'
import { Button } from './Button'

/** Загрузка аватара / логотипа с предпросмотром */
export function AvatarUpload({
  userId,
  value,
  name,
  onChange,
  square,
}: {
  userId: string
  value: string | null
  name?: string | null
  onChange: (url: string | null) => Promise<void> | void
  square?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file || busy) return
    setError(null)
    const err = validateFileSync('avatars', file)
    if (err) return setError(err)
    setBusy(true)
    try {
      const url = await storageService.upload('avatars', userId, file)
      const prev = value
      await onChange(url)
      await storageService.removeByUrl('avatars', userId, prev).catch(() => undefined)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const remove = async () => {
    if (busy || !value) return
    setBusy(true)
    try {
      const prev = value
      await onChange(null)
      await storageService.removeByUrl('avatars', userId, prev).catch(() => undefined)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar src={value} name={name} size={76} square={square} />
        {busy && (
          <span className={cn('absolute inset-0 grid place-items-center bg-black/40 text-white', square ? 'rounded-xl' : 'rounded-full')}>
            <LoaderCircle className="size-6 animate-spin" />
          </span>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Upload className="size-4" /> {value ? 'Заменить' : 'Загрузить'}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" onClick={remove} disabled={busy}>
              <Trash2 className="size-4" /> Удалить
            </Button>
          )}
        </div>
        <p className="text-[12px] text-subtle">{BUCKET_RULES.avatars.label}</p>
        {error && <p className="text-[12.5px] text-danger">{error}</p>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={BUCKET_RULES.avatars.mime.join(',')}
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </div>
  )
}

/**
 * Загрузка нескольких изображений (скриншоты портфолио).
 * Удаление файлов из Storage выполняет форма при сохранении/отмене (см. useFileGarbage).
 */
export function GalleryUpload({
  userId,
  bucket,
  value,
  onChange,
  max = 10,
}: {
  userId: string
  bucket: Bucket
  value: string[]
  onChange: (urls: string[]) => void
  max?: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFiles = async (files: FileList | null) => {
    if (!files?.length || busy) return
    setError(null)
    const list = Array.from(files).slice(0, max - value.length)
    for (const f of list) {
      const err = validateFileSync(bucket, f)
      if (err) return setError(`${f.name}: ${err}`)
    }
    setBusy(true)
    const uploaded: string[] = []
    try {
      for (const f of list) uploaded.push(await storageService.upload(bucket, userId, f))
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      if (uploaded.length) onChange([...value, ...uploaded])
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {value.map((url) => (
          <div key={url} className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-surface-2">
            <img src={url} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((u) => u !== url))}
              className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-black/60 text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Удалить изображение"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="grid aspect-video place-items-center rounded-lg border border-dashed border-border-strong text-subtle transition-colors hover:border-primary hover:text-primary"
          >
            {busy ? <LoaderCircle className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          </button>
        )}
      </div>
      <p className="text-[12px] text-subtle">
        {BUCKET_RULES[bucket].label}, до {max} файлов
      </p>
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={BUCKET_RULES[bucket].mime.join(',')}
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
    </div>
  )
}

/** Загрузка одного файла (сертификат) */
export function FileUpload({
  userId,
  bucket,
  value,
  onChange,
}: {
  userId: string
  bucket: Bucket
  value: string | null
  onChange: (url: string | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file || busy) return
    setError(null)
    const err = validateFileSync(bucket, file)
    if (err) return setError(err)
    setBusy(true)
    try {
      const url = await storageService.upload(bucket, userId, file)
      onChange(url)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} loading={busy}>
          {!busy && <Upload className="size-4" />} {value ? 'Заменить файл' : 'Прикрепить файл'}
        </Button>
        {value && (
          <>
            <a href={value} target="_blank" rel="noreferrer" className="text-[13px] text-primary hover:underline">
              Открыть файл
            </a>
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
              <Trash2 className="size-4" />
            </Button>
          </>
        )}
      </div>
      <p className="text-[12px] text-subtle">{BUCKET_RULES[bucket].label}</p>
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <input ref={inputRef} type="file" accept={BUCKET_RULES[bucket].mime.join(',')} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  )
}
