export const ROUTES = {
  home: '/',
  login: '/login',
  loginMfa: '/login/2fa',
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
  dashboardSecurity: '/dashboard/security',
  notifications: '/dashboard/notifications',

  // Разработчик
  developerProfile: '/developer/profile',
  developerPortfolio: '/developer/portfolio',
  developerResume: '/developer/resume',

  // Компания / клиент
  companyProfile: '/company/profile',

  // Разделы платформы
  people: '/people',
  peopleCompanies: '/people/companies',
  jobs: '/jobs',
  jobDetail: (id: string) => `/jobs/${encodeURIComponent(id)}`,
  jobEdit: (id: string) => `/jobs/${encodeURIComponent(id)}/edit`,
  jobsNew: '/jobs/new',
  jobsFavorites: '/jobs/favorites',
  jobsApplications: '/jobs/applications',
  jobsMy: '/jobs/my',
  jobsAlerts: '/jobs/alerts',
  jobsCandidates: '/jobs/candidates',
  /** Заявки компании на платное продвижение */
  jobsPromotion: '/jobs/promotion',
  /** Публичная страница: что бесплатно и что платно для компаний */
  business: '/business',
  help: '/help',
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
  courseDetail: (id: string) => `/courses/${encodeURIComponent(id)}`,
  courseEdit: (id: string) => `/courses/${encodeURIComponent(id)}/edit`,
  courseStudents: (id: string) => `/courses/${encodeURIComponent(id)}/students`,
  courseLesson: (courseId: string, lessonId: string) =>
    `/courses/${encodeURIComponent(courseId)}/learn/${encodeURIComponent(lessonId)}`,
  coursesNew: '/courses/new',
  coursesLearning: '/courses/my-learning',
  coursesTeaching: '/courses/teaching',
  careers: '/courses/careers',
  career: (id: string) => `/courses/careers/${encodeURIComponent(id)}`,
  certificate: (number: string) => `/certificates/${encodeURIComponent(number)}`,
  community: '/community',
  communityEvents: '/community/events',
  communitySaved: '/community/saved',
  communityPost: (id: string) => `/community/posts/${encodeURIComponent(id)}`,
  communityTag: (tag: string) => `/community?tag=${encodeURIComponent(tag)}`,
  communityGroups: '/community/groups',
  communityGroupNew: '/community/groups/new',
  communityGroup: (slug: string) => `/community/groups/${encodeURIComponent(slug)}`,
  communityGroupEdit: (slug: string) => `/community/groups/${encodeURIComponent(slug)}/edit`,
  messages: '/messages',
  messagesArchive: '/messages/archive',
  messagesBlocked: '/messages/blocked',
  chat: (id: string) => `/messages/${encodeURIComponent(id)}`,
  /** Открыть личный чат с пользователем (создаётся при первом заходе) */
  messageTo: (username: string) => `/messages?to=${encodeURIComponent(username)}`,
  admin: '/admin',
  adminReports: '/admin/reports',
  adminReviews: '/admin/reviews',
  adminUsers: '/admin/users',
  adminCompanies: '/admin/companies',
  adminAudit: '/admin/audit',
  adminBilling: '/admin/billing',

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
