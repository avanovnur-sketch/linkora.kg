// Типы схемы Supabase (public).
// Сгенерированы через Supabase `generate_typescript_types` и дополнены RPC-функциями.
// Перегенерировать: npx supabase gen types typescript --project-id <ref> > src/types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Timestamps = { created_at: string; updated_at: string }

type Enums_ = {
  account_type: 'developer' | 'company'
  achievement_type: 'diploma' | 'hackathon' | 'competition' | 'award' | 'open_source' | 'professional' | 'other'
  app_role: 'user' | 'developer' | 'company' | 'moderator' | 'admin'
  company_activity:
    | 'it_company'
    | 'startup'
    | 'cafe_restaurant'
    | 'shop'
    | 'online_shop'
    | 'education'
    | 'medicine'
    | 'manufacturing'
    | 'entrepreneurship'
    | 'private_client'
    | 'other'
  company_size: 'solo' | 's2_10' | 's11_50' | 's51_200' | 's201_1000' | 's1000_plus'
  education_kind: 'higher' | 'college' | 'school' | 'online_course' | 'it_school' | 'other'
  education_status: 'studying' | 'completed' | 'paused' | 'dropped'
  experience_type: 'commercial' | 'freelance' | 'internship' | 'educational' | 'personal' | 'open_source'
  project_status: 'idea' | 'in_progress' | 'completed' | 'maintained' | 'archived'
  project_type: 'personal' | 'educational' | 'commercial' | 'team' | 'open_source'
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'expert'
  social_provider: 'google' | 'github' | 'gitlab' | 'telegram' | 'figma' | 'linkedin' | 'behance' | 'dribbble'
  theme_preference: 'light' | 'dark' | 'system'
  visibility_level: 'public' | 'registered' | 'verified_companies' | 'private'
  job_status: 'draft' | 'published' | 'closed'
  employment_type: 'full_time' | 'part_time' | 'contract' | 'internship' | 'freelance'
  experience_level: 'no_experience' | 'junior' | 'middle' | 'senior' | 'lead'
  application_status: 'new' | 'viewed' | 'interview' | 'offer' | 'hired' | 'rejected' | 'withdrawn'
  listing_status: 'draft' | 'published' | 'sold' | 'archived'
  listing_license: 'personal' | 'commercial' | 'extended' | 'exclusive' | 'open_source'
  service_kind: 'service' | 'product'
  service_price_type: 'fixed' | 'from' | 'hourly'
  order_status: 'pending' | 'in_progress' | 'delivered' | 'completed' | 'cancelled'
}

/** Описание таблицы: Row — то, что читаем; Insert — обязательные поля + опциональные. */
type Table<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: []
}

export type ProfileRow = {
  id: string
  first_name: string | null
  last_name: string | null
  display_name: string | null
  username: string | null
  avatar_url: string | null
  account_type: Enums_['account_type'] | null
  onboarding_completed: boolean
  country: string | null
  city: string | null
  timezone: string | null
} & Timestamps

export type UserRoleRow = {
  id: string
  user_id: string
  role: Enums_['app_role']
  granted_by: string | null
} & Timestamps

export type DeveloperProfileRow = {
  user_id: string
  headline: string | null
  short_bio: string | null
  about: string | null
  languages: string[]
  specializations: string[]
  other_specialization: string | null
  no_commercial_experience: boolean
  work_statuses: string[]
  desired_position: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string
  work_formats: string[]
  open_to_relocation: boolean
  available_from: string | null
  links: Json
  current_step: number
  completed_steps: number[]
} & Timestamps

export type CompanyProfileRow = {
  user_id: string
  name: string | null
  activity_type: Enums_['company_activity'] | null
  short_description: string | null
  website: string | null
  contact_email: string | null
  phone: string | null
  telegram: string | null
  contact_person_name: string | null
  contact_person_position: string | null
  company_size: Enums_['company_size'] | null
  industry: string | null
  is_verified: boolean
  verified_at: string | null
} & Timestamps

