import { useState } from 'react'
import { Link } from 'react-router'
import { Check, ExternalLink, EyeOff, Flag, RotateCcw, X } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, PageHeader } from '@/components/ui/display'
import { REPORT_REASONS } from '@/constants/messenger'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminAction, useAdminList } from '@/features/admin/hooks'
import { formatDate, reportHref, TARGET_LABEL } from '@/features/admin/labels'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { UserLine } from '@/features/public-profile/SocialProof'
import { adminService } from '@/services/admin.service'
import type { AdminReport, ReportSnapshot, ReportStatus } from '@/types/admin'

const TABS: Array<{ id: ReportStatus; label: string }> = [
  { id: 'open', label: 'Открытые' },
  { id: 'resolved', label: 'Принятые' },
  { id: 'dismissed', label: 'Отклонённые' },
]

/** Текст из копии содержимого на момент жалобы */
function snapshotText(s: ReportSnapshot | null): { title: string | null; body: string | null } {
  if (!s) return { title: null, body: null }
  const title = s.title || s.name || null
  const body = s.body || s.description || [s.pros && `Плюсы: ${s.pros}`, s.cons && `Минусы: ${s.cons}`].filter(Boolean).join('\n') || s.headline || null
  return { title, body }
}

export default function AdminReportsPage() {
  const [status, setStatus] = useState<ReportStatus>('open')
  const { q, items, count } = useAdminList('reports', status, (offset) => adminService.reports(status, offset))

  return (
    <>
      <PageHeader
        title="Жалобы"
        description="Решение по жалобе закрывает все открытые жалобы на то же содержимое. Скрытое можно вернуть — ничего не удаляется."
      />
      <SegmentTabs label="Статус жалоб" className="mb-4 w-fit" tabs={TABS} value={status} onChange={setStatus} />
      <AdminListView
        q={q}
        items={items}
        count={count}
        emptyIcon={<Flag className="size-5" />}
        empty={status === 'open' ? 'Открытых жалоб нет' : 'Здесь пока пусто'}
        render={(r) => <ReportCard key={r.id} r={r} />}
      />
    </>
  )
}

function ReportCard({ r }: { r: AdminReport }) {
  const confirm = useConfirm()
  const { run, busy } = useAdminAction()
  const pending = busy === r.id
  const { title, body } = snapshotText(r.snapshot)
  const href = reportHref(r)
  const others = r.same_target_open - 1

  const resolve = async (status: 'resolved' | 'dismissed', hide: boolean) => {
    if (hide) {
      const ok = await confirm({
        title: 'Скрыть содержимое?',
        description: 'Его перестанут видеть все, кроме модераторов. Вернуть можно на вкладке «Принятые».',
        confirmLabel: 'Скрыть',
      })
      if (!ok) return
    }
    await run(
      r.id,
      () => adminService.resolveReport(r.id, status, hide),
      hide ? 'Жалоба принята, содержимое скрыто' : status === 'resolved' ? 'Жалоба принята' : 'Жалоба отклонена',
    )
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="primary">{TARGET_LABEL[r.target_type] ?? r.target_type}</Badge>
        <Badge tone="danger">{REPORT_REASONS[r.reason] ?? r.reason}</Badge>
        {r.target_state === 'hidden' && <Badge tone="warning">Скрыто</Badge>}
        {r.target_state === 'missing' && <Badge>Удалено автором</Badge>}
        {r.status === 'open' && others > 0 && <Badge tone="warning">Ещё жалоб на это: {others}</Badge>}
        <span className="ml-auto text-[12px] text-subtle">{formatDate(r.created_at)}</span>
      </div>

      <div className="mt-4 rounded-xl bg-surface-2 p-4">
        {title && <p className="font-semibold">{title}</p>}
        {body ? (
          <p className="mt-1 line-clamp-6 whitespace-pre-line text-[13.5px] text-muted">{body}</p>
        ) : (
          !title && <p className="text-[13.5px] text-subtle">Текста нет (вложение или профиль)</p>
        )}
        <p className="mt-2 text-[11.5px] text-subtle">Копия на момент жалобы — автор мог изменить текст позже.</p>
      </div>

      {r.details && (
        <p className="mt-3 text-[13.5px]">
          <span className="text-muted">Комментарий к жалобе: </span>
          {r.details}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-subtle">Автор содержимого</p>
          {r.author ? <UserLine user={r.author} size={32} /> : <p className="text-[13px] text-muted">—</p>}
        </div>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-subtle">Пожаловался</p>
          <UserLine user={r.reporter} size={32} />
        </div>
      </div>

      {r.status !== 'open' && (
        <p className="mt-4 text-[12.5px] text-muted">
          {r.status === 'resolved' ? 'Принята' : 'Отклонена'} {formatDate(r.resolved_at)}
          {r.resolved_by && ` · ${r.resolved_by.name || `@${r.resolved_by.username}`}`}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        {href && (
          <Link to={href} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline">
              <ExternalLink className="size-4" /> Открыть
            </Button>
          </Link>
        )}
        {r.status === 'open' && (
          <>
            {r.can_hide && r.target_state === 'active' && (
              <Button size="sm" variant="danger" loading={pending} onClick={() => resolve('resolved', true)}>
                <EyeOff className="size-4" /> Скрыть и принять
              </Button>
            )}
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => resolve('resolved', false)}>
              <Check className="size-4" /> Принять без скрытия
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => resolve('dismissed', false)}>
              <X className="size-4" /> Отклонить
            </Button>
          </>
        )}
        {r.can_hide && r.target_state === 'hidden' && (
          <Button
            size="sm"
            variant="outline"
            loading={pending}
            onClick={() =>
              run(
                r.id,
                () => adminService.restoreContent(r.target_type, r.target_id),
                r.target_type === 'recommendation' ? 'Рекомендация возвращена на решение владельцу профиля' : 'Содержимое снова видно',
              )
            }
          >
            <RotateCcw className="size-4" /> Вернуть
          </Button>
        )}
      </div>
      {r.status === 'open' && !r.can_hide && (
        <p className="mt-2 text-[12px] text-subtle">
          Сообщения, чаты и аккаунты из панели не скрываются. Свяжитесь с пользователем или примите жалобу, чтобы отметить, что она разобрана.
        </p>
      )}
    </Card>
  )
}
