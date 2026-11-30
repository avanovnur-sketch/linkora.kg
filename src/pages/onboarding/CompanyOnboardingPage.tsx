import { useNavigate } from 'react-router'
import { OnboardingLayout } from '@/components/layout/OnboardingLayout'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CompanyProfileForm } from '@/features/company-profile/CompanyProfileForm'
import { getErrorMessage } from '@/lib/errors'
import { profileService } from '@/services/profile.service'
import { MISSING_FIELD_LABELS } from '@/utils/completeness'

export default function CompanyOnboardingPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { refreshProfile } = useAuth()

  return (
    <OnboardingLayout
      title="Профиль компании / клиента"
      subtitle="Заполните основное сейчас — остальные поля можно добавить позже в личном кабинете."
    >
      <div className="mx-auto max-w-3xl">
        <CompanyProfileForm
          submitLabel="Сохранить и перейти в кабинет"
          onSaved={async () => {
            try {
              const res = await profileService.completeOnboarding()
              if (!res.ok) {
                toast.error(`Заполните: ${res.missing.map((m) => MISSING_FIELD_LABELS[m]?.label ?? m).join(', ')}`)
                return
              }
              await refreshProfile()
              toast.success('Профиль сохранён')
              navigate(ROUTES.dashboard, { replace: true })
            } catch (e) {
              toast.error(getErrorMessage(e))
            }
          }}
        />
      </div>
    </OnboardingLayout>
  )
}
