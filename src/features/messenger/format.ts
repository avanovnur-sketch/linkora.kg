import type { ChatDetail, ChatListItem, LastMessage, Message, ReplyPreview } from '@/types/messenger'
import { INTL_LOCALE } from '@/i18n/locale'

const pad = (n: number) => String(n).padStart(2, '0')

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function dayKey(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function formatTime(iso: string) {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Время в списке чатов: «14:05», «вчера», «5 дек.», «05.12.2025» */
export function formatChatTime(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000)
  if (diffDays === 0) return formatTime(iso)
  if (diffDays === 1) return 'вчера'
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(INTL_LOCALE, { day: 'numeric', month: 'short' })
  return d.toLocaleDateString(INTL_LOCALE)
}

/** Разделитель дней в переписке */
export function formatDayLabel(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000)
  if (diffDays === 0) return 'Сегодня'
  if (diffDays === 1) return 'Вчера'
  return d.toLocaleDateString(INTL_LOCALE, {
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

export function formatFileSize(bytes?: number | null) {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`
}

export function formatDuration(ms?: number | null) {
  const total = Math.max(0, Math.round((ms ?? 0) / 1000))
  return `${Math.floor(total / 60)}:${pad(total % 60)}`
}

export function chatTitle(chat: Pick<ChatListItem, 'kind' | 'title' | 'peer'>) {
  if (chat.kind === 'group') return chat.title ?? 'Группа'
  return chat.peer?.name ?? 'Удалённый пользователь'
}

export function detailTitle(chat: ChatDetail, myId: string) {
  if (chat.kind === 'group') return chat.title ?? 'Группа'
  return chat.members.find((m) => m.id !== myId)?.name ?? 'Удалённый пользователь'
}

/** Короткое описание содержимого (для списка чатов и цитат) */
export function contentPreview(m: Pick<LastMessage, 'kind' | 'body' | 'attachment_name' | 'deleted'>) {
  if (m.deleted) return 'Сообщение удалено'
  const body = m.body?.replace(/\s+/g, ' ').trim()
  switch (m.kind) {
    case 'image':
      return body ? `📷 ${body}` : '📷 Фото'
    case 'voice':
      return '🎤 Голосовое сообщение'
    case 'file':
      return `📎 ${m.attachment_name ?? 'Файл'}${body ? ` — ${body}` : ''}`
    default:
      return body ?? ''
  }
}

export function messagePreview(m: Message | ReplyPreview) {
  if ('deleted' in m) return contentPreview(m)
  return contentPreview({ kind: m.kind, body: m.body, attachment_name: m.attachment?.name ?? null, deleted: !!m.deleted_at })
}

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"»])/g

/** Разбивает текст на части: обычный текст и ссылки */
export function splitLinks(text: string): Array<{ text: string; href?: string }> {
  const parts: Array<{ text: string; href?: string }> = []
  let last = 0
  for (const m of text.matchAll(URL_RE)) {
    const i = m.index ?? 0
    if (i > last) parts.push({ text: text.slice(last, i) })
    parts.push({ text: m[0], href: m[0] })
    last = i + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
