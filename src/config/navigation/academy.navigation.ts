import { BookOpen, GraduationCap, Plus, Presentation, Route } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const academyNavigation: NavSection = {
  id: 'academy',
  label: 'Курсы',
  icon: GraduationCap,
  to: ROUTES.courses,
  match: ['/courses', '/certificates'],
  groups: [
    {
      id: 'learn',
      items: [
        { id: 'catalog', label: 'Каталог курсов', to: ROUTES.courses, icon: GraduationCap, end: true },
        { id: 'roadmaps', label: 'Карьерные карты', to: ROUTES.careers, icon: Route },
        { id: 'my', label: 'Моё обучение', to: ROUTES.coursesLearning, icon: BookOpen, auth: true },
      ],
    },
    {
      id: 'teach',
      label: 'Преподавание',
      roles: ['developer', 'company'],
      items: [
        { id: 'teaching', label: 'Мои курсы', to: ROUTES.coursesTeaching, icon: Presentation },
        { id: 'new', label: 'Создать курс', to: ROUTES.coursesNew, icon: Plus },
      ],
    },
  ],
}