export type SkillRow = {
  id: string
  name: string
  slug: string
  category: string
  is_system: boolean
  created_by: string | null
} & Timestamps

export type DeveloperSkillRow = {
  id: string
  user_id: string
  skill_id: string
  level: Enums_['skill_level']
  years_experience: number | null
  wants_to_learn_more: boolean
} & Timestamps

export type EducationRow = {
  id: string
  user_id: string
  kind: Enums_['education_kind']
  institution: string
  specialization: string | null
  degree_level: string | null
  start_date: string | null
  end_date: string | null
  status: Enums_['education_status']
  description: string | null
  verification_url: string | null
  sort_order: number
} & Timestamps

export type WorkExperienceRow = {
  id: string
  user_id: string
  experience_type: Enums_['experience_type']
  company: string | null
  position: string
  description: string | null
  technologies: string[]
  start_date: string
  end_date: string | null
  is_current: boolean
  achievements: string | null
  sort_order: number
} & Timestamps

export type PortfolioProjectRow = {
  id: string
  user_id: string
  title: string
  description: string | null
  category: string | null
  screenshots: string[]
  video_url: string | null
  demo_url: string | null
  github_url: string | null
  figma_url: string | null
  technologies: string[]
  role: string | null
  contribution: string | null
  created_on: string | null
  status: Enums_['project_status']
  project_type: Enums_['project_type']
  ready_for_sale: boolean
  sort_order: number
} & Timestamps

export type CertificateRow = {
  id: string
  user_id: string
  title: string
  issuer: string | null
  issue_date: string | null
  expiry_date: string | null
  credential_id: string | null
  credential_url: string | null
  file_url: string | null
} & Timestamps

export type AchievementRow = {
  id: string
  user_id: string
  achievement_type: Enums_['achievement_type']
  title: string
  description: string | null
  achieved_on: string | null
  url: string | null
} & Timestamps

export type SocialAccountRow = {
  id: string
  user_id: string
  provider: Enums_['social_provider']
  connection_type: 'oauth' | 'manual'
  external_id: string | null
  username: string | null
  display_name: string | null
  profile_url: string | null
  avatar_url: string | null
  scopes: string[]
  data: Json
  is_verified: boolean
  show_on_profile: boolean
  last_synced_at: string | null
} & Timestamps

export type ProfileVisibilityRow = {
  user_id: string
  profile_level: Enums_['visibility_level']
  field_levels: Json
} & Timestamps

export type UserPreferencesRow = {
  user_id: string
  theme: Enums_['theme_preference']
  locale: string
  email_notifications: boolean
  marketing_emails: boolean
  /** Смотреть чужие профили анонимно: просмотр считается, имя не показывается */
  browse_anonymously: boolean
} & Timestamps

export type JobRow = {
  id: string
  company_id: string
  title: string
  description: string
  responsibilities: string | null
  requirements: string | null
  conditions: string | null
  specialization: string | null
  employment_type: Enums_['employment_type']
  experience_level: Enums_['experience_level']
  work_format: 'remote' | 'office' | 'hybrid'
  country: string | null
  city: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string
  skills: string[]
  status: Enums_['job_status']
  published_at: string | null
  closed_at: string | null
  applications_count: number
  /** Когда вакансия закроется по сроку (30 дней с публикации или продления) */
  expires_at: string | null
  /** Когда вакансию последний раз поднимали наверх списка */
  bumped_at: string | null
  expiry_warned_at: string | null
  /** До какого момента вакансия закреплена первой в каталоге (меняет только подтверждённая оплата) */
  featured_until: string | null
  search: unknown
} & Timestamps

/** Подписка на вакансии: сохранённые фильтры каталога */
export type JobAlertRow = {
  id: string
  user_id: string
  title: string
  filters: Json
  is_active: boolean
  last_notified_at: string | null
} & Timestamps

export type JobApplicationRow = {
  id: string
  job_id: string
  applicant_id: string
  cover_letter: string | null
  contact: string | null
  applicant_name: string
  applicant_username: string | null
  applicant_avatar_url: string | null
  applicant_headline: string | null
  status: Enums_['application_status']
  employer_message: string | null
  interview_at: string | null
  interview_details: string | null
  status_changed_at: string
} & Timestamps

