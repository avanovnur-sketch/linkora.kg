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
}
