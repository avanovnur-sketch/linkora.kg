import { BellRing, Briefcase, ClipboardList, Heart, Pin, Plus, Send, UsersRound } from 'lucide-react'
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
        { id: 'favorites', label: 'Избранное', to: ROUTES.jobsFavorites, icon: Heart, auth: true },
        { id: 'alerts', label: 'Подписки', to: ROUTES.jobsAlerts, icon: BellRing, roles: ['developer'] },
        { id: 'applications', label: 'Мои отклики', to: ROUTES.jobsApplications, icon: Send, roles: ['developer'] },
      ],
    },
    {
      id: 'employer',
      label: 'Работодателю',
      roles: ['company'],
      items: [
        { id: 'my', label: 'Мои вакансии', to: ROUTES.jobsMy, icon: ClipboardList },
        { id: 'new', label: 'Разместить вакансию', to: ROUTES.jobsNew, icon: Plus },
        { id: 'candidates', label: 'Кандидаты', to: ROUTES.jobsCandidates, icon: UsersRound },
        { id: 'promotion', label: 'Продвижение', to: ROUTES.jobsPromotion, icon: Pin },
      ],
    },
  ],
}
