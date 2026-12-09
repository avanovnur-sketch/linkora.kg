import { useState, type FormEvent } from 'react'
import { BadgeCheck, Check, ExternalLink, X } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, PageHeader } from '@/components/ui/display'
import { Field, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminAction, useAdminList } from '@/features/admin/hooks'
import { formatDate } from '@/features/admin/labels'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { UserLine } from '@/features/public-profile/SocialProof'
import { adminService } from '@/services/admin.service'
import type { AdminVerification, VerificationStatus } from '@/types/admin'

const TABS: Array<{ id: VerificationStatus; label: string }> = [
  { id: 'pending', label: 'Ждут решения' },
  { id: 'approved', label: 'Подтверждены' },
  { id: 'rejected', label: 'Отклонены' },
]

/** Внешние ссылки — только http(s), иначе показываем как текст */
const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null)

export default function AdminCompaniesPage() {
  const [status, setStatus] = useState<VerificationStatus>('pending')
  const { q, items, count } = useAdminList('verifications', status, (offset) => adminService.verifications(status, offset))
  const [rejecting, setRejecting] = useState<AdminVerification | null>(null)

  return (
    <>
      <PageHeader
        title="Проверка компаний"
        description="Компании отправляют заявку из своего профиля. После одобрения у компании появляется отметка «Подтверждённая компания» в профиле, каталоге и вакансиях."
      />
      <Alert tone="info" className="mb-4">
        Что проверить: сайт и соцсети компании существуют и совпадают с названием, контакты отвечают, вакансии похожи на настоящие. Если сомневаетесь —
        напишите компании в чат и попросите подтверждение (например, письмо с корпоративной почты).
      </Alert>
      <SegmentTabs label="Статус заявок" className="mb-4 w-fit" tabs={TABS} value={status} onChange={setStatus} />
      <AdminListView
        q={q}
        items={items}
        count={count}
        emptyIcon={<BadgeCheck className="size-5" />}
        empty={status === 'pending' ? 'Новых заявок нет' : 'Здесь пока пусто'}
        render={(v) => <VerificationCard key={v.id} v={v} onReject={() => setRejecting(v)} />}
      />
      <RejectDialog request={rejecting} onClose={() => setRejecting(null)} />
    </>
  )
}

function Row({ label, value, href }: { label: string; value: string | null | undefined; href?: string | null }) {
  if (!value) return null
  return (
    <div className="flex gap-2 text-[13px]">
      <dt className="w-36 shrink-0 text-subtle">{label}</dt>
      <dd className="min-w-0 break-words">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary hover:underline">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  )
}

function VerificationCard({ v, onReject }: { v: AdminVerification; onReject: () => void }) {
  const confirm = useConfirm()
  const { run, busy } = useAdminAction()
  const pending = busy === v.id
  const p = v.profile

  const approve = async () => {
    const ok = await confirm({
      title: 'Подтвердить компанию?',
      description: `У «${p?.name ?? v.company.name}» появится отметка «Подтверждённая компания». Компания получит уведомление.`,
      confirmLabel: 'Подтвердить',
      tone: 'primary',
    })
    if (ok) await run(v.id, () => adminService.decideVerification(v.id, true, ''), 'Компания подтверждена')
  }

  const unverify = async () => {
    const ok = await confirm({ title: 'Снять отметку?', description: 'Отметка пропадёт из профиля и вакансий компании.', confirmLabel: 'Снять' })
    if (ok) await run(v.id, () => adminService.setCompanyVerified(v.company.id, false), 'Отметка снята')
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <UserLine user={v.company} />
        <div className="flex flex-col items-end gap-1">
          {v.status === 'pending' && <Badge tone="warning">Ждёт решения</Badge>}
          {v.status === 'approved' && <Badge tone="success">Подтверждена</Badge>}
          {v.status === 'rejected' && <Badge tone="danger">Отклонена</Badge>}
          <span className="text-[12px] text-subtle">Заявка: {formatDate(v.created_at)}</span>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-surface-2 p-4">
        <p className="text-[12px] font-medium text-subtle">Что пишет компания</p>
        <p className="mt-1 whitespace-pre-line text-[13.5px]">{v.message}</p>
        {v.links.length > 0 && (
          <ul className="mt-3 space-y-1">
            {v.links.map((l) => (
              <li key={l} className="text-[13px]">
                {safeUrl(l) ? (
                  <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all text-primary hover:underline">
                    <ExternalLink className="size-3.5 shrink-0" /> {l}
                  </a>
                ) : (
                  l
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="mt-4 space-y-1.5">
        <Row label="Название" value={p?.name} />
        <Row label="Сайт" value={p?.website} href={safeUrl(p?.website)} />
        <Row label="Отрасль" value={p?.industry} />
        <Row label="Размер" value={p?.company_size} />
        <Row label="Почта для связи" value={p?.contact_email} href={p?.contact_email ? `mailto:${p.contact_email}` : null} />
        <Row label="Телефон" value={p?.phone} />
        <Row label="Telegram" value={p?.telegram} />
        <Row
          label="Контактное лицо"
          value={[p?.contact_person_name, p?.contact_person_position].filter(Boolean).join(', ') || null}
        />
        <Row label="На платформе с" value={formatDate(v.member_since)} />
        <Row label="Вакансий" value={String(v.jobs_count)} />
      </dl>

      {v.status !== 'pending' && (
        <p className="mt-4 text-[12.5px] text-muted">
          Решение: {formatDate(v.decided_at)}
          {v.decided_by && ` · ${v.decided_by.name || `@${v.decided_by.username}`}`}
          {v.admin_note && (
            <>
              <br />
              Комментарий: {v.admin_note}
            </>
          )}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        {v.status === 'pending' && (
          <>
            <Button size="sm" loading={pending} onClick={approve}>
              <Check className="size-4" /> Подтвердить
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={onReject}>
              <X className="size-4" /> Отклонить
            </Button>
          </>
        )}
        {v.status === 'approved' && p?.is_verified && (
          <Button size="sm" variant="ghost" loading={pending} onClick={unverify} className="text-danger">
            Снять отметку
          </Button>
        )}
      </div>
    </Card>
  )
}

function RejectDialog({ request, onClose }: { request: AdminVerification | null; onClose: () => void }) {
  const { run, busy } = useAdminAction()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if ((request?.id ?? null) !== openedFor) {
    setOpenedFor(request?.id ?? null)
    setNote('')
    setError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!request) return
    if (note.trim().length < 5) return setError('Напишите причину — компания увидит её и сможет исправить заявку.')
    const ok = await run(request.id, () => adminService.decideVerification(request.id, false, note), 'Заявка отклонена')
    if (ok) onClose()
  }

  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title="Отклонить заявку"
      description="Компания получит уведомление с этой причиной и сможет отправить новую заявку через сутки."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="reject-verification-form" variant="danger" loading={!!request && busy === request.id}>
            Отклонить
          </Button>
        </>
      }
    >
      <form id="reject-verification-form" onSubmit={submit} className="space-y-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Причина" htmlFor="reject-note" required hint={`${note.trim().length} / 1000`}>
          <Textarea
            id="reject-note"
            rows={4}
            maxLength={1000}
            value={note}
            placeholder="Например: не удалось найти сайт компании. Пришлите ссылку на сайт или страницу в соцсетях."
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </form>
    </Modal>
  )
}
