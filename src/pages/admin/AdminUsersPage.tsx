import { useState } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, MoreHorizontal, Search, Shield, ShieldCheck, ShieldOff, UsersRound } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Avatar, Badge, Card, PageHeader } from '@/components/ui/display'
import { Input } from '@/components/ui/inputs'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { ROUTES } from '@/constants/routes'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminAction, useAdminList } from '@/features/admin/hooks'
import { ACCOUNT_TYPE_LABEL, formatDate, ROLE_LABEL } from '@/features/admin/labels'
import { useAuth } from '@/features/auth/AuthProvider'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { adminService } from '@/services/admin.service'
import type { AdminUser } from '@/types/admin'

type TypeFilter = 'all' | 'developer' | 'company' | 'none'
const TABS: Array<{ id: TypeFilter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'developer', label: 'Специалисты' },
  { id: 'company', label: 'Компании' },
  { id: 'none', label: 'Без профиля' },
]

export default function AdminUsersPage() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const q = useDebouncedValue(search.trim(), 350)
  const list = useAdminList('users', { q, type }, (offset) => adminService.users(q, type === 'all' ? null : type, offset))

  return (
    <>
      <PageHeader title="Пользователи" description="Поиск по имени, @username или почте. Здесь же — роли модератора и администратора." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-80">
          <Input
            type="search"
            aria-label="Поиск пользователей"
            placeholder="Имя, @username или почта"
            leftIcon={<Search className="size-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <SegmentTabs label="Тип аккаунта" className="w-fit" tabs={TABS} value={type} onChange={setType} />
      </div>
      <AdminListView
        q={list.q}
        items={list.items}
        count={list.count}
        emptyIcon={<UsersRound className="size-5" />}
        empty="Никого не нашли"
        render={(u) => <UserRow key={u.id} u={u} />}
      />
    </>
  )
}

function UserRow({ u }: { u: AdminUser }) {
  const { user } = useAuth()
  const confirm = useConfirm()
  const { run, busy } = useAdminAction()
  const isMe = u.id === user?.id
  const isMod = u.roles.includes('moderator')
  const isAdmin = u.roles.includes('admin')
  const name = u.name || (u.username ? `@${u.username}` : 'Без имени')

  const setRole = async (role: 'moderator' | 'admin', on: boolean) => {
    const what = ROLE_LABEL[role].toLowerCase()
    const ok = await confirm({
      title: on ? `Назначить: ${what}?` : `Снять роль: ${what}?`,
      description: on
        ? role === 'admin'
          ? `${name} получит полный доступ к панели: пользователи, роли, проверка компаний, журнал.`
          : `${name} сможет разбирать жалобы и скрывать отзывы о работодателях.`
        : `${name} потеряет доступ к этим разделам панели.`,
      confirmLabel: on ? 'Назначить' : 'Снять',
      tone: on ? 'primary' : 'danger',
    })
    if (ok) await run(u.id, () => adminService.setRole(u.id, role, on), on ? 'Роль выдана' : 'Роль снята')
  }

  const setVerified = async (on: boolean) => {
    const ok = await confirm({
      title: on ? 'Поставить отметку «Подтверждённая компания»?' : 'Снять отметку «Подтверждённая компания»?',
      description: on ? 'Обычно отметку ставят по заявке компании в разделе «Проверка компаний».' : 'Отметка пропадёт из профиля и вакансий компании.',
      confirmLabel: on ? 'Поставить' : 'Снять',
      tone: on ? 'primary' : 'danger',
    })
    if (ok) await run(u.id, () => adminService.setCompanyVerified(u.id, on), on ? 'Компания подтверждена' : 'Отметка снята')
  }

  const items: MenuItem[] = [
    isMod
      ? { label: 'Снять роль модератора', icon: <ShieldOff />, onSelect: () => void setRole('moderator', false), danger: true }
      : { label: 'Назначить модератором', icon: <Shield />, onSelect: () => void setRole('moderator', true) },
  ]
  if (!isMe)
    items.push(
      isAdmin
        ? { label: 'Снять роль администратора', icon: <ShieldOff />, onSelect: () => void setRole('admin', false), danger: true }
        : { label: 'Назначить администратором', icon: <ShieldCheck />, onSelect: () => void setRole('admin', true) },
    )
  if (u.account_type === 'company' && u.is_verified !== null) {
    items.push({ type: 'separator' })
    items.push(
      u.is_verified
        ? { label: 'Снять отметку «Подтверждена»', icon: <BadgeCheck />, onSelect: () => void setVerified(false), danger: true }
        : { label: 'Отметить как подтверждённую', icon: <BadgeCheck />, onSelect: () => void setVerified(true) },
    )
  }

  const nameNode = (
    <span className="flex items-center gap-1 font-semibold">
      <span className="truncate">{name}</span>
      {u.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Подтверждённая компания" />}
    </span>
  )

  return (
    <Card className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
      <Avatar src={u.avatar_url} name={name} size={44} square={u.account_type === 'company'} />
      <div className="min-w-0 flex-1 basis-56">
        {u.username ? (
          <Link to={ROUTES.publicProfile(u.username)} className="hover:text-primary">
            {nameNode}
          </Link>
        ) : (
          nameNode
        )}
        <p className="truncate text-[13px] text-muted">
          {[u.username && `@${u.username}`, u.email].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge>{u.account_type ? ACCOUNT_TYPE_LABEL[u.account_type] : 'Тип не выбран'}</Badge>
          {u.account_type && !u.onboarding_completed && <Badge tone="warning">Профиль не заполнен</Badge>}
          {u.roles.map((r) => (
            <Badge key={r} tone="primary">
              {ROLE_LABEL[r]}
            </Badge>
          ))}
          {isMe && <Badge tone="success">Это вы</Badge>}
        </div>
      </div>
      <div className="text-[12px] text-subtle sm:text-right">
        <p>Регистрация: {formatDate(u.created_at)}</p>
        <p>Последний вход: {formatDate(u.last_sign_in_at)}</p>
      </div>
      <DropdownMenu
        label={`Действия: ${name}`}
        items={items}
        trigger={(p) => (
          <Button {...p} size="icon" variant="ghost" loading={busy === u.id} aria-label={`Действия: ${name}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        )}
      />
    </Card>
  )
}
