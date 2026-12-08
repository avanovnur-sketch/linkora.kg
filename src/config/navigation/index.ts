import { House } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { academyNavigation } from './academy.navigation'
import { adminNavigation } from './admin.navigation'
import { communityNavigation } from './community.navigation'
import { companyNavigation } from './company.navigation'
import { dashboardNavigation } from './dashboard.navigation'
import { developerNavigation } from './developer.navigation'
import { jobsNavigation } from './jobs.navigation'
import { messengerNavigation } from './messenger.navigation'
import { peopleNavigation } from './people.navigation'
import { projectsNavigation } from './projects.navigation'
import { servicesNavigation } from './services.navigation'
import type { Access, AppRole, NavGroup, NavItem, NavSection } from './types'

export type { Access, AppRole, BadgeKey, NavGroup, NavItem, NavSection } from './types'

export const homeNavigation: NavSection = {
  id: 'home',
  label: 'Главная',
  icon: House,
  to: ROUTES.home,
  match: [],
  groups: [],
}

/**
 * Порядок разделов в главной панели.
 * Разделы будущих этапов (Фриланс, Команды, Дизайнер, Преподаватель) добавляются
 * сюда вместе с их страницами — чтобы в меню не было неработающих ссылок.
 */
export const PLATFORM_SECTIONS: NavSection[] = [
  homeNavigation,
  jobsNavigation,
  peopleNavigation,
  projectsNavigation,
  servicesNavigation,
  academyNavigation,
  communityNavigation,
  messengerNavigation,
]

/** Личные разделы — показываются отдельной группой, в зависимости от ролей */
export const PERSONAL_SECTIONS: NavSection[] = [dashboardNavigation, developerNavigation, companyNavigation, adminNavigation]

export const ALL_SECTIONS: NavSection[] = [...PLATFORM_SECTIONS, ...PERSONAL_SECTIONS]

export type Viewer = { authenticated: boolean; roles: readonly AppRole[] }

/** Проверка видимости. Это только UX: реальные права проверяет сервер (RLS / RPC). */
export function canSee(access: Access, viewer: Viewer): boolean {
  if (access.auth && !viewer.authenticated) return false
  if (access.roles?.length && !access.roles.some((r) => viewer.roles.includes(r))) return false
  return true
}

function filterItems(items: NavItem[], viewer: Viewer): NavItem[] {
  return items
    .filter((i) => canSee(i, viewer))
    .map((i) => (i.children ? { ...i, children: filterItems(i.children, viewer) } : i))
}

export function filterSection(section: NavSection, viewer: Viewer): NavSection | null {
  if (!canSee(section, viewer)) return null
  const groups: NavGroup[] = section.groups
    .filter((g) => canSee(g, viewer))
    .map((g) => ({ ...g, items: filterItems(g.items, viewer) }))
    .filter((g) => g.items.length > 0)
  return { ...section, groups }
}

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

/** Раздел, к которому относится текущий путь */
export function findSectionByPath(pathname: string): NavSection | null {
  if (pathname === '/') return homeNavigation
  let best: { section: NavSection; len: number } | null = null
  for (const section of ALL_SECTIONS) {
    for (const prefix of section.match) {
      if (matches(pathname, prefix) && (!best || prefix.length > best.len)) best = { section, len: prefix.length }
    }
  }
  return best?.section ?? null
}

/** Плоский список всех ссылок (для поиска и проверки маршрутов) */
export function flattenLinks(sections: NavSection[]): Array<{ section: NavSection; item: NavItem }> {
  const out: Array<{ section: NavSection; item: NavItem }> = []
  const walk = (section: NavSection, items: NavItem[]) => {
    for (const item of items) {
      if (item.to) out.push({ section, item })
      if (item.children) walk(section, item.children)
    }
  }
  for (const s of sections) for (const g of s.groups) walk(s, g.items)
  return out
}
