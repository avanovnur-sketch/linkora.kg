import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'

export type Bucket = 'avatars' | 'portfolio' | 'certificates' | 'community'

/** Должно совпадать с настройками бакетов в миграциях 20261130000005_storage.sql и 20261207000001_community.sql */
export const BUCKET_RULES: Record<Bucket, { maxBytes: number; mime: string[]; label: string }> = {
  avatars: { maxBytes: 2 * 1024 * 1024, mime: ['image/jpeg', 'image/png', 'image/webp'], label: 'JPG, PNG или WEBP до 2 МБ' },
  portfolio: {
    maxBytes: 5 * 1024 * 1024,
    mime: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    label: 'JPG, PNG, WEBP или GIF до 5 МБ',
  },
  certificates: {
    maxBytes: 5 * 1024 * 1024,
    mime: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    label: 'PDF, JPG, PNG или WEBP до 5 МБ',
  },
  community: {
    maxBytes: 5 * 1024 * 1024,
    mime: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    label: 'JPG, PNG, WEBP или GIF до 5 МБ',
  },
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
}

/** Проверка сигнатуры файла (magic bytes), а не только MIME из браузера */
async function sniffMime(file: File): Promise<string | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif'
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50)
    return 'image/webp'
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf'
  return null
}

export function validateFileSync(bucket: Bucket, file: File): string | null {
  const rules = BUCKET_RULES[bucket]
  if (!rules.mime.includes(file.type)) return `Недопустимый тип файла. Разрешено: ${rules.label}`
  if (file.size > rules.maxBytes) return `Файл слишком большой. Разрешено: ${rules.label}`
  if (file.size === 0) return 'Файл пустой'
  return null
}

export const storageService = {
  async upload(bucket: Bucket, userId: string, file: File): Promise<string> {
    const path = await this.uploadPath(bucket, userId, file)
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
  },

  /** Загружает файл в папку пользователя и возвращает путь внутри бакета */
  async uploadPath(bucket: Bucket, userId: string, file: File): Promise<string> {
    const syncError = validateFileSync(bucket, file)
    if (syncError) throw new AppError(syncError)
    const real = await sniffMime(file)
    if (!real || real !== file.type) throw new AppError('Содержимое файла не соответствует его типу')

    const path = `${userId}/${crypto.randomUUID()}.${EXT[real]}`
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      contentType: real,
      cacheControl: '31536000',
      upsert: false,
    })
    if (error) throw new AppError(getErrorMessage(error, 'Не удалось загрузить файл'))
    return path
  },

  publicUrl(bucket: Bucket, path: string) {
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
  },

  /** Удаляет файлы по путям внутри бакета — только из папки пользователя */
  async removePaths(bucket: Bucket, userId: string, paths: string[]) {
    const own = paths.filter((p) => p.startsWith(`${userId}/`))
    if (own.length) await supabase.storage.from(bucket).remove(own)
  },

  /** Удаляет файл по публичному URL, только если он лежит в папке пользователя */
  async removeByUrl(bucket: Bucket, userId: string, url: string | null | undefined) {
    if (!url) return
    const marker = `/storage/v1/object/public/${bucket}/`
    const idx = url.indexOf(marker)
    if (idx === -1) return
    const path = decodeURIComponent(url.slice(idx + marker.length))
    if (!path.startsWith(`${userId}/`)) return
    await supabase.storage.from(bucket).remove([path])
  },

  /** Удаляет все файлы пользователя (перед удалением аккаунта) */
  async removeAllForUser(userId: string) {
    for (const bucket of Object.keys(BUCKET_RULES) as Bucket[]) {
      const { data } = await supabase.storage.from(bucket).list(userId, { limit: 1000 })
      if (data?.length) {
        await supabase.storage.from(bucket).remove(data.map((f) => `${userId}/${f.name}`))
      }
    }
  },
}
