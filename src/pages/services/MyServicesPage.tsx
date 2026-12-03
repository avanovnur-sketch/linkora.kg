import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Eye, MoreHorizontal, Pencil, Plus, RotateCcw, ShoppingBag, Store, Trash2 } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu, type MenuItem } from '@/components/ui/Popover'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { OFFER_STATUS_LABELS, SERVICE_KIND_LABELS, serviceCategoryLabel } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { formatServicePrice } from '@/features/services/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { Enums, ServiceOfferRow } from '@/types/database'

const STATUS_TONES = { draft: 'neutral', published: 'success', sold: 'primary', archived: 'warning' } as const

/** Панель продавца: услуги и товары */
export default function MyServicesPage() {
  const { user, profile } = useAuth()
  const query = useQuery({ queryKey: queryKeys.myServices(user!.id), queryFn: () => marketService.listMine(user!.id) })

  return (
    <>
      <PageHeader
        title="Мои услуги"
        description="Услуги и цифровые товары, которые вы продаёте."
        action={
          <div className="flex gap-2">
            {profile?.username && (
              <Link to={ROUTES.serviceSeller(profile.username)}>
                <Button variant="outline">Моя витрина</Button>
              </Link>
            )}
            <Link to={ROUTES.servicesNew}>
              <Button>
                <Plus className="size-4" /> Разместить услугу
              </Button>
            </Link>
          </div>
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
          icon={<Store className="size-5" />}
          title="У вас пока нет услуг"
          description="Разместите услугу (например, разработку лендинга) или цифровой товар (шаблон, UI-кит)."
          action={
            <Link to={ROUTES.servicesNew}>
              <Button size="sm">
                <Plus className="size-4" /> Разместить услугу
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {query.data.map((o) => (
            <OfferRow key={o.id} offer={o} />
          ))}
        </div>
      )}
    </>
  )
}

function OfferRow({ offer: o }: { offer: ServiceOfferRow }) {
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
      await queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  const setStatus = (s: Enums<'listing_status'>, msg: string) => act(() => marketService.setStatus(o.id, s), msg)

  const archive = async () => {
    const ok = await confirm({
      title: 'Снять услугу с продажи?',
      description: 'Она пропадёт из каталога. Текущие заказы продолжатся, вернуть в продажу можно в любой момент.',
      confirmLabel: 'Снять',
      tone: 'primary',
    })
    if (ok) await setStatus('archived', 'Услуга снята с продажи')
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Удалить услугу?', description: 'Услуга будет удалена безвозвратно.' })
    if (ok) await act(() => marketService.remove(o.id), 'Услуга удалена')
  }

  const items: MenuItem[] = [
    { label: 'Открыть', icon: <Eye className="size-4" />, onSelect: () => navigate(ROUTES.serviceDetail(o.id)) },
    { label: 'Редактировать', icon: <Pencil className="size-4" />, onSelect: () => navigate(ROUTES.serviceEdit(o.id)) },
  ]
  if (o.status === 'published') items.push({ label: 'Снять с продажи', icon: <Archive className="size-4" />, onSelect: archive })
  if (o.status === 'archived') {
    items.push({ label: 'Вернуть в продажу', icon: <RotateCcw className="size-4" />, onSelect: () => setStatus('published', 'Услуга снова в продаже') })
  }
  items.push({ type: 'separator' }, { label: 'Удалить', icon: <Trash2 className="size-4" />, onSelect: remove, danger: true })

  return (
    <Card className="flex gap-4 p-4 sm:p-5">
      <Link to={ROUTES.serviceDetail(o.id)} className="hidden h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2 sm:block">
        {o.images[0] ? (
          <img src={o.images[0]} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-subtle">
            <Store className="size-6" />
          </div>
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={ROUTES.serviceDetail(o.id)} className="text-[16px] font-semibold hover:text-primary">
                {o.title}
              </Link>
              <Badge tone={STATUS_TONES[o.status]}>{OFFER_STATUS_LABELS[o.status]}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              {formatServicePrice(o)} · {SERVICE_KIND_LABELS[o.kind]} · {serviceCategoryLabel(o.category)}
            </p>
            <p className="mt-1 text-[13px] text-subtle">
              {o.published_at ? `Опубликовано ${formatPublished(o.published_at)}` : `Создано ${formatPublished(o.created_at)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {o.status === 'draft' ? (
              <Button size="sm" loading={busy} onClick={() => setStatus('published', 'Услуга опубликована')}>
                Опубликовать
              </Button>
            ) : (
              <Link to={`${ROUTES.servicesOrders}?tab=seller`}>
                <Button variant="outline" size="sm">
                  <ShoppingBag className="size-4" /> Заказы
                </Button>
              </Link>
            )}
            <DropdownMenu
              label="Действия с услугой"
              trigger={(props) => (
                <Button {...props} variant="ghost" size="icon" aria-label="Действия с услугой" disabled={busy}>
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
