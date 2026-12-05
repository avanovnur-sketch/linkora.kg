import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Ban, Flag, LogOut, MoreHorizontal, Shield, ShieldOff, UserMinus, UserPlus, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge } from '@/components/ui/display'
import { Field, Input, Switch, Textarea } from '@/components/ui/inputs'
import { Modal } from '@/components/ui/Modal'
import { DropdownMenu } from '@/components/ui/Popover'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { ROLE_LABELS } from '@/constants/messenger'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { messengerService } from '@/services/messenger.service'
import type { ChatDetail, ChatMember, ChatSettings } from '@/types/messenger'
import { ConfirmDialog, type ReportTargetState } from './dialogs'
import { detailTitle } from './format'

type Confirm = { title: string; description?: string; label: string; action: () => Promise<void> } | null

export function ChatInfo({
  chat,
  open,
  onClose,
  onReport,
}: {
  chat: ChatDetail
  open: boolean
  onClose: () => void
  onReport: (t: ReportTargetState) => void
}) {
  const { user } = useAuth()
  const myId = user!.id
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirm, setConfirm] = useState<Confirm>(null)

  const isGroup = chat.kind === 'group'
  const isAdmin = chat.my_role === 'owner' || chat.my_role === 'admin'
  const peer = chat.members.find((m) => m.id !== myId)
  const title = detailTitle(chat, myId)
  const active = chat.members.filter((m) => m.active)

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.chat(chat.id) })
    void queryClient.invalidateQueries({ queryKey: queryKeys.chats(myId) })
    void queryClient.invalidateQueries({ queryKey: queryKeys.unreadTotal(myId) })
  }

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      refresh()
      if (ok) toast.success(ok)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const setting = (s: ChatSettings) => act(() => messengerService.settings(chat.id, s))

  const memberMenu = (m: ChatMember) => {
    const items = []
    if (chat.my_role === 'owner' && m.role !== 'owner') {
      items.push(
        m.role === 'admin'
          ? { label: 'Снять администратора', icon: <ShieldOff />, onSelect: () => void act(() => messengerService.setRole(chat.id, m.id, 'member')) }
          : { label: 'Сделать администратором', icon: <Shield />, onSelect: () => void act(() => messengerService.setRole(chat.id, m.id, 'admin')) },
      )
    }
    if (isAdmin && m.role !== 'owner' && (m.role !== 'admin' || chat.my_role === 'owner')) {
      items.push({
        label: 'Исключить из группы',
        icon: <UserMinus />,
        danger: true,
        onSelect: () =>
          setConfirm({
            title: `Исключить ${m.name}?`,
            label: 'Исключить',
            action: () => act(() => messengerService.removeMember(chat.id, m.id)),
          }),
      })
    }
    return items
  }

  return (
    <>
      <Modal open={open && !confirm} onClose={onClose} title={isGroup ? 'О группе' : 'О чате'} size="md">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            {isGroup ? (
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                <UsersRound className="size-6" />
              </span>
            ) : (
              <Avatar src={peer?.avatar_url} name={title} size={56} square={peer?.account_type === 'company'} />
            )}
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{title}</p>
              {isGroup ? (
                <p className="text-sm text-muted">{active.length} участн.</p>
              ) : peer?.username ? (
                <Link to={ROUTES.publicProfile(peer.username)} className="text-sm text-primary hover:underline">
                  @{peer.username} · открыть профиль
                </Link>
              ) : null}
            </div>
          </div>
          {isGroup && chat.description && <p className="whitespace-pre-line text-sm text-muted">{chat.description}</p>}

          <div className="space-y-3 rounded-xl border border-border p-4">
            <Switch checked={chat.is_muted} onChange={(v) => void setting({ muted: v })} label="Без звука" description="Не считать сообщения в счётчике непрочитанных" />
            <Switch checked={chat.is_pinned} onChange={(v) => void setting({ pinned: v })} label="Закрепить чат" description="Показывать вверху списка" />
            <Switch
              checked={chat.is_archived}
              onChange={(v) => void setting({ archived: v })}
              label="В архиве"
              description="Новое сообщение вернёт чат из архива, если не включено «Без звука»"
            />
          </div>

          {isGroup && isAdmin && <GroupEditForm chat={chat} onSaved={refresh} />}

          {isGroup && (
            <section>
              <h3 className="mb-2 text-sm font-semibold">Участники</h3>
              {isAdmin && <AddMembersForm chatId={chat.id} onAdded={refresh} />}
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {active.map((m) => {
                  const items = memberMenu(m)
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                      <Avatar src={m.avatar_url} name={m.name} size={36} square={m.account_type === 'company'} />
                      <div className="min-w-0 flex-1">
                        {m.username ? (
                          <Link to={ROUTES.publicProfile(m.username)} className="block truncate text-sm font-medium hover:text-primary">
                            {m.name}
                            {m.id === myId && <span className="text-subtle"> (вы)</span>}
                          </Link>
                        ) : (
                          <p className="truncate text-sm font-medium">{m.name}</p>
                        )}
                        {m.username && <p className="truncate text-[12px] text-subtle">@{m.username}</p>}
                      </div>
                      {m.role !== 'member' && <Badge tone={m.role === 'owner' ? 'primary' : 'neutral'}>{ROLE_LABELS[m.role]}</Badge>}
                      {items.length > 0 && (
                        <DropdownMenu
                          label="Действия с участником"
                          items={items}
                          side="auto"
                          trigger={(p) => (
                            <button {...p} type="button" aria-label="Действия" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2">
                              <MoreHorizontal className="size-4" />
                            </button>
                          )}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {isGroup ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setConfirm({
                      title: 'Покинуть группу?',
                      description:
                        chat.my_role === 'owner'
                          ? 'Вы владелец: группа перейдёт к администратору или самому давнему участнику.'
                          : 'Вернуться можно, только если вас снова добавят.',
                      label: 'Покинуть',
                      action: async () => {
                        try {
                          await messengerService.leave(chat.id)
                          void queryClient.invalidateQueries({ queryKey: queryKeys.messengerAll() })
                          onClose()
                          navigate(ROUTES.messages)
                        } catch (err) {
                          toast.error(getErrorMessage(err))
                        }
                      },
                    })
                  }
                >
                  <LogOut className="size-4" /> Покинуть группу
                </Button>
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => onReport({ type: 'chat', id: chat.id, label: `Группа «${title}»` })}>
                  <Flag className="size-4" /> Пожаловаться
                </Button>
              </>
            ) : peer ? (
              <>
                {chat.i_blocked ? (
                  <Button variant="outline" size="sm" onClick={() => void act(() => messengerService.unblock(peer.id), 'Пользователь разблокирован')}>
                    <Ban className="size-4" /> Разблокировать
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-danger"
                    onClick={() =>
                      setConfirm({
                        title: `Заблокировать ${peer.name}?`,
                        description: 'Вы не сможете писать друг другу, пока не снимете блокировку. Пользователь не получит уведомления.',
                        label: 'Заблокировать',
                        action: () => act(() => messengerService.block(peer.id), 'Пользователь заблокирован'),
                      })
                    }
                  >
                    <Ban className="size-4" /> Заблокировать
                  </Button>
                )}
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => onReport({ type: 'user', id: peer.id, label: peer.name })}>
                  <Flag className="size-4" /> Пожаловаться
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ''}
        description={confirm?.description}
        confirmLabel={confirm?.label ?? ''}
        danger
        onConfirm={() => confirm?.action()}
        onClose={() => setConfirm(null)}
      />
    </>
  )
}

function GroupEditForm({ chat, onSaved }: { chat: ChatDetail; onSaved: () => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(chat.title ?? '')
  const [description, setDescription] = useState(chat.description ?? '')
  const { run, pending } = useSubmitLock()
  const dirty = title.trim() !== (chat.title ?? '') || description.trim() !== (chat.description ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      try {
        await messengerService.updateGroup(chat.id, title.trim(), description.trim())
        onSaved()
        toast.success('Группа обновлена')
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Название" htmlFor="grp-title">
        <Input id="grp-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Описание" htmlFor="grp-desc">
        <Textarea id="grp-desc" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      {dirty && (
        <Button type="submit" size="sm" loading={pending} disabled={!title.trim()}>
          Сохранить
        </Button>
      )}
    </form>
  )
}

function AddMembersForm({ chatId, onAdded }: { chatId: string; onAdded: () => void }) {
  const toast = useToast()
  const [names, setNames] = useState<string[]>([])
  const { run, pending } = useSubmitLock()

  const add = () =>
    void run(async () => {
      try {
        const n = await messengerService.addMembers(
          chatId,
          names.map((v) => v.trim().replace(/^@/, '').toLowerCase()),
        )
        setNames([])
        onAdded()
        toast.success(n > 0 ? `Добавлено участников: ${n}` : 'Все уже в группе')
      } catch (err) {
        toast.error(getErrorMessage(err))
      }
    })

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <TagInput value={names} onChange={setNames} placeholder="Добавить: @username и Enter" max={50} maxLength={40} />
      </div>
      <Button size="sm" className="mt-1" onClick={add} disabled={!names.length} loading={pending}>
        <UserPlus className="size-4" /> Добавить
      </Button>
    </div>
  )
}
