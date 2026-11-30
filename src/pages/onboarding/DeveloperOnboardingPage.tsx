import { OnboardingLayout } from '@/components/layout/OnboardingLayout'
import { ROUTES } from '@/constants/routes'
import { DeveloperProfileEditor } from '@/features/developer-profile/DeveloperProfileEditor'

export default function DeveloperOnboardingPage() {
  return (
    <OnboardingLayout
      title="Анкета разработчика"
      subtitle="Заполните профиль по шагам. Прогресс сохраняется — можно вернуться в любой момент."
    >
      <DeveloperProfileEditor mode="onboarding" basePath={ROUTES.onboardingDeveloper} />
    </OnboardingLayout>
  )
}
