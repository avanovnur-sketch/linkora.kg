import type { UserCard } from './projects'

export type ChatKind = 'direct' | 'group'
export type ChatRole = 'owner' | 'admin' | 'member'
export type MessageKind = 'text' | 'image' | 'file' | 'voice' | 'system'
export type ReportReason = 'spam' | 'abuse' | 'fraud' | 'inappropriate' | 'other'
export type ReportTarget = 'message' | 'user' | 'chat' | 'post' | 'comment' | 'group' | 'company_review' | 'recommendation'

/** Вложение сообщения: файл лежит в приватном бакете chat-files */
export type Attachment = {
  path: string
  name: string
  size?: number
  mime: string
  duration_ms?: number
}

export type ReplyPreview = {
  id: string
  sender_id: string | null
  kind: MessageKind
  body: string | null
  attachment_name: string | null
  deleted: boolean
}

/** Сообщение (RPC message_json) */
export type Message = {
  id: string
  chat_id: string
  sender_id: string | null
  kind: MessageKind
  body: string | null
  attachment: Attachment | null
  /** эмодзи → id пользователей */
  reactions: Record<string, string[]>
  is_pinned: boolean
  edited_at: string | null
  deleted_at: string | null
  created_at: string
  reply_to: ReplyPreview | null
}

export type LastMessage = {
  id: string
  kind: MessageKind
  sender_id: string | null
  body: string | null
  attachment_name: string | null
  deleted: boolean
  created_at: string
}

/** Чат в списке (RPC get_my_chats) */
export type ChatListItem = {
  id: string
  kind: ChatKind
  title: string | null
  is_muted: boolean
  is_pinned: boolean
  is_archived: boolean
  last_message_at: string | null
  created_at: string
  members_count: number | null
  peer: UserCard | null
  last_message: LastMessage | null
  unread: number
}

export type ChatMember = UserCard & {
  role: ChatRole
  last_read_at: string
  active: boolean
}

/** Открытый чат (RPC get_chat) */
export type ChatDetail = {
  id: string
  kind: ChatKind
  title: string | null
  description: string | null
  created_at: string
  my_role: ChatRole
  is_muted: boolean
  is_pinned: boolean
  is_archived: boolean
  last_read_at: string
  peer_id: string | null
  i_blocked: boolean
  blocked_me: boolean
  can_send: boolean
  members: ChatMember[]
  pinned: Message[]
}

export type BlockedUser = UserCard & { blocked_at: string }

export type ChatSettings = { muted?: boolean; pinned?: boolean; archived?: boolean }
