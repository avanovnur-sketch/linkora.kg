import { FolderKanban, Heart, Layers, Tag } from 'lucide-react'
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
        { id: 'favorites', label: 'Избранное', icon: Heart, soon: 'Этап 5', auth: true },
      ],
    },
    {
      id: 'mine',
      label: 'Мои',
      roles: ['developer'],
      items: [
        { id: 'portfolio', label: 'Моё портфолио', to: ROUTES.developerPortfolio, icon: FolderKanban },
        { id: 'sell', label: 'Продать проект', icon: Tag, soon: 'Этап 5' },
      ],
    },
  ],
}
