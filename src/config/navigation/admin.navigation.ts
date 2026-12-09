import { BadgeCheck, Flag, LayoutDashboard, ScrollText, ShieldCheck, Star, UsersRound, Wallet } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

/** Модератор видит обзор, жалобы и отзывы; администратор — весь раздел. Права проверяет сервер. */
export const adminNavigation: NavSection = {
  id: 'admin',
  label: 'Администрирование',
  shortLabel: 'Админ',
  icon: ShieldCheck,
  to: ROUTES.admin,
  match: ['/admin'],
  auth: true,
  roles: ['admin', 'moderator'],
  groups: [
    {
      id: 'moderation',
      label: 'Модерация',
      items: [
        { id: 'overview', label: 'Обзор', to: ROUTES.admin, icon: LayoutDashboard, end: true },
        { id: 'reports', label: 'Жалобы', to: ROUTES.adminReports, icon: Flag },
        { id: 'reviews', label: 'Отзывы о работодателях', to: ROUTES.adminReviews, icon: Star },
      ],
    },
    {
      id: 'admin',
      label: 'Администратор',
      roles: ['admin'],
      items: [
        { id: 'users', label: 'Пользователи', to: ROUTES.adminUsers, icon: UsersRound },
        { id: 'companies', label: 'Проверка компаний', to: ROUTES.adminCompanies, icon: BadgeCheck },
        { id: 'billing', label: 'Оплаты', to: ROUTES.adminBilling, icon: Wallet },
        { id: 'audit', label: 'Журнал действий', to: ROUTES.adminAudit, icon: ScrollText },
      ],
    },
  ],
}
