import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Layers, MessagesSquare } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar, Card, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { formatOffer } from '@/features/projects/format'
import { ListingStatusBadge } from '@/features/projects/ListingStatusBadge'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { projectsService } from '@/services/projects.service'
import type { InquirySummary } from '@/types/projects'

type Tab = 'all' | 'buyer' | 'seller'

export default function InquiriesPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('all')
  const query = useQuery({
    queryKey: queryKeys.inquiries(user!.id),
    queryFn: () => projectsService.myInquiries(),
    refetchInterval: 30_000,
  })
  const all = query.data ?? []
  const list = tab === 'all' ? all : all.filter((i) => i.role === tab)
  const count = (t: Tab) => (t === 'all' ? all : all.filter((i) => i.role === t)).filter((i) => i.unread).length

  return (
    <>
      <PageHeader title="Переписка по проектам" description="Вопросы продавцам, ответы покупателям и обсуждение цены." />
      {query.isPending ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="size-5" />}
          title="Переписок пока нет"
          description="Напишите продавцу со страницы проекта — диалог появится здесь. Сюда же приходят вопросы покупателей по вашим проектам."
          action={
            <Link to={ROUTES.projects}>
              <Button size="sm">Смотреть проекты</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="inline-flex rounded-xl border border-border bg-surface p-1" role="tablist">
            {(
              [
                ['all', 'Все'],
                ['buyer', 'Покупаю'],
                ['seller', 'Продаю'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
                  tab === id ? 'bg-primary-soft text-primary' : 'text-muted hover:text-fg',
                )}
              >
                {label}
                {count(id) > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[11px] text-white">{count(id)}</span>}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Здесь пока пусто.</p>
          ) : (
            <Card className="divide-y divide-border overflow-hidden">
              {list.map((i) => (
                <InquiryRow key={i.id} inquiry={i} />
              ))}
            </Card>
          )}
        </div>
      )}
    </>
  )
}

function InquiryRow({ inquiry: i }: { inquiry: InquirySummary }) {
  const m = i.last_message
  return (
    <Link
      to={ROUTES.projectInquiry(i.id)}
      className={cn('flex gap-3.5 px-4 py-4 transition-colors hover:bg-surface-2 sm:px-5', i.unread && 'bg-primary-soft/40')}
    >
      <div className="relative shrink-0">
        <div className="size-12 overflow-hidden rounded-lg border border-border bg-surface-2">
          {i.listing.cover ? (
            <img src={i.listing.cover} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-subtle">
              <Layers className="size-5" />
            </div>
          )}
        </div>
        <Avatar
          src={i.counterpart.avatar_url}
          name={i.counterpart.name}
          size={22}
          square={i.counterpart.account_type === 'company'}
          className="absolute -bottom-1.5 -right-1.5 ring-2 ring-surface"
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn('truncate text-[15px]', i.unread ? 'font-semibold' : 'font-medium')}>{i.listing.title}</p>
          <span className="shrink-0 text-[12px] text-subtle">{formatPublished(i.last_message_at)}</span>
        </div>
        <p className="flex items-center gap-1.5 truncate text-[13px] text-muted">
          {i.role === 'buyer' ? 'Продавец' : 'Покупатель'}: {i.counterpart.name}
          {i.listing.status !== 'published' && <ListingStatusBadge status={i.listing.status} />}
        </p>
        {m && (
          <p className={cn('mt-0.5 truncate text-[13px]', i.unread ? 'text-fg' : 'text-subtle')}>
            {m.is_mine && 'Вы: '}
            {m.offer_price != null && `Предложение ${formatOffer(m.offer_price, i.listing.currency)} · `}
            {m.body}
          </p>
        )}
      </div>
      {i.unread && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Непрочитано" />}
    </Link>
  )
}
