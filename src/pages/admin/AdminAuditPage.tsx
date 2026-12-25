import { ScrollText } from 'lucide-react'
import { Card, PageHeader } from '@/components/ui/display'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminList } from '@/features/admin/hooks'
import { ACTION_LABEL, formatDate, ROLE_LABEL, TARGET_LABEL } from '@/features/admin/labels'
import { UserLine } from '@/features/public-profile/SocialProof'
import { adminService } from '@/services/admin.service'
import type { AdminAction } from '@/types/admin'
import { INTL_LOCALE } from '@/i18n/locale'

const OTHER_TARGET: Record<string, string> = { company: 'Компания', billing_product: 'Платная услуга', billing_settings: 'Настройки оплаты' }

function detailText(a: AdminAction): string | null {
  const d = a.details ?? {}
  const parts: string[] = []
  if (typeof d.role === 'string') parts.push(ROLE_LABEL[d.role as keyof typeof ROLE_LABEL] ?? d.role)
  if (typeof d.closed === 'number' && d.closed > 1) parts.push(`закрыто жалоб: ${d.closed}`)
  if (typeof d.note === 'string' && d.note) parts.push(`«${d.note}»`)
  // Оплаты
  if (typeof d.order === 'number') parts.push(`заявка №${d.order}`)
  if (typeof d.amount_kgs === 'number') parts.push(`${d.amount_kgs.toLocaleString(INTL_LOCALE)} сом`)
  if (a.action === 'billing_product_updated') {
    parts.push(typeof d.price_kgs === 'number' ? `цена ${d.price_kgs.toLocaleString(INTL_LOCALE)} сом` : 'без цены')
    parts.push(d.is_active ? 'включена' : 'выключена')
  }
  if (a.action === 'billing_instructions_updated' && d.empty) parts.push('реквизиты очищены — оплата выключена')
  return parts.length ? parts.join(' · ') : null
}

export default function AdminAuditPage() {
  const { q, items, count } = useAdminList('actions', null, (offset) => adminService.actions(offset))

  return (
    <>
      <PageHeader title="Журнал действий" description="Каждое решение в панели записывается: кто, что и когда сделал. Записи нельзя изменить или удалить из интерфейса." />
      <AdminListView
        q={q}
        items={items}
        count={count}
        emptyIcon={<ScrollText className="size-5" />}
        empty="Действий пока не было"
        render={(a) => {
          const details = detailText(a)
          return (
            <Card key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-[14px] font-medium">{ACTION_LABEL[a.action] ?? a.action}</p>
                <p className="text-[12.5px] text-muted">
                  {TARGET_LABEL[a.target_type as keyof typeof TARGET_LABEL] ?? OTHER_TARGET[a.target_type] ?? a.target_type}
                  {details && ` · ${details}`}
                </p>
              </div>
              {a.target && (
                <div className="min-w-0 basis-48">
                  <UserLine user={a.target} size={28} />
                </div>
              )}
              <div className="text-right text-[12px] text-subtle">
                <p>{formatDate(a.created_at)}</p>
                <p>{a.admin ? a.admin.name || `@${a.admin.username}` : 'Аккаунт удалён'}</p>
              </div>
            </Card>
          )
        }}
      />
    </>
  )
}
