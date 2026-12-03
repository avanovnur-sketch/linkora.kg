import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, BadgeDollarSign, Eye, Layers, MessagesSquare, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { categoryLabel, LICENSE_LABELS } from '@/constants/projects'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { formatPrice } from '@/features/projects/format'
import { ListingStatusBadge } from '@/features/projects/ListingStatusBadge'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { projectsService } from '@/services/projects.service'
import type { Enums, ProjectListingRow } from '@/types/database'

export default function MyProjectsPage() {
  const { user } = useAuth()
  const query = useQuery({ queryKey: queryKeys.myProjects(user!.id), queryFn: () => projectsService.listMine(user!.id) })

  return (
    <>
      <PageHeader
        title="Мои проекты"
        description="Проекты, которые вы продаёте: черновики, в продаже, проданные и снятые."
        action={
          <Link to={ROUTES.projectsNew}>
            <Button>
              <Plus className="size-4" /> Продать проект
            </Button>
          </Link>
        }
      />
      {query.isPending ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={<Layers className="size-5" />}
          title="Вы ещё не выставили проекты"
          description="Выставьте готовый сайт, приложение или шаблон — можно взять проект из портфолио."
          action={
            <Link to={ROUTES.projectsNew}>
              <Button size="sm">
                <Plus className="size-4" /> Продать проект
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {query.data.map((l) => (
            <ListingRow key={l.id} listing={l} />
          ))}
        </div>
      )}
    </>
  )
}

function ListingRow({ listing: l }: { listing: ProjectListingRow }) {
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true)
    try {
      await fn()
      toast.success(success)
      await queryClient.invalidateQueries({ queryKey: queryKeys.projectsAll() })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const setStatus = (s: Enums<'listing_status'>, msg: string) => act(() => projectsService.setStatus(l.id, s), msg)

  const archive = async () => {
    const ok = await confirm({
      title: 'Снять проект с продажи?',
      description: 'Он пропадёт из каталога. Переписка с покупателями сохранится, вернуть в продажу можно в любой момент.',
      confirmLabel: 'Снять',
      tone: 'primary',
    })
    if (ok) await setStatus('archived', 'Проект снят с продажи')
  }
  const markSold = async () => {
    const ok = await confirm({
      title: 'Отметить проданным?',
      description: 'Проект останется в каталоге с пометкой «Продан», новые покупатели не смогут написать вам по нему.',
      confirmLabel: 'Отметить',
      tone: 'primary',
    })
    if (ok) await setStatus('sold', 'Проект отмечен проданным')
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Удалить проект?', description: 'Объявление будет удалено безвозвратно.' })
    if (ok) await act(() => projectsService.remove(l.id), 'Проект удалён')
  }

  const items: MenuItem[] = [
    { label: 'Открыть', icon: <Eye className="size-4" />, onSelect: () => navigate(ROUTES.projectDetail(l.id)) },
    { label: 'Редактировать', icon: <Pencil className="size-4" />, onSelect: () => navigate(ROUTES.projectEdit(l.id)) },
  ]
  if (l.status === 'published') {
    if (l.license === 'exclusive') items.push({ label: 'Отметить проданным', icon: <BadgeDollarSign className="size-4" />, onSelect: markSold })
    items.push({ label: 'Снять с продажи', icon: <Archive className="size-4" />, onSelect: archive })
  }
  if (l.status === 'archived' || l.status === 'sold') {
    items.push({
      label: 'Вернуть в продажу',
      icon: <RotateCcw className="size-4" />,
      onSelect: () => setStatus('published', 'Проект снова в продаже'),
    })
  }
  items.push({ type: 'separator' }, { label: 'Удалить', icon: <Trash2 className="size-4" />, onSelect: remove, danger: true })

  return (
    <Card className="flex gap-4 p-4 sm:p-5">
      <Link to={ROUTES.projectDetail(l.id)} className="hidden h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2 sm:block">
        {l.screenshots[0] ? (
          <img src={l.screenshots[0]} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-subtle">
            <Layers className="size-6" />
          </div>
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={ROUTES.projectDetail(l.id)} className="text-[16px] font-semibold hover:text-primary">
                {l.title}
              </Link>
              <ListingStatusBadge status={l.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {formatPrice(l)} · {LICENSE_LABELS[l.license]} · {categoryLabel(l.category)}
            </p>
            <p className="mt-1 text-[13px] text-subtle">
              {l.published_at ? `Опубликован ${formatPublished(l.published_at)}` : `Создан ${formatPublished(l.created_at)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {l.status === 'draft' ? (
              <Button size="sm" loading={busy} onClick={() => setStatus('published', 'Проект опубликован')}>
                Опубликовать
              </Button>
            ) : (
              <Link to={ROUTES.projectsInquiries}>
                <Button variant="outline" size="sm">
                  <MessagesSquare className="size-4" /> Переписка
                </Button>
              </Link>
            )}
            <DropdownMenu
              label="Действия с проектом"
              trigger={(props) => (
                <Button {...props} variant="ghost" size="icon" aria-label="Действия с проектом" disabled={busy}>
                  <MoreHorizontal className="size-5" />
                </Button>
              )}
              items={items}
            />
          </div>
        </div>
      </div>
    </Card>
  )
}
