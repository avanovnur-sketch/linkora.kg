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
  usernameAvailable: (username: string) => ['username-available', username] as const,

  // Вакансии. Общий префикс 'jobs' — чтобы сбрасывать всё разом после изменений.
  jobsAll: () => ['jobs'] as const,
  jobsSearch: (filters: unknown, viewerId: string | null) => ['jobs', 'search', filters, viewerId] as const,
  jobsFavorites: (userId: string) => ['jobs', 'favorites', userId] as const,
  jobsCompany: (username: string) => ['jobs', 'company', username] as const,
  job: (id: string, viewerId: string | null) => ['jobs', 'detail', id, viewerId] as const,
  myJobs: (userId: string) => ['jobs', 'my', userId] as const,
  myJobForEdit: (id: string) => ['jobs', 'edit', id] as const,
  myApplications: (userId: string) => ['jobs', 'my-applications', userId] as const,
  candidates: (userId: string) => ['jobs', 'candidates', userId] as const,
}
