import {
  Award,
  BadgeCheck,
  BellRing,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  MessageCircle,
  Pin,
  Quote,
  Reply,
  ShieldCheck,
  ShieldX,
  ShoppingBag,
  Smile,
  Star,
  ThumbsUp,
  UserPlus,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { REACTION_EMOJI } from '@/constants/community'
import { APPLICATION_STATUS_FOR_APPLICANT } from '@/constants/jobs'
import { ROUTES } from '@/constants/routes'
import type { ReactionKey } from '@/types/community'
import type { Enums } from '@/types/database'
import type { AppNotification } from '@/types/notifications'

export type NotificationView = {
  /** Текст события без имени автора (имя показывается отдельно) */
  text: string
  /** Фрагмент комментария и т.п. */
  excerpt?: string | null
  href: string | null
  icon: LucideIcon
}

const q = (s: string | null | undefined) => (s ? `«${s}»` : '')
const order = (n: number | null | undefined) => (n ? `№${n}` : '')

/**
 * Превращает уведомление в текст, ссылку и значок. Формулировки — без рода.
 * myUsername — для ссылок на собственный профиль (подтверждения, рекомендации, отзывы о компании).
 */
export function describeNotification(n: AppNotification, myUsername?: string | null): NotificationView {
  const d = n.data
  const title = q(d.title)
  const myProfile = (tab?: string) => (myUsername ? `${ROUTES.publicProfile(myUsername)}${tab ? `?tab=${tab}` : ''}` : null)
  const actorProfile = (tab?: string) =>
    n.actor?.username ? `${ROUTES.publicProfile(n.actor.username)}${tab ? `?tab=${tab}` : ''}` : null
  const stars = (r: number | null | undefined) => '★'.repeat(Math.max(0, Math.min(5, r ?? 0)))
  switch (n.type) {
    case 'skill_endorsed':
      return { text: `подтверждает ваш навык ${q(d.skill)}`, href: myProfile(), icon: ThumbsUp }
    case 'recommendation_new':
      return { text: 'пишет вам рекомендацию — проверьте и опубликуйте её', href: myProfile('recommendations'), icon: Quote }
    case 'recommendation_published':
      return { text: 'публикует вашу рекомендацию в своём профиле', href: actorProfile('recommendations'), icon: Quote }
    case 'company_review_new':
      return {
        // Анонимный отзыв приходит без автора — тогда фраза начинается с большой буквы
        text: `${n.actor ? 'оставляет отзыв о компании' : 'Новый отзыв о компании'} ${stars(d.rating)}`,
        excerpt: d.title,
        href: myProfile('employer-reviews'),
        icon: Building2,
      }
    case 'company_review_reply':
      return { text: `Компания ответила на ваш отзыв ${title}`, href: actorProfile('employer-reviews'), icon: Building2 }
    case 'verification_request':
      return { text: `Заявка на проверку компании ${title}`, href: ROUTES.adminCompanies, icon: ShieldCheck }
    case 'verification_approved':
      return { text: 'Компания подтверждена — отметка уже видна в профиле и вакансиях', href: ROUTES.companyProfile, icon: BadgeCheck }
    case 'verification_rejected':
      return { text: 'Заявка на проверку компании отклонена', excerpt: d.excerpt, href: ROUTES.companyProfile, icon: ShieldX }
    case 'billing_order_new':
      return { text: `сообщает об оплате заявки ${order(d.number)}: ${d.title ?? ''}`, excerpt: d.excerpt, href: ROUTES.adminBilling, icon: Wallet }
    case 'billing_order_paid':
      return {
        text: `Оплата заявки ${order(d.number)} подтверждена — вакансия ${q(d.excerpt)} закреплена`,
        href: d.job_id ? ROUTES.jobDetail(d.job_id) : ROUTES.jobsPromotion,
        icon: Pin,
      }
    case 'security_alert':
      return {
        text:
          d.kind === 'mfa_enabled'
            ? 'Двухфакторная защита включена'
            : d.kind === 'mfa_disabled'
              ? 'Двухфакторная защита отключена. Если это были не вы, смените пароль'
              : 'Вход с нового устройства. Если это были не вы, смените пароль',
        excerpt: d.kind === 'new_device' ? d.excerpt : null,
        href: ROUTES.dashboardSecurity,
        icon: d.kind === 'mfa_enabled' ? ShieldCheck : ShieldX,
      }
    case 'billing_order_rejected':
      return { text: `Заявка на оплату ${order(d.number)} отклонена`, excerpt: d.excerpt, href: ROUTES.jobsPromotion, icon: Wallet }
    case 'job_application':
      return { text: `Новый отклик на вакансию ${title}`, href: ROUTES.jobsCandidates, icon: Briefcase }
    case 'application_status': {
      if (d.status === 'withdrawn') return { text: `Отклик на вакансию ${title} отозван`, href: ROUTES.jobsCandidates, icon: Briefcase }
      const label = APPLICATION_STATUS_FOR_APPLICANT[d.status as Enums<'application_status'>] ?? 'Статус отклика изменён'
      return { text: `${label} — вакансия ${title}`, href: ROUTES.jobsApplications, icon: Briefcase }
    }
    case 'job_alert':
      return {
        text: `Новая вакансия по подписке ${q(d.alert)}: ${title}`,
        href: n.entity_id ? ROUTES.jobDetail(n.entity_id) : ROUTES.jobsAlerts,
        icon: BellRing,
      }
    case 'job_expiring':
      return { text: `Вакансия ${title} закроется через 3 дня — продлите её, если поиск ещё идёт`, href: ROUTES.jobsMy, icon: Clock }
    case 'job_expired':
      return { text: `Вакансия ${title} закрыта: прошло 30 дней. Её можно опубликовать снова`, href: ROUTES.jobsMy, icon: Clock }
    case 'order_new':
      return { text: `Новый заказ ${order(d.number)} ${title}`, href: n.entity_id && ROUTES.serviceOrder(n.entity_id), icon: ShoppingBag }
    case 'order_status': {
      const no = order(d.number)
      const text =
        d.status === 'in_progress' && d.prev === 'delivered'
          ? `Заказ ${no} отправлен на доработку`
          : d.status === 'in_progress'
            ? `Заказ ${no} принят в работу`
            : d.status === 'delivered'
              ? `Работа по заказу ${no} сдана — проверьте результат`
              : d.status === 'completed'
                ? `Заказ ${no} завершён`
                : d.status === 'cancelled'
                  ? `Заказ ${no} отменён`
                  : `Статус заказа ${no} изменён`
      return { text, excerpt: d.title, href: n.entity_id && ROUTES.serviceOrder(n.entity_id), icon: ShoppingBag }
    }
    case 'review_new':
      return {
        text: `Новый отзыв ${'★'.repeat(Math.max(0, Math.min(5, d.rating ?? 0)))} по заказу ${order(d.number)}`,
        excerpt: d.title,
        href: n.entity_id && ROUTES.serviceOrder(n.entity_id),
        icon: Star,
      }
    case 'inquiry_new':
      return { text: `Новая заявка на проект ${title}`, href: n.entity_id && ROUTES.projectInquiry(n.entity_id), icon: Layers }
    case 'post_comment':
      return {
        text: d.kind === 'question' ? `Новый ответ на вопрос ${title}` : `Новый комментарий к публикации ${title}`,
        excerpt: d.excerpt,
        href: d.post_id ? ROUTES.communityPost(d.post_id) : null,
        icon: MessageCircle,
      }
    case 'comment_reply':
      return {
        text: `Ответ на ваш комментарий — ${title}`,
        excerpt: d.excerpt,
        href: d.post_id ? ROUTES.communityPost(d.post_id) : null,
        icon: Reply,
      }
    case 'post_reaction': {
      const emoji = REACTION_EMOJI[d.reaction as ReactionKey] ?? ''
      return { text: `Реакция ${emoji} на вашу публикацию ${title}`, href: d.post_id ? ROUTES.communityPost(d.post_id) : null, icon: Smile }
    }
    case 'answer_accepted':
      return { text: `Ваш ответ отмечен лучшим — ${title}`, href: d.post_id ? ROUTES.communityPost(d.post_id) : null, icon: CheckCircle2 }
    case 'follow':
      return { text: 'Новый подписчик', href: n.actor?.username ? ROUTES.publicProfile(n.actor.username) : null, icon: UserPlus }
    case 'group_request':
      return { text: `Заявка на вступление в группу ${title}`, href: d.slug ? `${ROUTES.communityGroup(d.slug)}?tab=requests` : null, icon: UsersRound }
    case 'group_accepted':
      return { text: `Вас приняли в группу ${title}`, href: d.slug ? ROUTES.communityGroup(d.slug) : null, icon: UsersRound }
    case 'course_request':
      return { text: `Заявка на курс ${title}`, href: d.course_id ? `${ROUTES.courseStudents(d.course_id)}?tab=requests` : null, icon: GraduationCap }
    case 'course_access':
      return d.status === 'rejected'
        ? { text: `Заявка на курс ${title} отклонена`, href: d.course_id ? ROUTES.courseDetail(d.course_id) : null, icon: GraduationCap }
        : { text: `Доступ к курсу ${title} открыт`, href: d.course_id ? ROUTES.courseDetail(d.course_id) : null, icon: GraduationCap }
    case 'course_completed':
      return {
        text: `Курс ${title} пройден — сертификат готов`,
        href: d.certificate ? ROUTES.certificate(d.certificate) : ROUTES.coursesLearning,
        icon: Award,
      }
    case 'assignment_submitted':
      return {
        text: `Задание на проверку: ${q(d.lesson)} — курс ${title}`,
        href: d.course_id ? `${ROUTES.courseStudents(d.course_id)}?tab=reviews` : null,
        icon: ClipboardCheck,
      }
    case 'assignment_reviewed':
      return {
        text: d.status === 'accepted' ? `Задание ${q(d.lesson)} принято` : `Задание ${q(d.lesson)} нужно доработать`,
        excerpt: d.title ? `Курс «${d.title}»` : null,
        href: d.course_id && d.lesson_id ? ROUTES.courseLesson(d.course_id, d.lesson_id) : null,
        icon: ClipboardCheck,
      }
    default:
      return { text: 'Новое уведомление', href: null, icon: MessageCircle }
  }
}
