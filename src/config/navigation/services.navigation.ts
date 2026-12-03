import { Heart, Plus, ShoppingBag, ShoppingCart, Store, Tag } from 'lucide-react'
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
        { id: 'favorites', label: 'Избранное', to: ROUTES.servicesFavorites, icon: Heart, auth: true },
        { id: 'cart', label: 'Корзина', to: ROUTES.servicesCart, icon: ShoppingCart, auth: true },
        { id: 'orders', label: 'Заказы', to: ROUTES.servicesOrders, icon: ShoppingBag, auth: true },
      ],
    },
    {
      id: 'sell',
      label: 'Продажа',
      roles: ['developer', 'company'],
      items: [
        { id: 'my', label: 'Мои услуги', to: ROUTES.servicesMy, icon: Tag },
        { id: 'new', label: 'Разместить услугу', to: ROUTES.servicesNew, icon: Plus },
      ],
    },
  ],
}
