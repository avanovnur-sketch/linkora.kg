import { Briefcase, ClipboardList, Heart, Send, UsersRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const jobsNavigation: NavSection = {
  id: 'jobs',
  label: 'Вакансии',
  icon: Briefcase,
  to: ROUTES.jobs,
  match: ['/jobs'],
  groups: [
    {
      id: 'search',
      items: [
        { id: 'all', label: 'Все вакансии', to: ROUTES.jobs, icon: Briefcase, end: true },
        { id: 'favorites', label: 'Избранное', icon: Heart, soon: 'Этап 4', auth: true },
        { id: 'applications', label: 'Мои отклики', icon: Send, soon: 'Этап 4', auth: true },
      ],
    },
    {
      id: 'employer',
      label: 'Работодателю',
      roles: ['company'],
      items: [
        { id: 'my', label: 'Мои вакансии', icon: ClipboardList, soon: 'Этап 4' },
        { id: 'candidates', label: 'Кандидаты', icon: UsersRound, soon: 'Этап 4' },
      ],
    },
  ],
}
