import type { UserCard } from './projects'

/** Подтверждения навыка (RPC get_profile_endorsements) */
export type SkillEndorsement = {
  skill: string
  count: number
  endorsed_by_me: boolean
  /** Последние трое подтвердивших */
  endorsers: UserCard[]
}

export type RecommendationRelationship = 'colleague' | 'manager' | 'report' | 'client' | 'mentor' | 'student' | 'other'
export type RecommendationStatus = 'pending' | 'published' | 'hidden'

export type Recommendation = {
  id: string
  relationship: RecommendationRelationship
  body: string
  /** Видят только владелец профиля и автор */
  status: RecommendationStatus | null
  created_at: string
  updated_at: string
  is_mine: boolean
  author: UserCard
}

/** RPC get_profile_recommendations */
export type RecommendationsResult = {
  items: Recommendation[]
  published_count: number
  /** Только для владельца профиля */
  pending_count: number | null
}

/** RPC get_my_profile_views */
export type ProfileViews = {
  views_7: number
  views_prev_7: number
  views_30: number
  viewers_30: number
  companies_30: number
  by_day: Array<{ day: string; count: number }>
  viewers: Array<{
    viewed_at: string
    anonymous: boolean
    account_type: 'developer' | 'company' | null
    user: UserCard | null
  }>
}

export type CompanyReviewRelation = 'employee' | 'former_employee' | 'intern' | 'contractor' | 'candidate'

export type CompanyReview = {
  id: string
  relation: CompanyReviewRelation
  position: string | null
  rating: number
  title: string
  pros: string
  cons: string
  is_anonymous: boolean
  /** Видят только автор и администратор */
  status: 'published' | 'hidden' | null
  /** null — отзыв анонимный */
  author: UserCard | null
  is_mine: boolean
  company_reply: string | null
  replied_at: string | null
  created_at: string
  updated_at: string
}

/** RPC get_company_reviews */
export type CompanyReviewsResult = {
  count: number
  rating: number | null
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>
  is_company: boolean
  my_review_id: string | null
  items: CompanyReview[]
}

export type CompanyReviewInput = {
  relation: CompanyReviewRelation
  position: string
  rating: number
  title: string
  pros: string
  cons: string
  anonymous: boolean
}
