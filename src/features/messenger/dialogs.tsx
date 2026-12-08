import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AtSign, UsersRound, User } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/display'
import { Field, Input, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { REPORT_REASONS } from '@/constants/messenger'
import { ROUTES } from '@/constants/routes'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'
import type { ReportReason, ReportTarget } from '@/types/messenger'

const cleanUsername = (v: string) => v.trim().replace(/^@/, '').toLowerCase()

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description?: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => Promise<void> | void
  onClose: () => void
}) {
  const { run, pending } = useSubmitLock()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={pending}
            onClick={() =>
              void run(async () => {
                await onConfirm()
                onClose()
              })
            }
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {null}
    </Modal>
  )
}

export type ReportTargetState = { type: ReportTarget; id: string; label: string } | null

export function ReportDialog({ target, onClose }: { target: ReportTargetState; onClose: () => void }) {
  const toast = useToast()
  const [reason, setReason] = useState<ReportReason>('spam')
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!target) return
    setError(null)
    void run(async () => {
      try {
        await messengerService.report(target.type, target.id, reason, details.trim())
        toast.success('Жалоба отправлена. Спасибо, мы её рассмотрим.')
        setDetails('')
        onClose()
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title="Пожаловаться"
      description={target?.label}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form="report-form" variant="danger" loading={pending}>
            Отправить жалобу
          </Button>
        </>
      }
    >
      <form id="report-form" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <fieldset className="space-y-1.5">
          <legend className="mb-1.5 text-sm font-medium">Причина</legend>
          {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
            <label
              key={r}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors',
                reason === r ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface-2',
              )}
            >
              <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--primary)]" />
              {REPORT_REASONS[r]}
            </label>
          ))}
        </fieldset>
        <Field label="Комментарий" htmlFor="report-details" hint="Необязательно, до 1000 символов">
          <Textarea id="report-details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
        </Field>
        {target && ['message', 'user', 'chat'].includes(target.type) && (
          <p className="text-[12.5px] text-muted">
            Модератор увидит копию сообщения, даже если его удалят. Чтобы больше не получать сообщения, заблокируйте пользователя.
          </p>
        )}
      </form>
    </Modal>
  )
}

/** Новый личный чат или группа */
export function NewChatDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'direct' | 'group'>('direct')
  const [username, setUsername] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [members, setMembers] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const { run, pending } = useSubmitLock()

  const close = () => {
    setError(null)
    onClose()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    void run(async () => {
      try {
        const id =
          tab === 'direct'
            ? await messengerService.openDirect(cleanUsername(username))
            : await messengerService.createGroup(title.trim(), members.map(cleanUsername), description.trim())
        void queryClient.invalidateQueries({ queryKey: queryKeys.messengerAll() })
        setUsername('')
        setTitle('')
        setDescription('')
        setMembers([])
        close()
        navigate(ROUTES.chat(id))
      } catch (err) {
        setError(getErrorMessage(err))
      }
    })
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Новый чат"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Отмена
          </Button>
          <Button
            type="submit"
            form="new-chat-form"
            loading={pending}
            disabled={tab === 'direct' ? !cleanUsername(username) : !title.trim()}
          >
            {tab === 'direct' ? 'Открыть чат' : 'Создать группу'}
          </Button>
        </>
      }
    >
      <div role="tablist" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['direct', 'Личный', User],
            ['group', 'Группа', UsersRound],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id)
              setError(null)
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors',
              tab === id ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      <form id="new-chat-form" onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        {tab === 'direct' ? (
          <Field label="Имя пользователя" htmlFor="chat-username" hint="Указано в адресе профиля: linkora…/u/имя">
            <Input
              id="chat-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              leftIcon={<AtSign className="size-4" />}
              autoComplete="off"
            />
          </Field>
        ) : (
          <>
            <Field label="Название группы" htmlFor="group-title">
              <Input id="group-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Например, Команда проекта" />
            </Field>
            <Field label="Описание" htmlFor="group-desc" hint="Необязательно">
              <Textarea id="group-desc" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field label="Участники" htmlFor="group-members" hint="Имена пользователей через Enter. Можно добавить и позже.">
              <TagInput id="group-members" value={members} onChange={setMembers} placeholder="@username" max={50} maxLength={40} />
            </Field>
          </>
        )}
      </form>
    </Modal>
  )
}
