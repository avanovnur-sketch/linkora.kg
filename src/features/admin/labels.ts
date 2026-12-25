import { ROUTES } from '@/constants/routes'
import type { AdminReport } from '@/types/admin'
import type { ReportTarget } from '@/types/messenger'
import { INTL_LOCALE } from '@/i18n/locale'

export const TARGET_LABEL: Record<ReportTarget, string> = {
  post: 'Публикация',
  comment: 'Комментарий',
  group: 'Группа',
  company_review: 'Отзыв о работодателе',
  recommendation: 'Рекомендация',
  message: 'Сообщение в чате',
  chat: 'Чат',
  user: 'Пользователь',
}

export const ACCOUNT_TYPE_LABEL = { developer: 'Специалист', company: 'Компания' } as const

/** Действия в журнале */
export const ACTION_LABEL: Record<string, string> = {
  report_resolved: 'Жалоба принята',
  report_resolved_hidden: 'Жалоба принята, содержимое скрыто',
  report_dismissed: 'Жалоба отклонена',
  content_restored: 'Содержимое возвращено',
  role_granted: 'Выдана роль',
  role_revoked: 'Снята роль',
  verification_approved: 'Компания подтверждена по заявке',
  verification_rejected: 'Заявка компании отклонена',
  company_verified: 'Отметка «Подтверждена» поставлена',
  company_unverified: 'Отметка «Подтверждена» снята',
  review_hidden: 'Отзыв о работодателе скрыт',
  review_published: 'Отзыв о работодателе возвращён',
  billing_product_updated: 'Изменена платная услуга',
  billing_instructions_updated: 'Изменены реквизиты для оплаты',
  billing_order_paid: 'Оплата подтверждена, вакансия закреплена',
  billing_order_rejected: 'Заявка на оплату отклонена',
}

export const ROLE_LABEL = { moderator: 'Модератор', admin: 'Администратор' } as const

/** Куда ведёт «Открыть» у жалобы. null — смотреть негде (личный чат) */
export function reportHref(r: AdminReport): string | null {
  const l = r.link
  if (l.post_id) return ROUTES.communityPost(l.post_id)
  if (l.group_slug) return ROUTES.communityGroup(l.group_slug)
  if (l.username) return `${ROUTES.publicProfile(l.username)}${l.tab ? `?tab=${l.tab}` : ''}`
  return null
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(INTL_LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
