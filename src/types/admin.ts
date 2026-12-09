import type { Enums } from './database'
import type { ReportReason, ReportTarget } from './messenger'
import type { UserCard } from './projects'

/** Список с общим количеством (все admin_list_* RPC) */
export type Paged<T> = { count: number; items: T[] }

/** RPC admin_overview */
export type AdminOverview = {
  is_admin: boolean
  users_total: number
  users_7d: number
  developers: number
  companies: number
  not_onboarded: number
  reports_open: number
  verifications_pending: number
  companies_verified: number
  jobs_open: number
  reviews_hidden: number
  posts_7d: number
  /** Только для администратора, у модератора null */
  billing_pending: number | null
  billing_paid_30d: number | null
  jobs_featured: number
}

export type ReportStatus = 'open' | 'resolved' | 'dismissed'
export type TargetState = 'active' | 'hidden' | 'missing'

/** Копия содержимого в момент жалобы — поля зависят от типа */
export type ReportSnapshot = {
  title?: string | null
  body?: string | null
  name?: string | null
  description?: string | null
  pros?: string | null
  cons?: string | null
  kind?: string | null
  headline?: string | null
  [key: string]: unknown
}

/** Элемент RPC admin_list_reports */
export type AdminReport = {
  id: string
  target_type: ReportTarget
  target_id: string
  reason: ReportReason
  details: string | null
  snapshot: ReportSnapshot | null
  status: ReportStatus
  created_at: string
  resolved_at: string | null
  reporter: UserCard
  resolved_by: UserCard | null
  author: UserCard | null
  target_state: TargetState
  can_hide: boolean
  same_target_open: number
  link: { post_id?: string | null; group_slug?: string | null; username?: string | null; tab?: string }
}

/** Элемент RPC admin_list_users */
export type AdminUser = {
  id: string
  username: string | null
  name: string | null
  avatar_url: string | null
  account_type: Enums<'account_type'> | null
  onboarding_completed: boolean
  email: string | null
  created_at: string
  last_sign_in_at: string | null
  roles: Array<'moderator' | 'admin'>
  is_verified: boolean | null
}

export type VerificationStatus = 'pending' | 'approved' | 'rejected'

/** Элемент RPC admin_list_verifications */
export type AdminVerification = {
  id: string
  status: VerificationStatus
  message: string
  links: string[]
  admin_note: string | null
  created_at: string
  decided_at: string | null
  decided_by: UserCard | null
  company: UserCard
  profile: {
    name: string | null
    website: string | null
    industry: string | null
    company_size: string | null
    activity_type: string | null
    contact_email: string | null
    phone: string | null
    telegram: string | null
    contact_person_name: string | null
    contact_person_position: string | null
    is_verified: boolean
  } | null
  member_since: string
  jobs_count: number
}

/** Элемент RPC admin_list_company_reviews */
export type AdminCompanyReview = {
  id: string
  status: 'published' | 'hidden'
  rating: number
  title: string
  pros: string
  cons: string
  relation: string
  position: string | null
  is_anonymous: boolean
  company_reply: string | null
  created_at: string
  moderated_at: string | null
  company: UserCard
  /** Модератор видит автора и у анонимного отзыва */
  author: UserCard
  reports_open: number
}

/** Элемент RPC admin_list_actions */
export type AdminAction = {
  id: string
  action: string
  target_type: string
  target_id: string | null
  details: Record<string, unknown>
  created_at: string
  admin: UserCard | null
  target: UserCard | null
}

/** RPC get_my_verification_request */
export type MyVerification = {
  is_verified: boolean
  request: {
    id: string
    status: VerificationStatus
    message: string
    links: string[]
    admin_note: string | null
    created_at: string
    decided_at: string | null
    can_resubmit: boolean
  } | null
}
