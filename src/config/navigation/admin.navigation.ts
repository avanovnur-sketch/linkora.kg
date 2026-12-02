import { Building2, Flag, LayoutDashboard, ScrollText, ShieldCheck, UsersRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const adminNavigation: NavSection = {
  id: 'admin',
  label: 'Администрирование',
  shortLabel: 'Админ',
  icon: ShieldCheck,
  to: ROUTES.admin,
  match: ['/admin'],
  auth: true,
  roles: ['admin'],
  groups: [
    {
      id: 'admin',
      items: [
        { id: 'overview', label: 'Обзор', to: ROUTES.admin, icon: LayoutDashboard, end: true },
        { id: 'users', label: 'Пользователи', icon: UsersRound, soon: 'Этап 12' },
        { id: 'companies', label: 'Проверка компаний', icon: Building2, soon: 'Этап 12' },
        { id: 'reports', label: 'Жалобы', icon: Flag, soon: 'Этап 12' },
        { id: 'audit', label: 'Журнал действий', icon: ScrollText, soon: 'Этап 12' },
      ],
    },
  ],
}
