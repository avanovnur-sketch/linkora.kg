import type { ReportReason } from '@/types/messenger'

/** Должно совпадать со списком в RPC toggle_reaction */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉', '✅', '🙏'] as const

export const MESSAGE_MAX_LENGTH = 4000
export const MESSAGES_PAGE_SIZE = 50
/** Правка сообщения возможна в течение 48 часов (проверяется и на сервере) */
export const EDIT_WINDOW_MS = 48 * 60 * 60 * 1000
export const VOICE_MAX_MS = 5 * 60 * 1000

/** Должно совпадать с настройками бакета chat-files в миграции 20261206000001_messenger.sql */
export const CHAT_FILE_MAX_BYTES = 20 * 1024 * 1024
export const CHAT_FILE_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
] as const
export const CHAT_FILE_ACCEPT = [...CHAT_FILE_MIME, '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.zip', '.csv', '.txt'].join(',')
export const CHAT_FILE_HINT = 'Фото, PDF, документы Office, ZIP или аудио до 20 МБ'

export const REPORT_REASONS: Record<ReportReason, string> = {
  spam: 'Спам или реклама',
  abuse: 'Оскорбления или угрозы',
  fraud: 'Мошенничество',
  inappropriate: 'Неприемлемый контент',
  other: 'Другое',
}

export const ROLE_LABELS = { owner: 'Владелец', admin: 'Администратор', member: 'Участник' } as const
