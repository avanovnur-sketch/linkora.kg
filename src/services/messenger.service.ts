import { CHAT_FILE_MAX_BYTES, CHAT_FILE_MIME, MESSAGES_PAGE_SIZE } from '@/constants/messenger'
import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Json } from '@/types/database'
import type {
  Attachment,
  BlockedUser,
  ChatDetail,
  ChatListItem,
  ChatRole,
  ChatSettings,
  Message,
  ReportReason,
  ReportTarget,
} from '@/types/messenger'

const BUCKET = 'chat-files'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

/** Тип по расширению — если браузер не сообщил MIME (бывает с документами Office) */
const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
}

function extOf(name: string) {
  const m = name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)
  return m ? m[1] : ''
}

/** MIME без параметров ("audio/webm;codecs=opus" → "audio/webm") */
export function normalizeMime(file: File) {
  const raw = file.type.split(';')[0].trim().toLowerCase()
  return raw || MIME_BY_EXT[extOf(file.name)] || ''
}

export function validateChatFile(file: File): string | null {
  const mime = normalizeMime(file)
  if (!(CHAT_FILE_MIME as readonly string[]).includes(mime)) return 'Такой тип файла отправить нельзя'
  if (file.size === 0) return 'Файл пустой'
  if (file.size > CHAT_FILE_MAX_BYTES) return 'Файл больше 20 МБ'
  return null
}

/** Для картинок сверяем сигнатуру файла с заявленным типом */
async function imageMatchesType(file: File, mime: string) {
  if (!mime.startsWith('image/')) return true
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (mime === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  if (mime === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  if (mime === 'image/gif') return b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46
  if (mime === 'image/webp') return b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45
  return false
}

/** Мессенджер: чаты, сообщения, файлы, чёрный список и жалобы */
export const messengerService = {
  // --- Чаты ------------------------------------------------------------------
  chats() {
    return rpc<ChatListItem[]>(supabase.rpc('get_my_chats'))
  },
  chat(id: string) {
    return rpc<ChatDetail>(supabase.rpc('get_chat', { p_chat_id: id }))
  },
  openDirect(username: string) {
    return rpc<string>(supabase.rpc('get_or_create_direct_chat', { p_username: username }))
  },
  createGroup(title: string, usernames: string[], description?: string) {
    return rpc<string>(
      supabase.rpc('create_group_chat', { p_title: title, p_usernames: usernames, p_description: description || undefined }),
    )
  },
  updateGroup(id: string, title: string, description?: string) {
    return rpc<void>(supabase.rpc('update_group_chat', { p_chat_id: id, p_title: title, p_description: description || undefined }))
  },
  settings(id: string, s: ChatSettings) {
    return rpc<void>(
      supabase.rpc('update_chat_settings', { p_chat_id: id, p_muted: s.muted, p_pinned: s.pinned, p_archived: s.archived }),
    )
  },
  addMembers(id: string, usernames: string[]) {
    return rpc<number>(supabase.rpc('add_chat_members', { p_chat_id: id, p_usernames: usernames }))
  },
  removeMember(id: string, userId: string) {
    return rpc<void>(supabase.rpc('remove_chat_member', { p_chat_id: id, p_user_id: userId }))
  },
  setRole(id: string, userId: string, role: Exclude<ChatRole, 'owner'>) {
    return rpc<void>(supabase.rpc('set_member_role', { p_chat_id: id, p_user_id: userId, p_role: role }))
  },
  leave(id: string) {
    return rpc<void>(supabase.rpc('leave_chat', { p_chat_id: id }))
  },
  markRead(id: string) {
    return rpc<void>(supabase.rpc('mark_chat_read', { p_chat_id: id }))
  },
  unreadTotal() {
    return rpc<number>(supabase.rpc('get_unread_total'))
  },

  // --- Сообщения -------------------------------------------------------------
  messages(chatId: string, before?: string) {
    return rpc<Message[]>(
      supabase.rpc('get_messages', { p_chat_id: chatId, p_before: before, p_limit: MESSAGES_PAGE_SIZE }),
    )
  },
  send(chatId: string, body: string | null, opts: { replyTo?: string; attachment?: Omit<Attachment, 'size' | 'mime'> } = {}) {
    return rpc<Message>(
      supabase.rpc('send_message', {
        p_chat_id: chatId,
        p_body: body ?? undefined,
        p_reply_to: opts.replyTo,
        p_attachment: (opts.attachment as unknown as Json) ?? undefined,
      }),
    )
  },
  edit(messageId: string, body: string) {
    return rpc<Message>(supabase.rpc('edit_message', { p_message_id: messageId, p_body: body }))
  },
  async remove(messageId: string) {
    const path = await rpc<string | null>(supabase.rpc('delete_message', { p_message_id: messageId }))
    // Свой файл удаляем из хранилища; ошибка здесь не мешает удалению сообщения
    if (path) await supabase.storage.from(BUCKET).remove([path])
  },
  react(messageId: string, emoji: string) {
    return rpc<Record<string, string[]>>(supabase.rpc('toggle_reaction', { p_message_id: messageId, p_emoji: emoji }))
  },
  pin(messageId: string, pinned: boolean) {
    return rpc<void>(supabase.rpc('pin_message', { p_message_id: messageId, p_pinned: pinned }))
  },

  // --- Файлы -----------------------------------------------------------------
  /** Загружает файл в папку чата. Возвращает путь для send(). */
  async upload(chatId: string, userId: string, file: File): Promise<string> {
    const error = validateChatFile(file)
    if (error) throw new AppError(error)
    const mime = normalizeMime(file)
    if (!(await imageMatchesType(file, mime))) throw new AppError('Содержимое файла не соответствует его типу')

    const ext = extOf(file.name) || Object.keys(MIME_BY_EXT).find((k) => MIME_BY_EXT[k] === mime) || 'bin'
    const path = `${chatId}/${userId}/${crypto.randomUUID()}.${ext}`
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: mime,
      cacheControl: '3600',
      upsert: false,
    })
    if (upErr) throw new AppError(getErrorMessage(upErr, 'Не удалось загрузить файл'))
    return path
  },
  /** Удалить загруженный, но не отправленный файл */
  async discardUpload(path: string) {
    await supabase.storage.from(BUCKET).remove([path])
  },
  /** Временная ссылка на файл (доступна только участникам чата) */
  async fileUrl(path: string, downloadName?: string) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined)
    if (error || !data) throw new AppError(getErrorMessage(error, 'Файл недоступен'))
    return data.signedUrl
  },

  // --- Чёрный список и жалобы ------------------------------------------------
  blocks() {
    return rpc<BlockedUser[]>(supabase.rpc('get_my_blocks'))
  },
  block(userId: string) {
    return rpc<void>(supabase.rpc('block_user', { p_user_id: userId }))
  },
  unblock(userId: string) {
    return rpc<void>(supabase.rpc('unblock_user', { p_user_id: userId }))
  },
  report(target: ReportTarget, targetId: string, reason: ReportReason, details?: string) {
    return rpc<void>(
      supabase.rpc('report_content', {
        p_target_type: target,
        p_target_id: targetId,
        p_reason: reason,
        p_details: details || undefined,
      }),
    )
  },
}
