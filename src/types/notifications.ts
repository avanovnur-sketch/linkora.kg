/** Типы событий — совпадают с check-ограничением таблицы notifications */
export type NotificationType =
  | 'job_application'
  | 'application_status'
  | 'order_new'
  | 'order_status'
  | 'review_new'
  | 'inquiry_new'
  | 'post_comment'
  | 'comment_reply'
  | 'post_reaction'
  | 'answer_accepted'
  | 'follow'
  | 'group_request'
  | 'group_accepted'
  | 'course_request'
  | 'course_access'
  | 'course_completed'
  | 'assignment_submitted'
  | 'assignment_reviewed'
  | 'job_alert'
  | 'job_expiring'
  | 'job_expired'
  | 'skill_endorsed'
  | 'recommendation_new'
  | 'recommendation_published'
  | 'company_review_new'
  | 'company_review_reply'
  | 'verification_request'
  | 'verification_approved'
  | 'verification_rejected'
  | 'billing_order_new'
  | 'billing_order_paid'
  | 'billing_order_rejected'
  | 'security_alert'

/** Снимок данных события: что именно произошло (название, статус и т.д.) */
export type NotificationData = {
  title?: string | null
  status?: string | null
  prev?: string | null
  number?: number | null
  rating?: number | null
  reaction?: string | null
  excerpt?: string | null
  kind?: string | null
  lesson?: string | null
  certificate?: string | null
  /** job_alert: название подписки, по которой пришла вакансия */
  alert?: string | null
  /** job_expiring: когда вакансия закроется */
  expires_at?: string | null
  /** skill_endorsed: подтверждённый навык */
  skill?: string | null
  job_id?: string
  post_id?: string
  listing_id?: string
  course_id?: string
  lesson_id?: string
  slug?: string
}

export type NotificationActor = {
  id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
}

export type AppNotification = {
  id: string
  type: NotificationType
  entity_id: string | null
  data: NotificationData
  read_at: string | null
  created_at: string
  actor: NotificationActor | null
}
