import { Link } from 'react-router'
import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/display'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CompanyProfileForm } from '@/features/company-profile/CompanyProfileForm'
import { VerificationRequestCard } from '@/features/company-profile/VerificationRequestCard'
import { DeveloperProfileEditor } from '@/features/developer-profile/DeveloperProfileEditor'
import { PortfolioSection } from '@/features/developer-profile/steps/PortfolioStep'

export function DeveloperProfilePage() {
  return (
    <>
      <PageHeader
        title="Мой профиль"
        description="Редактируйте любой раздел анкеты — изменения сохраняются сразу."
        action={
          <Link to={ROUTES.developerResume}>
            <Button variant="outline">
              <FileText className="size-4" /> Резюме в PDF
            </Button>
          </Link>
        }
      />
      <DeveloperProfileEditor mode="edit" basePath={ROUTES.developerProfile} />
    </>
  )
}

export function PortfolioPage() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader title="Портфолио" description="Проекты, которые увидят компании и клиенты в вашем публичном профиле." />
      <PortfolioSection userId={user!.id} />
    </>
  )
}

export function CompanyProfilePage() {
  const toast = useToast()
  return (
    <>
      <PageHeader title="Профиль компании" description="Информация, которую увидят специалисты на платформе." />
      <VerificationRequestCard />
      <CompanyProfileForm submitLabel="Сохранить изменения" onSaved={() => toast.success('Изменения сохранены')} />
    </>
  )
}
