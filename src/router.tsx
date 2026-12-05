import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { RouteErrorPage } from '@/components/feedback/RouteErrorPage'
import { GlobalLayout } from '@/components/layout/GlobalLayout'
import { GuestOnly, OnboardingOnly, RequireAuth, RequireOnboarded, RequireRole } from '@/components/routing/guards'
import { FullPageSpinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import * as P from '@/routes/lazyPages'

/** Страницы без общей оболочки (вход, онбординг) — со своим индикатором загрузки */
const standalone = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
      // Вход и регистрация — без общей оболочки
      { path: ROUTES.authCallback, element: standalone(<P.AuthCallbackPage />) },
      { path: ROUTES.checkEmail, element: standalone(<P.CheckEmailPage />) },
      { path: ROUTES.resetPassword, element: standalone(<P.ResetPasswordPage />) },
      {
        element: <GuestOnly />,
        children: [
          { path: ROUTES.login, element: standalone(<P.LoginPage />) },
          { path: ROUTES.register, element: standalone(<P.RegisterPage />) },
          { path: ROUTES.forgotPassword, element: standalone(<P.ForgotPasswordPage />) },
        ],
      },

      // Онбординг — без общей оболочки
      {
        element: <RequireAuth />,
        children: [
          { element: <OnboardingOnly />, children: [{ path: ROUTES.onboarding, element: standalone(<P.AccountTypePage />) }] },
          {
            element: <OnboardingOnly type="developer" />,
            children: [{ path: `${ROUTES.onboardingDeveloper}/:step?`, element: standalone(<P.DeveloperOnboardingPage />) }],
          },
          {
            element: <OnboardingOnly type="company" />,
            children: [{ path: ROUTES.onboardingCompany, element: standalone(<P.CompanyOnboardingPage />) }],
          },
        ],
      },

      // Всё остальное — в общей оболочке (шапка, панели разделов, мобильная навигация)
      {
        element: <GlobalLayout />,
        children: [
          { path: ROUTES.home, element: <P.HomePage /> },
          { path: ROUTES.jobs, element: <P.JobsCatalogPage /> },
          { path: '/jobs/:id', element: <P.JobDetailPage /> },
          { path: ROUTES.projects, element: <P.ProjectsCatalogPage /> },
          { path: '/projects/:id', element: <P.ProjectDetailPage /> },
          { path: ROUTES.services, element: <P.ServicesCatalogPage /> },
          { path: '/services/:id', element: <P.ServiceDetailPage /> },
          { path: '/services/seller/:username', element: <P.ServiceSellerPage /> },
          { path: ROUTES.courses, element: <P.CoursesCatalogPage /> },
          { path: ROUTES.careers, element: <P.CareersPage /> },
          { path: '/courses/careers/:id', element: <P.CareerPathPage /> },
          { path: '/courses/:id', element: <P.CourseDetailPage /> },
          { path: '/courses/:id/learn/:lessonId', element: <P.LessonPage /> },
          { path: '/certificates/:number', element: <P.CertificatePage /> },
          { path: ROUTES.community, element: <P.CommunityPage /> },
          { path: ROUTES.communityEvents, element: <P.EventsPage /> },
          { path: '/community/posts/:postId', element: <P.PostPage /> },
          { path: '/u/:username', element: <P.PublicProfilePage /> },
          { path: ROUTES.terms, element: <P.TermsPage /> },
          { path: ROUTES.privacyPolicy, element: <P.PrivacyPolicyPage /> },

          {
            element: <RequireAuth />,
            children: [
              { path: ROUTES.messages, element: <P.MessagesPage /> },
              { path: ROUTES.messagesArchive, element: <P.MessagesPage /> },
              { path: ROUTES.messagesBlocked, element: <P.BlockedUsersPage /> },
              { path: '/messages/:chatId', element: <P.MessagesPage /> },
              { path: ROUTES.communitySaved, element: <P.SavedPostsPage /> },
              { path: ROUTES.jobsFavorites, element: <P.FavoriteJobsPage /> },
              { path: ROUTES.projectsFavorites, element: <P.FavoriteProjectsPage /> },
              { path: ROUTES.projectsInquiries, element: <P.InquiriesPage /> },
              { path: '/projects/inquiries/:id', element: <P.InquiryPage /> },
              { path: ROUTES.servicesFavorites, element: <P.FavoriteServicesPage /> },
              { path: ROUTES.servicesCart, element: <P.CartPage /> },
              { path: ROUTES.servicesOrders, element: <P.OrdersPage /> },
              { path: '/services/orders/:id', element: <P.OrderPage /> },
              { path: ROUTES.coursesLearning, element: <P.MyLearningPage /> },
              {
                element: <RequireOnboarded />,
                children: [
                  { path: ROUTES.projectsMy, element: <P.MyProjectsPage /> },
                  { path: ROUTES.projectsNew, element: <P.ProjectEditorPage /> },
                  { path: '/projects/:id/edit', element: <P.ProjectEditorPage /> },
                  { path: ROUTES.servicesMy, element: <P.MyServicesPage /> },
                  { path: ROUTES.servicesNew, element: <P.ServiceEditorPage /> },
                  { path: '/services/:id/edit', element: <P.ServiceEditorPage /> },
                  { path: ROUTES.coursesTeaching, element: <P.TeachingPage /> },
                  { path: ROUTES.coursesNew, element: <P.CourseEditorPage /> },
                  { path: '/courses/:id/edit', element: <P.CourseEditorPage /> },
                  { path: '/courses/:id/students', element: <P.CourseStudentsPage /> },
                  { path: ROUTES.dashboard, element: <P.OverviewPage /> },
                  { path: ROUTES.dashboardAccount, element: <P.AccountSettingsPage /> },
                  { path: ROUTES.dashboardConnections, element: <P.ConnectionsPage /> },
                  { path: ROUTES.dashboardPrivacy, element: <P.PrivacyPage /> },
                  {
                    element: <RequireOnboarded type="developer" />,
                    children: [
                      { path: `${ROUTES.developerProfile}/:step?`, element: <P.DeveloperProfilePage /> },
                      { path: ROUTES.developerPortfolio, element: <P.PortfolioPage /> },
                      { path: ROUTES.jobsApplications, element: <P.MyApplicationsPage /> },
                    ],
                  },
                  {
                    element: <RequireOnboarded type="company" />,
                    children: [
                      { path: ROUTES.companyProfile, element: <P.CompanyProfilePage /> },
                      { path: ROUTES.jobsMy, element: <P.MyJobsPage /> },
                      { path: ROUTES.jobsNew, element: <P.JobEditorPage /> },
                      { path: '/jobs/:id/edit', element: <P.JobEditorPage /> },
                      { path: ROUTES.jobsCandidates, element: <P.CandidatesPage /> },
                    ],
                  },
                ],
              },
              {
                element: (
                  <RequireRole role="admin">
                    <Outlet />
                  </RequireRole>
                ),
                children: [{ path: ROUTES.admin, element: <P.AdminPage /> }],
              },
            ],
          },

          // Старые адреса кабинета → новые разделы
          { path: '/dashboard/profile/:step?', element: <Navigate to={ROUTES.developerProfile} replace /> },
          { path: '/dashboard/portfolio', element: <Navigate to={ROUTES.developerPortfolio} replace /> },
          { path: '/dashboard/company', element: <Navigate to={ROUTES.companyProfile} replace /> },
          { path: '/developer', element: <Navigate to={ROUTES.developerProfile} replace /> },
          { path: '/company', element: <Navigate to={ROUTES.companyProfile} replace /> },

          { path: '*', element: <P.NotFoundPage /> },
        ],
      },
    ],
  },
])
