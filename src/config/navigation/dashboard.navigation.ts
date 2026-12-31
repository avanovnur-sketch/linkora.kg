import { Bell, LayoutDashboard, Lock, Plug, ShieldCheck, UserCog } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const dashboardNavigation: NavSection = {
  id: 'dashboard',
  label: 'Личный кабинет',
  shortLabel: 'Кабинет',
  icon: LayoutDashboard,
  to: ROUTES.dashboard,
  match: ['/dashboard'],
  auth: true,
  groups: [
    {
      id: 'main',
      items: [
        { id: 'overview', label: 'Обзор', to: ROUTES.dashboard, icon: LayoutDashboard, end: true },
        { id: 'notifications', label: 'Уведомления', to: ROUTES.notifications, icon: Bell, badge: 'notifications' },
      ],
    },
    {
      id: 'settings',
      label: 'Настройки',
      items: [
        { id: 'account', label: 'Аккаунт', to: ROUTES.dashboardAccount, icon: UserCog },
        { id: 'security', label: 'Безопасность', to: ROUTES.dashboardSecurity, icon: ShieldCheck },
        { id: 'connections', label: 'Подключённые аккаунты', to: ROUTES.dashboardConnections, icon: Plug },
        { id: 'privacy', label: 'Приватность', to: ROUTES.dashboardPrivacy, icon: Lock },
      ],
    },
  ],
}
