import {
  Award,
  BellRing,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  MessageCircle,
  Reply,
  ShoppingBag,
  Smile,
  Star,
  UserPlus,
  UsersRound,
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

/** Превращает уведомление в текст, ссылку и значок. Формулировки — без рода. */
export function describeNotification(n: AppNotification): NotificationView {
  const d = n.data
  const title = q(d.title)
  switch (n.type) {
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
