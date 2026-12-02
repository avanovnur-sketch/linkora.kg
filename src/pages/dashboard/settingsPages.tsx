import { PageHeader } from '@/components/ui/display'
import { ConnectedAccounts } from '@/features/connected-accounts/ConnectedAccounts'
import { PrivacySettings } from '@/features/privacy/PrivacySettings'

export function ConnectionsPage() {
  return (
    <>
      <PageHeader title="Подключённые аккаунты" description="Внешние профессиональные сервисы, связанные с вашим профилем." />
      <ConnectedAccounts />
    </>
  )
}

export function PrivacyPage() {
  return (
    <>
      <PageHeader title="Настройки приватности" description="Кто и что видит в вашем профиле. Ограничения применяются на сервере." />
      <PrivacySettings />
    </>
  )
}
