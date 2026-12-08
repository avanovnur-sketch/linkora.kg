import { Building2, UserRound, UserSearch } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const peopleNavigation: NavSection = {
  id: 'people',
  label: 'Люди',
  icon: UserSearch,
  to: ROUTES.people,
  match: ['/people'],
  groups: [
    {
      id: 'search',
      items: [
        { id: 'developers', label: 'Специалисты', to: ROUTES.people, icon: UserRound, end: true },
        { id: 'companies', label: 'Компании', to: ROUTES.peopleCompanies, icon: Building2 },
      ],
    },
  ],
}
