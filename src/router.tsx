import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { RouteErrorPage } from '@/components/feedback/RouteErrorPage'
import { GlobalLayout } from '@/components/layout/GlobalLayout'
import { RouteTitle, type RouteHandle } from '@/components/routing/RouteTitle'
import { GuestOnly, OnboardingOnly, RequireAuth, RequireOnboarded, RequireRole } from '@/components/routing/guards'
import { FullPageSpinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import * as P from '@/routes/lazyPages'

/** Страницы без общей оболочки (вход, онбординг) — со своим индикатором загрузки */
/** Заголовок вкладки для маршрута: «Название — Linkora» */
const t = (title: string): RouteHandle => ({ title })

const standalone = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>

export const router = createBrowserRouter([
  {
    element: <RouteTitle />,
    errorElement: <RouteErrorPage />,
    children: [
      // Вход и регистрация — без общей оболочки
      { path: ROUTES.authCallback, element: standalone(<P.AuthCallbackPage />), handle: t('Вход') },
      { path: ROUTES.checkEmail, element: standalone(<P.CheckEmailPage />), handle: t('Подтвердите почту') },
      { path: ROUTES.resetPassword, element: standalone(<P.ResetPasswordPage />), handle: t('Новый пароль') },
      { path: ROUTES.loginMfa, element: standalone(<P.MfaChallengePage />), handle: t('Код подтверждения') },
      {
        element: <GuestOnly />,
        children: [
          { path: ROUTES.login, element: standalone(<P.LoginPage />), handle: t('Вход') },
          { path: ROUTES.register, element: standalone(<P.RegisterPage />), handle: t('Регистрация') },
          { path: ROUTES.forgotPassword, element: standalone(<P.ForgotPasswordPage />), handle: t('Восстановление пароля') },
        ],
      },

      // Онбординг — без общей оболочки
      {
        element: <RequireAuth />,
        children: [
          { element: <OnboardingOnly />, children: [{ path: ROUTES.onboarding, element: standalone(<P.AccountTypePage />), handle: t('Тип аккаунта') }] },
          {
            element: <OnboardingOnly type="developer" />,
            children: [{ path: `${ROUTES.onboardingDeveloper}/:step?`, element: standalone(<P.DeveloperOnboardingPage />), handle: t('Заполнение профиля') }],
          },
          {
            element: <OnboardingOnly type="company" />,
            children: [{ path: ROUTES.onboardingCompany, element: standalone(<P.CompanyOnboardingPage />), handle: t('Профиль компании') }],
          },
          // Резюме для печати — без шапки и меню, чтобы в PDF попал только лист
          {
            element: <RequireOnboarded type="developer" />,
            children: [{ path: ROUTES.developerResume, element: standalone(<P.ResumePage />), handle: t('Резюме') }],
          },
        ],
      },

      // Всё остальное — в общей оболочке (шапка, панели разделов, мобильная навигация)
      {
        element: <GlobalLayout />,
        children: [
          { path: ROUTES.home, element: <P.HomePage /> },
          { path: ROUTES.people, element: <P.PeoplePage type="developer" />, handle: t('Специалисты') },
          { path: ROUTES.peopleCompanies, element: <P.PeoplePage type="company" />, handle: t('Компании') },
          { path: ROUTES.jobs, element: <P.JobsCatalogPage />, handle: t('Вакансии') },
          { path: '/jobs/:id', element: <P.JobDetailPage />, handle: t('Вакансия') },
          { path: ROUTES.projects, element: <P.ProjectsCatalogPage />, handle: t('Готовые проекты') },
          { path: '/projects/:id', element: <P.ProjectDetailPage />, handle: t('Проект') },
          { path: ROUTES.services, element: <P.ServicesCatalogPage />, handle: t('Услуги и товары') },
          { path: '/services/:id', element: <P.ServiceDetailPage />, handle: t('Услуга') },
          { path: '/services/seller/:username', element: <P.ServiceSellerPage />, handle: t('Продавец') },
          { path: ROUTES.courses, element: <P.CoursesCatalogPage />, handle: t('Курсы') },
          { path: ROUTES.careers, element: <P.CareersPage />, handle: t('Карьерные карты') },
          { path: '/courses/careers/:id', element: <P.CareerPathPage />, handle: t('Карьерная карта') },
          { path: '/courses/:id', element: <P.CourseDetailPage />, handle: t('Курс') },
          { path: '/courses/:id/learn/:lessonId', element: <P.LessonPage />, handle: t('Урок') },
          { path: '/certificates/:number', element: <P.CertificatePage />, handle: t('Сертификат') },
          { path: ROUTES.community, element: <P.CommunityPage />, handle: t('Сообщество') },
          { path: ROUTES.communityEvents, element: <P.EventsPage />, handle: t('События и хакатоны') },
          { path: '/community/posts/:postId', element: <P.PostPage />, handle: t('Публикация') },
          { path: ROUTES.communityGroups, element: <P.GroupsPage />, handle: t('Группы') },
          { path: '/community/groups/:slug', element: <P.GroupPage />, handle: t('Группа') },
          { path: '/u/:username', element: <P.PublicProfilePage />, handle: t('Профиль') },
          { path: ROUTES.business, element: <P.BusinessPage />, handle: t('Для бизнеса') },
          { path: ROUTES.help, element: <P.HelpPage />, handle: t('Справка') },
          { path: ROUTES.terms, element: <P.TermsPage />, handle: t('Условия использования') },
          { path: ROUTES.privacyPolicy, element: <P.PrivacyPolicyPage />, handle: t('Политика конфиденциальности') },

          {
            element: <RequireAuth />,
            children: [
              { path: ROUTES.messages, element: <P.MessagesPage />, handle: t('Сообщения') },
              { path: ROUTES.messagesArchive, element: <P.MessagesPage />, handle: t('Архив чатов') },
              { path: ROUTES.messagesBlocked, element: <P.BlockedUsersPage />, handle: t('Чёрный список') },
              { path: '/messages/:chatId', element: <P.MessagesPage />, handle: t('Сообщения') },
              { path: ROUTES.communitySaved, element: <P.SavedPostsPage />, handle: t('Закладки') },
              { path: ROUTES.notifications, element: <P.NotificationsPage />, handle: t('Уведомления') },
              { path: ROUTES.jobsFavorites, element: <P.FavoriteJobsPage />, handle: t('Избранные вакансии') },
              { path: ROUTES.jobsAlerts, element: <P.JobAlertsPage />, handle: t('Подписки на вакансии') },
              { path: ROUTES.projectsFavorites, element: <P.FavoriteProjectsPage />, handle: t('Избранные проекты') },
              { path: ROUTES.projectsInquiries, element: <P.InquiriesPage />, handle: t('Переписка по проектам') },
              { path: '/projects/inquiries/:id', element: <P.InquiryPage />, handle: t('Переписка по проекту') },
              { path: ROUTES.servicesFavorites, element: <P.FavoriteServicesPage />, handle: t('Избранные услуги') },
              { path: ROUTES.servicesCart, element: <P.CartPage />, handle: t('Корзина') },
              { path: ROUTES.servicesOrders, element: <P.OrdersPage />, handle: t('Заказы') },
              { path: '/services/orders/:id', element: <P.OrderPage />, handle: t('Заказ') },
              { path: ROUTES.coursesLearning, element: <P.MyLearningPage />, handle: t('Моё обучение') },
              {
                element: <RequireOnboarded />,
                children: [
                  { path: ROUTES.communityGroupNew, element: <P.GroupEditorPage />, handle: t('Новая группа') },
                  { path: '/community/groups/:slug/edit', element: <P.GroupEditorPage />, handle: t('Настройки группы') },
                  { path: ROUTES.projectsMy, element: <P.MyProjectsPage />, handle: t('Мои проекты') },
                  { path: ROUTES.projectsNew, element: <P.ProjectEditorPage />, handle: t('Продать проект') },
                  { path: '/projects/:id/edit', element: <P.ProjectEditorPage />, handle: t('Редактирование проекта') },
                  { path: ROUTES.servicesMy, element: <P.MyServicesPage />, handle: t('Мои услуги') },
                  { path: ROUTES.servicesNew, element: <P.ServiceEditorPage />, handle: t('Новая услуга') },
                  { path: '/services/:id/edit', element: <P.ServiceEditorPage />, handle: t('Редактирование услуги') },
                  { path: ROUTES.coursesTeaching, element: <P.TeachingPage />, handle: t('Мои курсы') },
                  { path: ROUTES.coursesNew, element: <P.CourseEditorPage />, handle: t('Новый курс') },
                  { path: '/courses/:id/edit', element: <P.CourseEditorPage />, handle: t('Редактирование курса') },
                  { path: '/courses/:id/students', element: <P.CourseStudentsPage />, handle: t('Студенты курса') },
                  { path: ROUTES.dashboard, element: <P.OverviewPage />, handle: t('Личный кабинет') },
                  { path: ROUTES.dashboardAccount, element: <P.AccountSettingsPage />, handle: t('Настройки аккаунта') },
                  { path: ROUTES.dashboardConnections, element: <P.ConnectionsPage />, handle: t('Подключённые аккаунты') },
                  { path: ROUTES.dashboardSecurity, element: <P.SecurityPage />, handle: t('Безопасность') },
                  { path: ROUTES.dashboardPrivacy, element: <P.PrivacyPage />, handle: t('Приватность') },
                  {
                    element: <RequireOnboarded type="developer" />,
                    children: [
                      { path: `${ROUTES.developerProfile}/:step?`, element: <P.DeveloperProfilePage />, handle: t('Анкета') },
                      { path: ROUTES.developerPortfolio, element: <P.PortfolioPage />, handle: t('Портфолио') },
                      { path: ROUTES.jobsApplications, element: <P.MyApplicationsPage />, handle: t('Мои отклики') },
                    ],
                  },
                  {
                    element: <RequireOnboarded type="company" />,
                    children: [
                      { path: ROUTES.companyProfile, element: <P.CompanyProfilePage />, handle: t('Профиль компании') },
                      { path: ROUTES.jobsMy, element: <P.MyJobsPage />, handle: t('Мои вакансии') },
                      { path: ROUTES.jobsNew, element: <P.JobEditorPage />, handle: t('Новая вакансия') },
                      { path: '/jobs/:id/edit', element: <P.JobEditorPage />, handle: t('Редактирование вакансии') },
                      { path: ROUTES.jobsCandidates, element: <P.CandidatesPage />, handle: t('Кандидаты') },
                      { path: ROUTES.jobsPromotion, element: <P.PromotionPage />, handle: t('Продвижение вакансий') },
                    ],
                  },
                ],
              },
              // Админ-панель: модератор — обзор, жалобы, отзывы; администратор — всё
              {
                element: (
                  <RequireRole role={['admin', 'moderator']}>
                    <Outlet />
                  </RequireRole>
                ),
                children: [
                  { path: ROUTES.admin, element: <P.AdminOverviewPage />, handle: t('Администрирование') },
                  { path: ROUTES.adminReports, element: <P.AdminReportsPage />, handle: t('Жалобы') },
                  { path: ROUTES.adminReviews, element: <P.AdminReviewsPage />, handle: t('Отзывы о работодателях') },
                  {
                    element: (
                      <RequireRole role="admin">
                        <Outlet />
                      </RequireRole>
                    ),
                    children: [
                      { path: ROUTES.adminUsers, element: <P.AdminUsersPage />, handle: t('Пользователи') },
                      { path: ROUTES.adminCompanies, element: <P.AdminCompaniesPage />, handle: t('Проверка компаний') },
                      { path: ROUTES.adminAudit, element: <P.AdminAuditPage />, handle: t('Журнал действий') },
                      { path: ROUTES.adminBilling, element: <P.AdminBillingPage />, handle: t('Оплаты') },
                    ],
                  },
                ],
              },
            ],
          },

          // Старые адреса кабинета → новые разделы
          { path: '/dashboard/profile/:step?', element: <Navigate to={ROUTES.developerProfile} replace /> },
          { path: '/dashboard/portfolio', element: <Navigate to={ROUTES.developerPortfolio} replace /> },
          { path: '/dashboard/company', element: <Navigate to={ROUTES.companyProfile} replace /> },
          { path: '/developer', element: <Navigate to={ROUTES.developerProfile} replace /> },
          { path: '/company', element: <Navigate to={ROUTES.companyProfile} replace /> },

          { path: '*', element: <P.NotFoundPage />, handle: t('Страница не найдена') },
        ],
      },
    ],
  },
])