export type JobFavoriteRow = {
  user_id: string
  job_id: string
  created_at: string
}

type SearchJobsArgs = {
  p_query?: string
  p_specializations?: string[]
  p_employment?: Enums_['employment_type'][]
  p_experience?: Enums_['experience_level'][]
  p_formats?: string[]
  p_city?: string
  p_salary_from?: number
  p_currency?: string
  p_skills?: string[]
  p_company_username?: string
  p_favorites_only?: boolean
  p_sort?: 'new' | 'salary'
  p_limit?: number
  p_offset?: number
}

export type ProjectListingRow = {
  id: string
  seller_id: string
  portfolio_project_id: string | null
  title: string
  summary: string
  description: string
  category: string
  technologies: string[]
  screenshots: string[]
  demo_url: string | null
  video_url: string | null
  price: number | null
  currency: string
  price_negotiable: boolean
  license: Enums_['listing_license']
  includes_source: boolean
  includes_design: boolean
  includes_docs: boolean
  includes_deploy: boolean
  support_days: number
  transfer_terms: string | null
  status: Enums_['listing_status']
  published_at: string | null
  search: unknown
} & Timestamps

export type ProjectFavoriteRow = {
  user_id: string
  listing_id: string
  created_at: string
}

type SearchProjectsArgs = {
  p_query?: string
  p_categories?: string[]
  p_technologies?: string[]
  p_licenses?: Enums_['listing_license'][]
  p_price_max?: number
  p_currency?: string
  p_seller_username?: string
  p_favorites_only?: boolean
  p_sort?: 'new' | 'price_asc' | 'price_desc'
  p_limit?: number
  p_offset?: number
}

export type ServiceOfferRow = {
  id: string
  seller_id: string
  kind: Enums_['service_kind']
  title: string
  summary: string
  description: string
  category: string
  tags: string[]
  images: string[]
  price: number
  currency: string
  price_type: Enums_['service_price_type']
  delivery_days: number
  revisions: number
  requirements_hint: string | null
  status: Enums_['listing_status']
  published_at: string | null
  search: unknown
} & Timestamps

export type ServiceFavoriteRow = {
  user_id: string
  offer_id: string
  created_at: string
}

export type ServiceCartItemRow = {
  user_id: string
  offer_id: string
  quantity: number
  created_at: string
}

type SearchServicesArgs = {
  p_query?: string
  p_kind?: Enums_['service_kind']
  p_categories?: string[]
  p_price_max?: number
  p_currency?: string
  p_delivery_max?: number
  p_rating_min?: number
  p_seller_username?: string
  p_favorites_only?: boolean
  p_sort?: 'new' | 'popular' | 'rating' | 'price_asc' | 'price_desc'
  p_limit?: number
  p_offset?: number
}

export type CourseRow = {
  id: string
  author_id: string
  title: string
  summary: string
  description: string
  direction: string
  level: 'beginner' | 'intermediate' | 'advanced'
  format: 'online' | 'offline' | 'hybrid'
  city: string | null
  schedule: string | null
  language: string
  cover_url: string | null
  what_you_learn: string[]
  requirements: string | null
  duration_hours: number | null
  price: number
  currency: string
  status: Enums_['listing_status']
  published_at: string | null
  search: unknown
} & Timestamps

export type CourseModuleRow = {
  id: string
  course_id: string
  position: number
  title: string
  created_at: string
}

export type LessonKind = 'text' | 'video' | 'quiz' | 'assignment'

/** Вопрос теста в том виде, в каком его хранит автор (с правильными ответами) */
export type QuizQuestion = { q: string; options: string[]; correct: number[] }

export type CourseLessonRow = {
  id: string
  course_id: string
  module_id: string
  position: number
  title: string
  kind: LessonKind
  content: string | null
  video_url: string | null
  duration_minutes: number | null
  is_preview: boolean
  quiz: QuizQuestion[] | null
} & Timestamps

