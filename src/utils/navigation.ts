import { ROUTES } from '@/constants/routes'
import type { ProfileRow } from '@/types/database'

/** Куда отправить пользователя в зависимости от состояния профиля */
export function getHomePathFor(profile: ProfileRow | null): string {
  if (!profile?.account_type) return ROUTES.onboarding
  if (!profile.onboarding_completed) {
    return profile.account_type === 'developer' ? ROUTES.onboardingDeveloper : ROUTES.onboardingCompany
  }
  return ROUTES.dashboard
}
