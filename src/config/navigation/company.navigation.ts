import { Briefcase, Building2, UsersRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const companyNavigation: NavSection = {
  id: 'company',
  label: 'Компания',
  icon: Building2,
  to: ROUTES.companyProfile,
  match: ['/company'],
  auth: true,
  roles: ['company'],
  groups: [
    {
      id: 'company',
      items: [
        { id: 'profile', label: 'Профиль компании', to: ROUTES.companyProfile, icon: Building2 },
        { id: 'team', label: 'Сотрудники', icon: UsersRound, soon: 'Этап 3' },
        { id: 'vacancies', label: 'Мои вакансии', to: ROUTES.jobsMy, icon: Briefcase },
      ],
    },
  ],
}
