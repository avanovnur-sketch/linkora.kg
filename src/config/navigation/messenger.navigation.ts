import { Archive, Ban, MessagesSquare } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const messengerNavigation: NavSection = {
  id: 'messenger',
  label: 'Мессенджер',
  shortLabel: 'Чаты',
  icon: MessagesSquare,
  to: ROUTES.messages,
  match: ['/messages'],
  auth: true,
  groups: [
    {
      id: 'chats',
      items: [
        { id: 'all', label: 'Все чаты', to: ROUTES.messages, icon: MessagesSquare, end: true, badge: 'messages' },
        { id: 'archive', label: 'Архив', to: ROUTES.messagesArchive, icon: Archive },
        { id: 'blocked', label: 'Чёрный список', to: ROUTES.messagesBlocked, icon: Ban },
      ],
    },
  ],
}
