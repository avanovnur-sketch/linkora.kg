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

  // Кабинет
  dashboard: '/dashboard',
  dashboardAccount: '/dashboard/account',
  dashboardConnections: '/dashboard/connections',
  dashboardPrivacy: '/dashboard/privacy',

  // Разработчик
  developerProfile: '/developer/profile',
  developerPortfolio: '/developer/portfolio',

  // Компания / клиент
  companyProfile: '/company/profile',

  // Разделы платформы
  jobs: '/jobs',
  projects: '/projects',
  services: '/services',
  courses: '/courses',
  community: '/community',
  messages: '/messages',
  admin: '/admin',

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
