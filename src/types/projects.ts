import type { Enums } from './database'

/** Карточка пользователя (RPC user_card) */
export type UserCard = {
  id: string
  name: string
  username: string | null
  avatar_url: string | null
  account_type: Enums<'account_type'> | null
  is_verified: boolean
  headline: string | null
}

/** Карточка проекта в каталоге (RPC project_card) */
export type ProjectCard = {
  id: string
  title: string
  summary: string
  category: string
  technologies: string[]
  cover: string | null
  price: number | null
  currency: string
  price_negotiable: boolean
  license: Enums<'listing_license'>
  status: Enums<'listing_status'>
  published_at: string | null
  has_demo: boolean
  seller: UserCard
  is_favorite: boolean
}

/** Проект целиком (RPC get_project) */
export type ProjectDetail = ProjectCard & {
  description: string
  screenshots: string[]
  demo_url: string | null
  video_url: string | null
  includes_source: boolean
  includes_design: boolean
  includes_docs: boolean
  includes_deploy: boolean
  support_days: number
  transfer_terms: string | null
  is_owner: boolean
  inquiries_count: number | null
  my_inquiry_id: string | null
  can_contact: boolean
}

export type ProjectSearchResult = { total: number; items: ProjectCard[] }

type InquiryListing = {
  id: string
  title: string
  cover: string | null
  price: number | null
  currency: string
  status: Enums<'listing_status'>
}

/** Переписка в списке (RPC get_my_inquiries) */
export type InquirySummary = {
  id: string
  role: 'buyer' | 'seller'
  last_message_at: string
  unread: boolean
  listing: InquiryListing
  counterpart: UserCard
  last_message: { body: string; offer_price: number | null; is_mine: boolean; created_at: string } | null
}

export type InquiryMessage = {
  id: string
  body: string
  offer_price: number | null
  is_mine: boolean
  created_at: string
}

/** Открытая переписка (RPC open_inquiry) */
export type InquiryThread = {
  id: string
  role: 'buyer' | 'seller'
  listing: InquiryListing & { price_negotiable: boolean; license: Enums<'listing_license'> }
  counterpart: UserCard
  counterpart_read_at: string
  messages: InquiryMessage[]
}

export type ProjectFilters = {
  query: string
  categories: string[]
  technologies: string[]
  licenses: Enums<'listing_license'>[]
  priceMax: number | null
  currency: string
  sort: 'new' | 'price_asc' | 'price_desc'
}

export const EMPTY_PROJECT_FILTERS: ProjectFilters = {
  query: '',
  categories: [],
  technologies: [],
  licenses: [],
  priceMax: null,
  currency: 'USD',
  sort: 'new',
}
