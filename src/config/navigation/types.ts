import type { ComponentType } from 'react'
import type { Enums } from '@/types/database'

export type AppRole = Enums<'app_role'>

/** Ключ счётчика у пункта меню. Источник значений — useNavBadges(). */
export type BadgeKey = 'notifications' | 'messages'

export type Access = {
  /** Пункт виден только вошедшим пользователям */
  auth?: boolean
  /** Пункт виден, если у пользователя есть хотя бы одна из ролей */
  roles?: AppRole[]
}

export type NavItem = Access & {
  id: string
  label: string
  /** Путь. Отсутствует у будущих функций (soon) — они не кликабельны. */
  to?: string
  icon: ComponentType<{ className?: string }>
  /** Точное совпадение пути для подсветки */
  end?: boolean
  badge?: BadgeKey
  /** Функция будущего этапа: показывается с меткой «Скоро», без ссылки */
  soon?: string
  /** Вложенные пункты (раскрывающаяся группа) */
  children?: NavItem[]
}

export type NavGroup = Access & {
  id: string
  label?: string
  items: NavItem[]
}

export type NavSection = Access & {
  id: string
  label: string
  /** Короткая подпись для узкой панели и мобильной навигации */
  shortLabel?: string
  icon: ComponentType<{ className?: string }>
  /** Куда ведёт раздел из главной панели */
  to: string
  /** Префиксы путей, которые относятся к разделу */
  match: string[]
  groups: NavGroup[]
}
