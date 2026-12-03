import { Briefcase, Code2, FolderKanban, Package, Send, UserRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const developerNavigation: NavSection = {
  id: 'developer',
  label: 'Разработчик',
  shortLabel: 'Я — dev',
  icon: Code2,
  to: ROUTES.developerProfile,
  match: ['/developer'],
  auth: true,
  roles: ['developer'],
  groups: [
    {
      id: 'profile',
      label: 'Профиль',
      items: [
        { id: 'profile', label: 'Анкета', to: ROUTES.developerProfile, icon: UserRound },
        { id: 'portfolio', label: 'Портфолио', to: ROUTES.developerPortfolio, icon: FolderKanban },
      ],
    },
    {
      id: 'work',
      label: 'Работа',
      items: [
        { id: 'applications', label: 'Мои отклики', to: ROUTES.jobsApplications, icon: Send },
        { id: 'projects', label: 'Продажа проектов', to: ROUTES.projectsMy, icon: Package },
        { id: 'services', label: 'Мои услуги', to: ROUTES.servicesMy, icon: Briefcase },
      ],
    },
  ],
}
