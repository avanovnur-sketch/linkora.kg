import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, Clock, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card } from '@/components/ui/display'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatAgo } from '@/features/community/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { adminService } from '@/services/admin.service'

const MAX_LINKS = 5

/**
 * Отметка «Подтверждённая компания»: статус и заявка на проверку.
 * Решение принимает администратор платформы вручную.
 */
export function VerificationRequestCard() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: queryKeys.myVerification(user!.id), queryFn: adminService.myVerification })
  const [open, setOpen] = useState(false)

  if (q.isPending || q.isError) return null
  const { is_verified, request } = q.data

  if (is_verified)
    return (
      <Card className="mb-6 flex items-start gap-3 border-primary/30 bg-primary-soft p-4 sm:p-5">
        <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <p className="font-semibold">Компания подтверждена</p>
          <p className="mt-0.5 text-[13px] text-muted">Отметка видна в профиле, каталоге компаний и в ваших вакансиях.</p>
        </div>
      </Card>
    )

  const pending = request?.status === 'pending'
  const rejected = request?.status === 'rejected'
  const canSend = !request || request.can_resubmit

  return (
    <Card className="mb-6 p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        {pending ? <Clock className="mt-0.5 size-5 shrink-0 text-warning" /> : <ShieldCheck className="mt-0.5 size-5 shrink-0 text-muted" />}
        <div className="min-w-0 flex-1 basis-64">
          <p className="font-semibold">{pending ? 'Заявка на проверке' : 'Отметка «Подтверждённая компания»'}</p>
          <p className="mt-0.5 text-[13px] text-muted">
            {pending
              ? `Отправлена ${formatAgo(request.created_at)}. Когда администратор примет решение, придёт уведомление.`
              : 'Специалисты больше доверяют проверенным компаниям. Расскажите о компании и дайте ссылки — администратор проверит их вручную.'}
          </p>
          {rejected && (
            <Alert tone="warning" className="mt-3" title="Прошлая заявка отклонена">
              {request.admin_note}
              {!request.can_resubmit && <p className="mt-1">Новую заявку можно отправить через сутки после прошлой.</p>}
            </Alert>
          )}
        </div>
        {!pending && (
          <Button size="sm" variant={rejected ? 'outline' : 'primary'} disabled={!canSend} onClick={() => setOpen(true)}>
            <ShieldCheck className="size-4" /> {rejected ? 'Отправить заново' : 'Подать заявку'}
          </Button>
        )}
      </div>
      <RequestDialog open={open} onClose={() => setOpen(false)} />
    </Card>
  )
}

function RequestDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [message, setMessage] = useState('')
  const [links, setLinks] = useState<string[]>([''])
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = links.map((l) => l.trim()).filter(Boolean)
    if (message.trim().length < 20) return setError('Опишите компанию — хотя бы 20 символов.')
    if (clean.some((l) => !/^https?:\/\//i.test(l))) return setError('Ссылки должны начинаться с http:// или https://')
    setError(null)
    void run(async () => {
      try {
        await adminService.requestVerification(message, clean)
        await qc.invalidateQueries({ queryKey: queryKeys.myVerification(user!.id) })
        toast.success('Заявка отправлена')
        onClose()
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Заявка на проверку компании"
      description="Администратор проверит, что компания существует и вы её представляете. О решении придёт уведомление."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="verification-request-form" loading={pending}>
            Отправить
          </Button>
        </>
      }
    >
      <form id="verification-request-form" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field
          label="О компании"
          htmlFor="vr-message"
          required
          hint={`${message.trim().length} / 2000. Чем занимается компания, ваша должность, как с вами связаться для проверки.`}
        >
          <Textarea id="vr-message" rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        <Field label="Ссылки" hint="Сайт, страницы в соцсетях, запись в реестре — до 5 ссылок">
          <div className="space-y-2">
            {links.map((l, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  type="url"
                  aria-label={`Ссылка ${i + 1}`}
                  placeholder="https://"
                  maxLength={300}
                  value={l}
                  onChange={(e) => setLinks((s) => s.map((x, j) => (j === i ? e.target.value : x)))}
                />
                {links.length > 1 && (
                  <Button type="button" size="icon" variant="ghost" aria-label="Убрать ссылку" onClick={() => setLinks((s) => s.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            ))}
            {links.length < MAX_LINKS && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setLinks((s) => [...s, ''])}>
                <Plus className="size-4" /> Добавить ссылку
              </Button>
            )}
          </div>
        </Field>
      </form>
    </Modal>
  )
}
