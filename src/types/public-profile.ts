import type { Enums } from './database'

/**
 * Ответ RPC get_profile_stats: только реальные данные платформы.
 * courses_completed — null, если раздел «Сертификаты» скрыт от зрителя.
 */
export type ProfileStats = {
  services: number
  completed_orders: number
  clients: number
  rating: number | null
  reviews: number
  projects: number
  projects_sold: number
  courses_taught: number
  students: number
  courses_completed: number | null
  jobs_open: number
  groups: number
  /** Опубликованные рекомендации от коллег */
  recommendations: number
  /** Отзывы сотрудников о компании и средняя оценка */
  employer_reviews: number
  employer_rating: number | null
}

/** Ответ RPC get_public_profile. Поля отсутствуют, если скрыты настройками приватности. */
export type PublicProfile =
  | { restricted: true; required_level: Enums<'visibility_level'> }
  | {
      restricted: false
      is_owner: boolean
      profile: {
        username: string
        display_name: string | null
        first_name: string | null
        last_name: string | null
        avatar_url: string | null
        /** Путь к своей обложке в бакете avatars; null — показываются волны */
        cover_path: string | null
        account_type: Enums<'account_type'> | null
        country?: string | null
        city?: string | null
        timezone?: string | null
        member_since: string
      }
      social_accounts?: Array<{
        provider: Enums<'social_provider'>
        username: string | null
        display_name: string | null
        profile_url: string | null
        is_verified: boolean
        repos?: Array<{ name: string; html_url: string; description: string | null; language: string | null; stargazers_count: number }>
      }>
      developer?: {
        headline?: string
        short_bio?: string
        about?: string
        languages?: string[]
        specializations?: string[]
        other_specialization?: string
        no_commercial_experience?: boolean
        work_statuses?: string[]
        desired_position?: string
        work_formats?: string[]
        open_to_relocation?: boolean
        available_from?: string
        salary_min?: number
        salary_max?: number
        salary_currency?: string
        links?: Record<string, string>
      }
      skills?: Array<{
        name: string
        category: string
        level: Enums<'skill_level'>
        years_experience: number | null
        wants_to_learn_more: boolean
      }>
      education?: Array<{
        kind: Enums<'education_kind'>
        institution: string
        specialization?: string
        degree_level?: string
        start_date?: string
        end_date?: string
        status: Enums<'education_status'>
        description?: string
        verification_url?: string
      }>
      experience?: Array<{
        experience_type: Enums<'experience_type'>
        company?: string
        position: string
        description?: string
        technologies?: string[]
        start_date: string
        end_date?: string
        is_current: boolean
        achievements?: string
      }>
      portfolio?: Array<{
        id: string
        title: string
        description?: string
        category?: string
        screenshots?: string[]
        video_url?: string
        demo_url?: string
        github_url?: string
        figma_url?: string
        technologies?: string[]
        role?: string
        contribution?: string
        created_on?: string
        status: Enums<'project_status'>
        project_type: Enums<'project_type'>
        ready_for_sale: boolean
      }>
      certificates?: Array<{
        title: string
        issuer?: string
        issue_date?: string
        expiry_date?: string
        credential_id?: string
        credential_url?: string
        file_url?: string
      }>
      achievements?: Array<{
        achievement_type: Enums<'achievement_type'>
        title: string
        description?: string
        achieved_on?: string
        url?: string
      }>
      company?: {
        name?: string
        activity_type?: Enums<'company_activity'>
        short_description?: string
        website?: string
        industry?: string
        company_size?: Enums<'company_size'>
        is_verified?: boolean
        contact_email?: string
        phone?: string
        telegram?: string
        contact_person_name?: string
        contact_person_position?: string
      }
    }
