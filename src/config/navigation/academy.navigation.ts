import { BookOpen, GraduationCap, Route } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const academyNavigation: NavSection = {
  id: 'academy',
  label: 'Курсы',
  icon: GraduationCap,
  to: ROUTES.courses,
  match: ['/courses'],
  groups: [
    {
      id: 'learn',
      items: [
        { id: 'catalog', label: 'Каталог курсов', to: ROUTES.courses, icon: GraduationCap, end: true },
        { id: 'roadmaps', label: 'Карьерные карты', icon: Route, soon: 'Этап 9' },
        { id: 'my', label: 'Мои курсы', icon: BookOpen, soon: 'Этап 9', auth: true },
      ],
    },
  ],
}
