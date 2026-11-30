import { Construction } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/ui/display'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CompanyProfileForm } from '@/features/company-profile/CompanyProfileForm'
import { DeveloperProfileEditor } from '@/features/developer-profile/DeveloperProfileEditor'
import { PortfolioSection } from '@/features/developer-profile/steps/PortfolioStep'

export function DeveloperProfilePage() {
  return (
    <>
      <PageHeader title="Мой профиль" description="Редактируйте любой раздел анкеты — изменения сохраняются сразу." />
      <DeveloperProfileEditor mode="edit" basePath={ROUTES.dashboardProfile} />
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
      <CompanyProfileForm submitLabel="Сохранить изменения" onSaved={() => toast.success('Изменения сохранены')} />
    </>
  )
}

export function ComingSoonPage({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={<Construction className="size-5" />} title="Раздел появится на следующем этапе" description={description} />
    </>
  )
}
