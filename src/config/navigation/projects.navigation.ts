import { FolderKanban, Heart, Layers, MessagesSquare, Store, Tag } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const projectsNavigation: NavSection = {
  id: 'projects',
  label: 'Проекты',
  icon: Layers,
  to: ROUTES.projects,
  match: ['/projects'],
  groups: [
    {
      id: 'catalog',
      items: [
        { id: 'all', label: 'Каталог проектов', to: ROUTES.projects, icon: Layers, end: true },
        { id: 'favorites', label: 'Избранное', to: ROUTES.projectsFavorites, icon: Heart, auth: true },
        { id: 'inquiries', label: 'Переписка', to: ROUTES.projectsInquiries, icon: MessagesSquare, auth: true },
      ],
    },
    {
      id: 'mine',
      label: 'Продажа',
      roles: ['developer', 'company'],
      items: [
        { id: 'my', label: 'Мои проекты', to: ROUTES.projectsMy, icon: Store },
        { id: 'sell', label: 'Продать проект', to: ROUTES.projectsNew, icon: Tag },
        { id: 'portfolio', label: 'Моё портфолио', to: ROUTES.developerPortfolio, icon: FolderKanban, roles: ['developer'] },
      ],
    },
  ],
}