type SearchCoursesArgs = {
  p_query?: string
  p_directions?: string[]
  p_levels?: string[]
  p_formats?: string[]
  p_free_only?: boolean
  p_author_username?: string
  p_sort?: 'new' | 'popular' | 'price_asc'
  p_limit?: number
  p_offset?: number
}

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.1' }
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>
      user_roles: Table<UserRoleRow, 'user_id' | 'role'>
      developer_profiles: Table<DeveloperProfileRow, 'user_id'>
      company_profiles: Table<CompanyProfileRow, 'user_id'>
      skills: Table<SkillRow, 'name' | 'slug'>
      developer_skills: Table<DeveloperSkillRow, 'user_id' | 'skill_id'>
      education: Table<EducationRow, 'user_id' | 'institution'>
      work_experience: Table<WorkExperienceRow, 'user_id' | 'position' | 'start_date'>
      portfolio_projects: Table<PortfolioProjectRow, 'user_id' | 'title'>
      certificates: Table<CertificateRow, 'user_id' | 'title'>
      achievements: Table<AchievementRow, 'user_id' | 'title'>
      social_accounts: Table<SocialAccountRow, 'user_id' | 'provider'>
      profile_visibility: Table<ProfileVisibilityRow, 'user_id'>
      user_preferences: Table<UserPreferencesRow, 'user_id'>
      jobs: Table<JobRow, 'company_id' | 'title' | 'description'>
      job_applications: Table<JobApplicationRow, 'job_id' | 'applicant_id' | 'applicant_name'>
      job_favorites: Table<JobFavoriteRow, 'user_id' | 'job_id'>
      job_alerts: Table<JobAlertRow, 'user_id' | 'title'>
      project_listings: Table<ProjectListingRow, 'seller_id' | 'title' | 'summary' | 'description' | 'category'>
      project_favorites: Table<ProjectFavoriteRow, 'user_id' | 'listing_id'>
      service_offers: Table<ServiceOfferRow, 'seller_id' | 'title' | 'summary' | 'description' | 'category' | 'price'>
      service_favorites: Table<ServiceFavoriteRow, 'user_id' | 'offer_id'>
      service_cart_items: Table<ServiceCartItemRow, 'user_id' | 'offer_id'>
      courses: Table<CourseRow, 'author_id' | 'title' | 'summary' | 'description' | 'direction'>
      course_modules: Table<CourseModuleRow, 'course_id' | 'title'>
      course_lessons: Table<CourseLessonRow, 'course_id' | 'module_id' | 'title'>
    }
    Views: { [_ in never]: never }
    Functions: {
      choose_account_type: { Args: { p_type: Enums_['account_type'] }; Returns: undefined }
      complete_onboarding: { Args: never; Returns: Json }
      get_onboarding_missing_fields: { Args: never; Returns: string[] }
      get_or_create_skill: { Args: { p_name: string; p_category?: string }; Returns: SkillRow }
      is_username_available: { Args: { p_username: string }; Returns: boolean }
      get_public_profile: { Args: { p_username: string }; Returns: Json }
      delete_my_account: { Args: never; Returns: undefined }
      has_role: { Args: { p_role: Enums_['app_role']; p_user_id: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      search_jobs: { Args: SearchJobsArgs; Returns: Json }
      search_people: {
        Args: {
          p_type: Enums_['account_type']
          p_query?: string
          p_specializations?: string[]
          p_skills?: string[]
          p_work_statuses?: string[]
          p_work_formats?: string[]
          p_activities?: Enums_['company_activity'][]
          p_city?: string
          p_verified_only?: boolean
          p_sort?: 'new' | 'name'
          p_limit?: number
          p_offset?: number
        }
        Returns: Json
      }
      get_job: { Args: { p_job_id: string }; Returns: Json }
      apply_to_job: { Args: { p_job_id: string; p_cover_letter?: string; p_contact?: string }; Returns: string }
      withdraw_application: { Args: { p_application_id: string }; Returns: undefined }
      extend_job: { Args: { p_job_id: string }; Returns: string }
      // Профиль: подтверждения, рекомендации, просмотры, отзывы о работодателях
      get_profile_endorsements: { Args: { p_username: string }; Returns: Json }
      endorse_skill: { Args: { p_username: string; p_skill: string; p_on?: boolean }; Returns: number }
      get_profile_recommendations: { Args: { p_username: string }; Returns: Json }
      write_recommendation: { Args: { p_username: string; p_relationship: string; p_body: string }; Returns: string }
      set_recommendation_status: { Args: { p_id: string; p_status: string }; Returns: undefined }
      delete_recommendation: { Args: { p_id: string }; Returns: undefined }
      record_profile_view: { Args: { p_username: string }; Returns: undefined }
      get_my_profile_views: { Args: never; Returns: Json }
      get_company_reviews: { Args: { p_username: string; p_limit?: number; p_offset?: number }; Returns: Json }
      write_company_review: {
        Args: {
          p_company_username: string
          p_relation: string
          p_position?: string
          p_rating: number
          p_title: string
          p_pros: string
          p_cons: string
          p_anonymous?: boolean
        }
        Returns: string
      }
      delete_company_review: { Args: { p_id: string }; Returns: undefined }
      reply_company_review: { Args: { p_id: string; p_reply: string }; Returns: undefined }
      moderate_company_review: { Args: { p_id: string; p_status: string }; Returns: undefined }
      // Админ-панель и проверка компаний (права проверяются в функциях)
      admin_overview: { Args: never; Returns: Json }
      admin_list_reports: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: Json }
      admin_resolve_report: { Args: { p_id: string; p_status: string; p_hide?: boolean }; Returns: number }
      admin_restore_content: { Args: { p_type: string; p_id: string }; Returns: undefined }
      admin_list_users: { Args: { p_search?: string; p_type?: string; p_limit?: number; p_offset?: number }; Returns: Json }
      admin_set_role: { Args: { p_user_id: string; p_role: string; p_on: boolean }; Returns: undefined }
      admin_list_verifications: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: Json }
      admin_decide_verification: { Args: { p_id: string; p_approve: boolean; p_note?: string }; Returns: undefined }
      admin_set_company_verified: { Args: { p_company_id: string; p_on: boolean }; Returns: undefined }
      admin_list_company_reviews: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: Json }
      admin_list_actions: { Args: { p_limit?: number; p_offset?: number }; Returns: Json }
      request_company_verification: { Args: { p_message: string; p_links?: string[] }; Returns: string }
      get_my_verification_request: { Args: never; Returns: Json }
      // Платное продвижение вакансий (оплата по реквизитам, подтверждает администратор)
      get_billing_catalog: { Args: never; Returns: Json }
      create_billing_order: { Args: { p_product_code: string; p_job_id: string }; Returns: string }
      submit_billing_payment: { Args: { p_order_id: string; p_note: string }; Returns: undefined }
      cancel_billing_order: { Args: { p_order_id: string }; Returns: undefined }
      get_my_billing_orders: { Args: never; Returns: Json }
      admin_get_billing_settings: { Args: never; Returns: Json }
      admin_update_billing_product: { Args: { p_code: string; p_price?: number; p_active: boolean }; Returns: undefined }
      admin_set_billing_instructions: { Args: { p_text: string }; Returns: undefined }
      admin_list_billing_orders: { Args: { p_status?: string; p_limit?: number; p_offset?: number }; Returns: Json }
      admin_confirm_billing_order: { Args: { p_id: string }; Returns: string }
      admin_reject_billing_order: { Args: { p_id: string; p_note: string }; Returns: undefined }
      bump_job: { Args: { p_job_id: string }; Returns: string }
      set_application_status: {
        Args: {
          p_application_id: string
          p_status: Enums_['application_status']
          p_message?: string
          p_interview_at?: string
          p_interview_details?: string
        }
        Returns: undefined
      }
      get_my_applications: { Args: never; Returns: Json }
      search_projects: { Args: SearchProjectsArgs; Returns: Json }
      get_project: { Args: { p_listing_id: string }; Returns: Json }
      contact_seller: { Args: { p_listing_id: string; p_body: string; p_offer_price?: number }; Returns: string }
      send_inquiry_message: { Args: { p_inquiry_id: string; p_body: string; p_offer_price?: number }; Returns: string }
      get_my_inquiries: { Args: never; Returns: Json }
      open_inquiry: { Args: { p_inquiry_id: string }; Returns: Json }
      search_services: { Args: SearchServicesArgs; Returns: Json }
      get_service: { Args: { p_offer_id: string }; Returns: Json }
      get_service_seller: { Args: { p_username: string }; Returns: Json }
      get_profile_stats: { Args: { p_username: string }; Returns: Json }
      set_profile_cover: { Args: { p_path: string | null }; Returns: Json }
      list_notifications: {
        Args: { p_before?: string; p_before_id?: string; p_limit?: number; p_unread_only?: boolean }
        Returns: Json
      }
      unread_notifications_count: { Args: never; Returns: number }
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number }
      get_cart: { Args: never; Returns: Json }
      checkout_cart: { Args: { p_requirements?: Json }; Returns: Json }
      send_order_message: { Args: { p_order_id: string; p_body: string }; Returns: undefined }
      order_action: { Args: { p_order_id: string; p_action: string; p_note?: string; p_total?: number }; Returns: undefined }
      get_my_orders: { Args: never; Returns: Json }
      open_order: { Args: { p_order_id: string }; Returns: Json }
      leave_review: { Args: { p_order_id: string; p_rating: number; p_body?: string }; Returns: string }
      reply_review: { Args: { p_review_id: string; p_body: string }; Returns: undefined }
      search_courses: { Args: SearchCoursesArgs; Returns: Json }
      get_course: { Args: { p_course_id: string }; Returns: Json }
      enroll_course: { Args: { p_course_id: string; p_message?: string }; Returns: string }
      cancel_enrollment: { Args: { p_course_id: string }; Returns: undefined }
      decide_enrollment: { Args: { p_enrollment_id: string; p_approve: boolean; p_note?: string }; Returns: undefined }
      get_lesson: { Args: { p_lesson_id: string }; Returns: Json }
      complete_lesson: { Args: { p_lesson_id: string }; Returns: Json }
      submit_quiz: { Args: { p_lesson_id: string; p_answers: Json }; Returns: Json }
      submit_assignment: { Args: { p_lesson_id: string; p_body?: string; p_link?: string }; Returns: undefined }
      review_submission: { Args: { p_submission_id: string; p_accept: boolean; p_feedback?: string }; Returns: undefined }
      get_my_learning: { Args: never; Returns: Json }
      get_teaching_courses: { Args: never; Returns: Json }
      get_course_students: { Args: { p_course_id: string }; Returns: Json }
      get_certificate: { Args: { p_number: string }; Returns: Json }
      // Мессенджер
      get_or_create_direct_chat: { Args: { p_username: string }; Returns: string }
      create_group_chat: { Args: { p_title: string; p_usernames?: string[]; p_description?: string }; Returns: string }
      get_my_chats: { Args: never; Returns: Json }
      get_chat: { Args: { p_chat_id: string }; Returns: Json }
      get_messages: { Args: { p_chat_id: string; p_before?: string; p_limit?: number }; Returns: Json }
      send_message: {
        Args: { p_chat_id: string; p_body?: string; p_reply_to?: string; p_attachment?: Json }
        Returns: Json
      }
      edit_message: { Args: { p_message_id: string; p_body: string }; Returns: Json }
      delete_message: { Args: { p_message_id: string }; Returns: string | null }
      toggle_reaction: { Args: { p_message_id: string; p_emoji: string }; Returns: Json }
      pin_message: { Args: { p_message_id: string; p_pinned: boolean }; Returns: undefined }
      mark_chat_read: { Args: { p_chat_id: string }; Returns: undefined }
      get_unread_total: { Args: never; Returns: number }
      update_chat_settings: {
        Args: { p_chat_id: string; p_muted?: boolean; p_pinned?: boolean; p_archived?: boolean }
        Returns: undefined
      }
      update_group_chat: { Args: { p_chat_id: string; p_title: string; p_description?: string }; Returns: undefined }
      add_chat_members: { Args: { p_chat_id: string; p_usernames: string[] }; Returns: number }
      remove_chat_member: { Args: { p_chat_id: string; p_user_id: string }; Returns: undefined }
      leave_chat: { Args: { p_chat_id: string }; Returns: undefined }
      set_member_role: { Args: { p_chat_id: string; p_user_id: string; p_role: string }; Returns: undefined }
      block_user: { Args: { p_user_id: string }; Returns: undefined }
      unblock_user: { Args: { p_user_id: string }; Returns: undefined }
      get_my_blocks: { Args: never; Returns: Json }
      report_content: {
        Args: { p_target_type: string; p_target_id: string; p_reason: string; p_details?: string }
        Returns: undefined
      }
      // Сообщество
      save_post: { Args: { p_post_id?: string; p_data: Json }; Returns: Json }
      delete_post: { Args: { p_post_id: string }; Returns: string[] }
      get_feed: {
        Args: { p_tab?: string; p_kind?: string; p_tag?: string; p_before?: string; p_offset?: number; p_limit?: number }
        Returns: Json
      }
      get_post: { Args: { p_post_id: string }; Returns: Json }
      get_user_posts: { Args: { p_username: string; p_before?: string; p_limit?: number }; Returns: Json }
      get_bookmarks: { Args: { p_before?: string; p_limit?: number }; Returns: Json }
      get_events: { Args: { p_scope?: string; p_type?: string; p_offset?: number; p_limit?: number }; Returns: Json }
      get_popular_tags: { Args: { p_limit?: number }; Returns: Json }
      toggle_post_reaction: { Args: { p_post_id: string; p_reaction: string }; Returns: Json }
      toggle_bookmark: { Args: { p_post_id: string }; Returns: Json }
      vote_poll: { Args: { p_post_id: string; p_option: number }; Returns: Json }
      toggle_event_going: { Args: { p_post_id: string }; Returns: Json }
      get_comments: { Args: { p_post_id: string }; Returns: Json }
      add_comment: { Args: { p_post_id: string; p_body: string; p_parent_id?: string }; Returns: Json }
      edit_comment: { Args: { p_comment_id: string; p_body: string }; Returns: Json }
      delete_comment: { Args: { p_comment_id: string }; Returns: undefined }
      toggle_comment_like: { Args: { p_comment_id: string }; Returns: Json }
      accept_answer: { Args: { p_post_id: string; p_comment_id?: string | null }; Returns: Json }
      follow_user: { Args: { p_user_id: string; p_follow: boolean }; Returns: Json }
      get_follow_stats: { Args: { p_username: string }; Returns: Json }
      get_follow_list: { Args: { p_username: string; p_kind?: string; p_offset?: number; p_limit?: number }; Returns: Json }
      // Группы сообщества
      save_group: { Args: { p_group_id?: string; p_data: Json }; Returns: Json }
      delete_group: { Args: { p_group_id: string }; Returns: string[] }
      get_groups: { Args: { p_scope?: string; p_search?: string; p_offset?: number; p_limit?: number }; Returns: Json }
      get_group: { Args: { p_slug: string }; Returns: Json }
      get_group_feed: { Args: { p_group_id: string; p_kind?: string; p_before?: string; p_limit?: number }; Returns: Json }
      join_group: { Args: { p_group_id: string }; Returns: Json }
      leave_group: { Args: { p_group_id: string }; Returns: Json }
      get_group_members: { Args: { p_group_id: string; p_status?: string; p_offset?: number; p_limit?: number }; Returns: Json }
      manage_group_member: { Args: { p_group_id: string; p_user_id: string; p_action: string }; Returns: Json }
    }
    Enums: Enums_
    CompositeTypes: { [_ in never]: never }
  }
}

export type Enums<K extends keyof Enums_> = Enums_[K]
