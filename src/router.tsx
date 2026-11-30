import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Link, Outlet } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { GuestOnly, OnboardingOnly, RequireAuth, RequireOnboarded } from '@/components/routing/guards'
import { Button } from '@/components/ui/Button'
import { EmptyState, FullPageSpinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { ConnectedAccounts } from '@/features/connected-accounts/ConnectedAccounts'
import { PrivacySettings } from '@/features/privacy/PrivacySettings'
import { PageHeader } from '@/components/ui/display'

const HomePage = lazy(() => import('@/pages/HomePage'))
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'))
const CheckEmailPage = lazy(() => import('@/pages/auth/CheckEmailPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const AuthCallbackPage = lazy(() => import('@/pages/auth/AuthCallbackPage'))
const AccountTypePage = lazy(() => import('@/pages/onboarding/AccountTypePage'))
const DeveloperOnboardingPage = lazy(() => import('@/pages/onboarding/DeveloperOnboardingPage'))
const CompanyOnboardingPage = lazy(() => import('@/pages/onboarding/CompanyOnboardingPage'))
const OverviewPage = lazy(() => import('@/pages/dashboard/OverviewPage'))
const AccountSettingsPage = lazy(() => import('@/pages/dashboard/AccountSettingsPage'))
const PublicProfilePage = lazy(() => import('@/pages/public/PublicProfilePage'))
const DeveloperProfilePage = lazy(() => import('@/pages/dashboard/simplePages').then((m) => ({ default: m.DeveloperProfilePage })))
const PortfolioPage = lazy(() => import('@/pages/dashboard/simplePages').then((m) => ({ default: m.PortfolioPage })))
const CompanyProfilePage = lazy(() => import('@/pages/dashboard/simplePages').then((m) => ({ default: m.CompanyProfilePage })))
const ComingSoonPage = lazy(() => import('@/pages/dashboard/simplePages').then((m) => ({ default: m.ComingSoonPage })))
const TermsPage = lazy(() => import('@/pages/legal/LegalPages').then((m) => ({ default: m.TermsPage })))
const PrivacyPolicyPage = lazy(() => import('@/pages/legal/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })))

const s = (node: ReactNode) => <Suspense fallback={<FullPageSpinner />}>{node}</Suspense>

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <EmptyState
        title="Страница не найдена"
        description="Возможно, ссылка устарела или была введена с ошибкой."
        action={
          <Link to={ROUTES.home}>
            <Button size="sm">На главную</Button>
          </Link>
        }
      />
    </div>
  )
}

export const router = createBrowserRouter([
  { path: ROUTES.home, element: s(<HomePage />) },
  { path: ROUTES.terms, element: s(<TermsPage />) },
  { path: ROUTES.privacyPolicy, element: s(<PrivacyPolicyPage />) },
  { path: '/u/:username', element: s(<PublicProfilePage />) },
  { path: ROUTES.authCallback, element: s(<AuthCallbackPage />) },
  { path: ROUTES.checkEmail, element: s(<CheckEmailPage />) },
  { path: ROUTES.resetPassword, element: s(<ResetPasswordPage />) },

  // Только для гостей
  {
    element: <GuestOnly />,
    children: [
      { path: ROUTES.login, element: s(<LoginPage />) },
      { path: ROUTES.register, element: s(<RegisterPage />) },
      { path: ROUTES.forgotPassword, element: s(<ForgotPasswordPage />) },
    ],
  },

  // Защищённые маршруты
  {
    element: <RequireAuth />,
    children: [
      {
        element: <OnboardingOnly />,
        children: [{ path: ROUTES.onboarding, element: s(<AccountTypePage />) }],
      },
      {
        element: <OnboardingOnly type="developer" />,
        children: [{ path: `${ROUTES.onboardingDeveloper}/:step?`, element: s(<DeveloperOnboardingPage />) }],
      },
      {
        element: <OnboardingOnly type="company" />,
        children: [{ path: ROUTES.onboardingCompany, element: s(<CompanyOnboardingPage />) }],
      },
      {
        element: <RequireOnboarded />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: ROUTES.dashboard, element: s(<OverviewPage />) },
              { path: ROUTES.dashboardAccount, element: s(<AccountSettingsPage />) },
              {
                path: ROUTES.dashboardConnections,
                element: (
                  <>
                    <PageHeader title="Подключённые аккаунты" description="Внешние профессиональные сервисы, связанные с вашим профилем." />
                    <ConnectedAccounts />
                  </>
                ),
              },
              {
                path: ROUTES.dashboardPrivacy,
                element: (
                  <>
                    <PageHeader title="Настройки приватности" description="Кто и что видит в вашем профиле. Ограничения применяются на сервере." />
                    <PrivacySettings />
                  </>
                ),
              },
              {
                element: (
                  <RequireOnboarded type="developer">
                    <Outlet />
                  </RequireOnboarded>
                ),
                children: [
                  { path: `${ROUTES.dashboardProfile}/:step?`, element: s(<DeveloperProfilePage />) },
                  { path: ROUTES.dashboardPortfolio, element: s(<PortfolioPage />) },
                  {
                    path: ROUTES.dashboardProjects,
                    element: s(<ComingSoonPage title="Мои проекты" description="Управление проектами и их продажа появятся на следующих этапах." />),
                  },
                  {
                    path: ROUTES.dashboardServices,
                    element: s(<ComingSoonPage title="Мои услуги" description="Каталог ваших услуг для клиентов появится на следующих этапах." />),
                  },
                ],
              },
              {
                element: (
                  <RequireOnboarded type="company">
                    <Outlet />
                  </RequireOnboarded>
                ),
                children: [{ path: ROUTES.dashboardCompany, element: s(<CompanyProfilePage />) }],
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
])
