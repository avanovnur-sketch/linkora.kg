import type { Enums } from './database'

export type PeopleType = 'developer' | 'company'
export type PeopleSort = 'new' | 'name'

/** Карточка специалиста (RPC search_people). Поля скрытых разделов отсутствуют. */
export type DeveloperCard = {
  id: string
  username: string
  name: string
  avatar_url?: string | null
  account_type: 'developer'
  headline?: string
  specializations: string[]
  other_specialization?: string
  city?: string
  country?: string
  work_statuses?: string[]
  work_formats?: string[]
  open_to_relocation?: boolean
  skills?: string[]
  skills_count?: number
  matched_skills?: number
  portfolio_count?: number
  member_since: string
}

/** Карточка компании (RPC search_people) */
export type CompanyCard = {
  id: string
  username: string
  name: string
  avatar_url?: string | null
  account_type: 'company'
  activity_type?: Enums<'company_activity'>
  industry?: string
  company_size?: Enums<'company_size'>
  is_verified: boolean
  short_description?: string
  city?: string
  country?: string
  open_jobs: number
  member_since: string
}

export type PeopleSearchResult<T> = { total: number; items: T[] }

export type DeveloperFilters = {
  query: string
  specializations: string[]
  skills: string[]
  workStatuses: string[]
  workFormats: string[]
  city: string
  sort: PeopleSort
}

export type CompanyFilters = {
  query: string
  activities: Enums<'company_activity'>[]
  verifiedOnly: boolean
  city: string
  sort: PeopleSort
}

export const EMPTY_DEVELOPER_FILTERS: DeveloperFilters = {
  query: '',
  specializations: [],
  skills: [],
  workStatuses: [],
  workFormats: [],
  city: '',
  sort: 'new',
}

export const EMPTY_COMPANY_FILTERS: CompanyFilters = {
  query: '',
  activities: [],
  verifiedOnly: false,
  city: '',
  sort: 'new',
}
