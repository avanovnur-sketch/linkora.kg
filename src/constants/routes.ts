export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  checkEmail: '/auth/check-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  authCallback: '/auth/callback',
  onboarding: '/onboarding',
  onboardingDeveloper: '/onboarding/developer',
  onboardingCompany: '/onboarding/company',
  dashboard: '/dashboard',
  dashboardProfile: '/dashboard/profile',
  dashboardPortfolio: '/dashboard/portfolio',
  dashboardProjects: '/dashboard/projects',
  dashboardServices: '/dashboard/services',
  dashboardCompany: '/dashboard/company',
  dashboardAccount: '/dashboard/account',
  dashboardConnections: '/dashboard/connections',
  dashboardPrivacy: '/dashboard/privacy',
  publicProfile: (username: string) => `/u/${encodeURIComponent(username)}`,
  terms: '/terms',
  privacyPolicy: '/privacy-policy',
} as const

/** Защита от open redirect: разрешаем только внутренние пути */
export function safeInternalPath(path: string | null | undefined, fallback: string = ROUTES.dashboard): string {
  if (!path) return fallback
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return fallback
  return path
}
