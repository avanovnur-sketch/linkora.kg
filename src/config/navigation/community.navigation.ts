import { CalendarDays, Newspaper, UsersRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const communityNavigation: NavSection = {
  id: 'community',
  label: 'Сообщество',
  icon: UsersRound,
  to: ROUTES.community,
  match: ['/community'],
  groups: [
    {
      id: 'feed',
      items: [
        { id: 'feed', label: 'Лента', to: ROUTES.community, icon: Newspaper, end: true },
        { id: 'groups', label: 'Группы', icon: UsersRound, soon: 'Этап 10' },
        { id: 'events', label: 'События и хакатоны', icon: CalendarDays, soon: 'Этап 10' },
      ],
    },
  ],
}
