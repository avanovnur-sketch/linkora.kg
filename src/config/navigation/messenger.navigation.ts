import { MessagesSquare, UsersRound } from 'lucide-react'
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
        { id: 'groups', label: 'Групповые чаты', icon: UsersRound, soon: 'Этап 8' },
      ],
    },
  ],
}
