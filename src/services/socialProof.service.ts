import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type {
  CompanyReviewInput,
  CompanyReviewsResult,
  ProfileViews,
  RecommendationRelationship,
  RecommendationsResult,
  SkillEndorsement,
} from '@/types/social-proof'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

/**
 * Подтверждения навыков, рекомендации, просмотры профиля и отзывы о работодателях.
 * Все проверки (кто может, лимиты, анонимность) — в функциях базы.
 */
export const socialProofService = {
  // --- Подтверждение навыков ---------------------------------------------------
  async endorsements(username: string): Promise<SkillEndorsement[]> {
    return (await rpc<SkillEndorsement[] | null>(supabase.rpc('get_profile_endorsements', { p_username: username }))) ?? []
  },

  async endorse(username: string, skill: string, on: boolean) {
    return rpc<number>(supabase.rpc('endorse_skill', { p_username: username, p_skill: skill, p_on: on }))
  },

  // --- Рекомендации ------------------------------------------------------------
  async recommendations(username: string): Promise<RecommendationsResult | null> {
    return rpc<RecommendationsResult | null>(supabase.rpc('get_profile_recommendations', { p_username: username }))
  },

  async writeRecommendation(username: string, relationship: RecommendationRelationship, body: string) {
    return rpc<string>(supabase.rpc('write_recommendation', { p_username: username, p_relationship: relationship, p_body: body.trim() }))
  },

  async setRecommendationStatus(id: string, status: 'published' | 'hidden') {
    await rpc<null>(supabase.rpc('set_recommendation_status', { p_id: id, p_status: status }))
  },

  async deleteRecommendation(id: string) {
    await rpc<null>(supabase.rpc('delete_recommendation', { p_id: id }))
  },

  // --- Просмотры профиля -------------------------------------------------------
  /** Отметить просмотр. Ошибки не мешают смотреть профиль — глушим их. */
  async recordView(username: string) {
    await supabase.rpc('record_profile_view', { p_username: username })
  },

  async myViews(): Promise<ProfileViews> {
    return rpc<ProfileViews>(supabase.rpc('get_my_profile_views'))
  },

  // --- Отзывы о работодателях --------------------------------------------------
  async companyReviews(username: string, offset = 0): Promise<CompanyReviewsResult | null> {
    return rpc<CompanyReviewsResult | null>(
      supabase.rpc('get_company_reviews', { p_username: username, p_limit: 20, p_offset: offset }),
    )
  },

  async writeCompanyReview(companyUsername: string, input: CompanyReviewInput) {
    return rpc<string>(
      supabase.rpc('write_company_review', {
        p_company_username: companyUsername,
        p_relation: input.relation,
        p_position: input.position.trim() || undefined,
        p_rating: input.rating,
        p_title: input.title.trim(),
        p_pros: input.pros.trim(),
        p_cons: input.cons.trim(),
        p_anonymous: input.anonymous,
      }),
    )
  },

  async deleteCompanyReview(id: string) {
    await rpc<null>(supabase.rpc('delete_company_review', { p_id: id }))
  },

  async replyCompanyReview(id: string, reply: string) {
    await rpc<null>(supabase.rpc('reply_company_review', { p_id: id, p_reply: reply.trim() }))
  },
}
