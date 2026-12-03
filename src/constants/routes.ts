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
  jobDetail: (id: string) => `/jobs/${encodeURIComponent(id)}`,
  jobEdit: (id: string) => `/jobs/${encodeURIComponent(id)}/edit`,
  jobsNew: '/jobs/new',
  jobsFavorites: '/jobs/favorites',
  jobsApplications: '/jobs/applications',
  jobsMy: '/jobs/my',
  jobsCandidates: '/jobs/candidates',
  projects: '/projects',
  projectDetail: (id: string) => `/projects/${encodeURIComponent(id)}`,
  projectEdit: (id: string) => `/projects/${encodeURIComponent(id)}/edit`,
  projectsNew: '/projects/new',
  projectsFavorites: '/projects/favorites',
  projectsMy: '/projects/my',
  projectsInquiries: '/projects/inquiries',
  projectInquiry: (id: string) => `/projects/inquiries/${encodeURIComponent(id)}`,
  services: '/services',
  serviceDetail: (id: string) => `/services/${encodeURIComponent(id)}`,
  serviceEdit: (id: string) => `/services/${encodeURIComponent(id)}/edit`,
  serviceSeller: (username: string) => `/services/seller/${encodeURIComponent(username)}`,
  servicesNew: '/services/new',
  servicesMy: '/services/my',
  servicesFavorites: '/services/favorites',
  servicesCart: '/services/cart',
  servicesOrders: '/services/orders',
  serviceOrder: (id: string) => `/services/orders/${encodeURIComponent(id)}`,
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
