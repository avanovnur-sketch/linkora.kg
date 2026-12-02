import { Briefcase, GraduationCap, Layers, MessagesSquare, ShieldCheck, Store, UsersRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import type { Enums } from '@/types/database'
import { SectionLanding, type SectionAction } from './SectionLanding'

/** Реальные действия, доступные пользователю прямо сейчас, в зависимости от роли */
function useProfileActions(): SectionAction[] {
  const { session, roles, profile } = useAuth()
  if (!session) {
    return [
      { label: 'Создать аккаунт', to: ROUTES.register },
      { label: 'Войти', to: ROUTES.login, variant: 'outline' },
    ]
  }
  if (!profile?.onboarding_completed) return [{ label: 'Заполнить профиль', to: ROUTES.onboarding }]
  const has = (r: Enums<'app_role'>) => roles.includes(r)
  const actions: SectionAction[] = []
  if (has('developer')) actions.push({ label: 'Анкета разработчика', to: ROUTES.developerProfile })
  if (has('company')) actions.push({ label: 'Профиль компании', to: ROUTES.companyProfile })
  return actions
}

export function JobsPage() {
  return (
    <SectionLanding
      icon={Briefcase}
      title="Вакансии"
      description="Работа в IT и не только: удалённо, в офисе, гибрид, стажировки, фриланс, частичная и полная занятость."
      stage="Этап 4"
      planned={[
        'Поиск и фильтры: зарплата, навыки, опыт, город, формат и тип занятости',
        'Отклики с резюме и сопроводительным письмом',
        'Избранные вакансии и история откликов',
        'Публикация вакансий работодателями',
        'Статусы кандидатов и приглашения на собеседование',
        'Страницы компаний и проверка работодателей',
      ]}
      actions={useProfileActions()}
    />
  )
}

export function ProjectsPage() {
  const { roles } = useAuth()
  const profileActions = useProfileActions()
  const actions: SectionAction[] = roles.includes('developer')
    ? [{ label: 'Моё портфолио', to: ROUTES.developerPortfolio }]
    : profileActions
  return (
    <SectionLanding
      icon={Layers}
      title="Проекты"
      description="Каталог готовых сайтов, веб- и мобильных приложений, шаблонов и UI-китов от разработчиков платформы."
      stage="Этап 5"
      planned={[
        'Каталог по категориям: интернет-магазины, лендинги, корпоративные сайты, SaaS, CRM, мобильные приложения, шаблоны',
        'Карточка проекта: демо, технологии, цена, лицензия и условия передачи кода',
        'Поиск, фильтры и избранное',
        'Публикация проектов из портфолио на продажу',
        'Вопросы продавцу и обсуждение цены',
      ]}
      actions={actions}
    />
  )
}

export function ServicesPage() {
  return (
    <SectionLanding
      icon={Store}
      title="Услуги и товары"
      description="Маркетплейс цифровых товаров и услуг: готовые сайты, шаблоны, дизайн, разработка на заказ."
      stage="Этап 6"
      planned={[
        'Каталог с категориями, поиском, фильтрами и сортировкой',
        'Страницы продавцов и панель управления товарами',
        'Избранное, корзина и оформление заказа',
        'Статусы заказов и история покупок',
        'Отзывы и обсуждение с продавцом',
        'Оплата — только через реального платёжного провайдера, без имитации',
      ]}
      actions={useProfileActions()}
    />
  )
}

export function CoursesPage() {
  return (
    <SectionLanding
      icon={GraduationCap}
      title="Курсы"
      description="Обучение программированию с нуля: онлайн- и офлайн-курсы, практика, наставники и карьерные карты."
      stage="Этап 9"
      planned={[
        'Каталог курсов: Frontend, Backend, Fullstack, UI/UX, QA, DevOps и другие направления',
        'Уроки, видео, тесты и домашние задания с проверкой',
        'Прогресс обучения и сертификаты',
        'Кабинеты студента и преподавателя',
        'Карьерные карты: от выбора профессии до подходящих вакансий',
      ]}
      actions={useProfileActions()}
    />
  )
}

export function CommunityPage() {
  return (
    <SectionLanding
      icon={UsersRound}
      title="Сообщество"
      description="Профессиональная лента: публикации, обсуждения технологий, вопросы и ответы, события и хакатоны."
      stage="Этап 10"
      planned={[
        'Публикации с фото, видео и опросами',
        'Комментарии, реакции и репосты',
        'Вопросы и ответы',
        'Группы и подписки',
        'IT-события, хакатоны и конкурсы',
        'Публикация своих проектов для обратной связи',
      ]}
      actions={useProfileActions()}
    />
  )
}

export function MessagesPage() {
  return (
    <SectionLanding
      icon={MessagesSquare}
      title="Мессенджер"
      description="Личные и групповые чаты, чаты заказов, компаний и учебных групп."
      stage="Этап 8"
      planned={[
        'Личные и групповые чаты',
        'Фото, файлы, документы и голосовые сообщения',
        'Ответы, реакции, редактирование и закрепление',
        'Статусы прочтения и уведомления',
        'Блокировка пользователей и жалобы',
        'Доступ к переписке только у участников — с проверкой на сервере',
      ]}
    />
  )
}

export function AdminPage() {
  return (
    <SectionLanding
      icon={ShieldCheck}
      title="Администрирование"
      description="Раздел виден только администраторам. Права проверяются на сервере: обычный пользователь не может выдать себе роль администратора."
      stage="Этап 12"
      planned={[
        'Пользователи, компании и роли',
        'Проверка компаний и продавцов',
        'Модерация публикаций и жалобы',
        'Управление категориями',
        'Статистика и журнал действий',
      ]}
    />
  )
}
