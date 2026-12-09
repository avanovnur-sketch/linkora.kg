/**
 * Единый реестр ключей кэша TanStack Query.
 * Ключи начинаются с id пользователя там, где данные личные, — при выходе кэш очищается целиком.
 */
export const queryKeys = {
  developerProfile: (userId: string) => ['developer-profile', userId] as const,
  developerSkills: (userId: string) => ['developer-skills', userId] as const,
  skillCatalog: () => ['skill-catalog'] as const,
  developerSection: (table: string, userId: string) => ['developer-section', table, userId] as const,
  publicProfile: (username: string, viewerId: string | null) => ['public-profile', username, viewerId] as const,
  profileStats: (username: string, viewerId: string | null) => ['public-profile', 'stats', username, viewerId] as const,
  // Общий префикс 'public-profile' — сбрасываются вместе с профилем
  endorsements: (username: string, viewerId: string | null) => ['public-profile', 'endorsements', username, viewerId] as const,
  recommendations: (username: string, viewerId: string | null) => ['public-profile', 'recommendations', username, viewerId] as const,
  companyReviews: (username: string, viewerId: string | null) => ['public-profile', 'company-reviews', username, viewerId] as const,
  myProfileViews: (userId: string) => ['profile-views', userId] as const,
  usernameAvailable: (username: string) => ['username-available', username] as const,

  // Вакансии. Общий префикс 'jobs' — чтобы сбрасывать всё разом после изменений.
  jobsAll: () => ['jobs'] as const,
  jobsSearch: (filters: unknown, viewerId: string | null) => ['jobs', 'search', filters, viewerId] as const,
  peopleSearch: (type: 'developer' | 'company', filters: unknown, viewerId: string | null) =>
    ['people', type, filters, viewerId] as const,
  jobsFavorites: (userId: string) => ['jobs', 'favorites', userId] as const,
  jobsCompany: (username: string) => ['jobs', 'company', username] as const,
  job: (id: string, viewerId: string | null) => ['jobs', 'detail', id, viewerId] as const,
  myJobs: (userId: string) => ['jobs', 'my', userId] as const,
  jobAlerts: (userId: string) => ['jobs', 'alerts', userId] as const,
  myJobForEdit: (id: string) => ['jobs', 'edit', id] as const,
  myApplications: (userId: string) => ['jobs', 'my-applications', userId] as const,
  candidates: (userId: string) => ['jobs', 'candidates', userId] as const,

  // Проекты на продажу. Общий префикс 'projects'.
  projectsAll: () => ['projects'] as const,
  projectsSearch: (filters: unknown, viewerId: string | null) => ['projects', 'search', filters, viewerId] as const,
  projectsFavorites: (userId: string) => ['projects', 'favorites', userId] as const,
  projectsSeller: (username: string) => ['projects', 'seller', username] as const,
  project: (id: string, viewerId: string | null) => ['projects', 'detail', id, viewerId] as const,
  myProjects: (userId: string) => ['projects', 'my', userId] as const,
  myProjectForEdit: (id: string) => ['projects', 'edit', id] as const,
  inquiries: (userId: string) => ['projects', 'inquiries', userId] as const,
  inquiry: (id: string) => ['projects', 'inquiry', id] as const,

  // Услуги и товары. Общий префикс 'services'.
  servicesAll: () => ['services'] as const,
  servicesSearch: (filters: unknown, viewerId: string | null) => ['services', 'search', filters, viewerId] as const,
  servicesFavorites: (userId: string) => ['services', 'favorites', userId] as const,
  servicesSeller: (username: string, viewerId: string | null) => ['services', 'seller', username, viewerId] as const,
  service: (id: string, viewerId: string | null) => ['services', 'detail', id, viewerId] as const,
  myServices: (userId: string) => ['services', 'my', userId] as const,
  myServiceForEdit: (id: string) => ['services', 'edit', id] as const,
  cart: (userId: string) => ['services', 'cart', userId] as const,
  orders: (userId: string) => ['services', 'orders', userId] as const,
  order: (id: string) => ['services', 'order', id] as const,

  // Курсы. Общий префикс 'courses'.
  coursesAll: () => ['courses'] as const,
  coursesSearch: (filters: unknown, viewerId: string | null) => ['courses', 'search', filters, viewerId] as const,
  course: (id: string, viewerId: string | null) => ['courses', 'detail', id, viewerId] as const,
  lesson: (id: string, viewerId: string | null) => ['courses', 'lesson', id, viewerId] as const,
  myLearning: (userId: string) => ['courses', 'learning', userId] as const,
  teaching: (userId: string) => ['courses', 'teaching', userId] as const,
  courseForEdit: (id: string) => ['courses', 'edit', id] as const,
  curriculum: (id: string) => ['courses', 'curriculum', id] as const,
  courseStudents: (id: string) => ['courses', 'students', id] as const,
  certificate: (number: string) => ['courses', 'certificate', number] as const,

  // Мессенджер. Общий префикс 'messenger'.
  messengerAll: () => ['messenger'] as const,
  chats: (userId: string) => ['messenger', 'chats', userId] as const,
  chat: (id: string) => ['messenger', 'chat', id] as const,
  chatMessages: (id: string) => ['messenger', 'messages', id] as const,
  unreadTotal: (userId: string) => ['messenger', 'unread', userId] as const,
  blocks: (userId: string) => ['messenger', 'blocks', userId] as const,
  chatFile: (path: string) => ['messenger', 'file', path] as const,

  // Сообщество. Общий префикс 'community' — после изменений сбрасываются все списки.
  communityAll: () => ['community'] as const,
  feed: (filters: unknown, viewerId: string | null) => ['community', 'feed', filters, viewerId] as const,
  post: (id: string, viewerId: string | null) => ['community', 'post', id, viewerId] as const,
  comments: (postId: string, viewerId: string | null) => ['community', 'comments', postId, viewerId] as const,
  userPosts: (username: string, viewerId: string | null) => ['community', 'user-posts', username, viewerId] as const,
  bookmarks: (userId: string) => ['community', 'bookmarks', userId] as const,
  events: (scope: string, type: string | null, viewerId: string | null) => ['community', 'events', scope, type, viewerId] as const,
  popularTags: () => ['community', 'tags'] as const,
  followStats: (username: string, viewerId: string | null) => ['community', 'follow-stats', username, viewerId] as const,
  followList: (username: string, kind: string, viewerId: string | null) => ['community', 'follow-list', username, kind, viewerId] as const,
  groups: (scope: string, search: string, viewerId: string | null) => ['community', 'groups', scope, search, viewerId] as const,
  group: (slug: string, viewerId: string | null) => ['community', 'group', slug, viewerId] as const,
  groupFeed: (groupId: string, kind: string | null, viewerId: string | null) => ['community', 'group-feed', groupId, kind, viewerId] as const,
  groupMembers: (groupId: string, status: string, viewerId: string | null) => ['community', 'group-members', groupId, status, viewerId] as const,

  // Админ-панель. Общий префикс 'admin' — после любого действия сбрасываются все списки и счётчики.
  adminAll: () => ['admin'] as const,
  adminOverview: () => ['admin', 'overview'] as const,
  adminList: (kind: string, filters: unknown) => ['admin', 'list', kind, filters] as const,
  myVerification: (userId: string) => ['verification', userId] as const,

  // Платное продвижение. Общий префикс 'billing'.
  billingAll: () => ['billing'] as const,
  billingCatalog: () => ['billing', 'catalog'] as const,
  myBillingOrders: (userId: string) => ['billing', 'my', userId] as const,
  adminBillingSettings: () => ['admin', 'billing-settings'] as const,

  // Уведомления. Общий префикс 'notifications' — сбрасывается по событию Realtime.
  notificationsAll: () => ['notifications'] as const,
  notifications: (userId: string, unreadOnly: boolean) => ['notifications', 'list', userId, unreadOnly] as const,
  notificationsLatest: (userId: string) => ['notifications', 'latest', userId] as const,
  notificationsUnread: (userId: string) => ['notifications', 'unread', userId] as const,
}
