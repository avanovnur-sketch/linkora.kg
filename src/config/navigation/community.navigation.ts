import { Bookmark, CalendarDays, Newspaper, UsersRound } from 'lucide-react'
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
        { id: 'events', label: 'События и хакатоны', to: ROUTES.communityEvents, icon: CalendarDays },
        { id: 'saved', label: 'Закладки', to: ROUTES.communitySaved, icon: Bookmark, auth: true },
        { id: 'groups', label: 'Группы', to: ROUTES.communityGroups, icon: UsersRound },
      ],
    },
  ],
}
