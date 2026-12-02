import { Heart, ShoppingBag, Store } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { NavSection } from './types'

export const servicesNavigation: NavSection = {
  id: 'services',
  label: 'Услуги и товары',
  shortLabel: 'Услуги',
  icon: Store,
  to: ROUTES.services,
  match: ['/services'],
  groups: [
    {
      id: 'market',
      items: [
        { id: 'all', label: 'Каталог', to: ROUTES.services, icon: Store, end: true },
        { id: 'favorites', label: 'Избранное', icon: Heart, soon: 'Этап 6', auth: true },
        { id: 'orders', label: 'Мои заказы', icon: ShoppingBag, soon: 'Этап 6', auth: true },
      ],
    },
  ],
}
