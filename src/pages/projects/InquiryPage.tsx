import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BadgeDollarSign, Layers, MessagesSquare, Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { LICENSE_LABELS } from '@/constants/projects'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatDateTime } from '@/features/jobs/format'
import { formatOffer, formatPrice } from '@/features/projects/format'
import { ListingStatusBadge } from '@/features/projects/ListingStatusBadge'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { projectsService } from '@/services/projects.service'
import type { InquiryThread } from '@/types/projects'

const UUID = /^[0-9a-f-]{36}$/i

export default function InquiryPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys.inquiry(id),
    queryFn: () => projectsService.openInquiry(id),
    enabled: UUID.test(id),
    refetchInterval: 10_000,
  })
  usePageTitle(query.data?.listing.title)

  // Открытие помечает переписку прочитанной — обновим список
  const loaded = !!query.data
  useEffect(() => {
    if (loaded) void queryClient.invalidateQueries({ queryKey: queryKeys.inquiries(user!.id) })
  }, [loaded, queryClient, user])

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<MessagesSquare className="size-5" />}
        title="Переписка не найдена"
        action={
          <Link to={ROUTES.projectsInquiries}>
            <Button variant="outline" size="sm">
              Вся переписка
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <Thread thread={query.data} />
}

function Thread({ thread: t }: { thread: InquiryThread }) {
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [body, setBody] = useState('')
  const [offer, setOffer] = useState('')
  const [offerOpen, setOfferOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const canOffer = t.listing.license !== 'open_source'
  const lastId = t.messages.at(-1)?.id

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [lastId])

  const send = () =>
    run(async () => {
      setError(null)
      const text = body.trim()
      if (!text) return setError('Напишите сообщение')
      const digits = offer.replace(/\D/g, '')
      if (offerOpen && offer.trim() && !/^\d{1,9}$/.test(digits)) return setError('Введите сумму цифрами')
      try {
        await projectsService.sendMessage(t.id, text, offerOpen && digits ? Number(digits) : null)
        setBody('')
        setOffer('')
        setOfferOpen(false)
        await queryClient.invalidateQueries({ queryKey: queryKeys.inquiry(t.id) })
      } catch (e) {
        setError(getErrorMessage(e))
      }
    })

  // Последнее сообщение, которое собеседник уже видел
  const readUpTo = new Date(t.counterpart_read_at).getTime()

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to={ROUTES.projectsInquiries} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Вся переписка
      </Link>

      <Card className="flex items-center gap-3.5 p-4">
        <Link to={ROUTES.projectDetail(t.listing.id)} className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-2">
          {t.listing.cover ? (
            <img src={t.listing.cover} alt="" className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-subtle">
              <Layers className="size-5" />
            </div>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={ROUTES.projectDetail(t.listing.id)} className="block truncate font-semibold hover:text-primary">
            {t.listing.title}
          </Link>
          <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
            {formatPrice(t.listing)} · {LICENSE_LABELS[t.listing.license]}
            {t.listing.status !== 'published' && <ListingStatusBadge status={t.listing.status} />}
          </p>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <div className="text-right">
            <p className="text-[12px] text-subtle">{t.role === 'buyer' ? 'Продавец' : 'Покупатель'}</p>
            <p className="max-w-[160px] truncate text-sm font-medium">{t.counterpart.name}</p>
          </div>
          {t.counterpart.username ? (
            <Link to={ROUTES.publicProfile(t.counterpart.username)}>
              <Avatar src={t.counterpart.avatar_url} name={t.counterpart.name} size={36} square={t.counterpart.account_type === 'company'} />
            </Link>
          ) : (
            <Avatar src={t.counterpart.avatar_url} name={t.counterpart.name} size={36} square={t.counterpart.account_type === 'company'} />
          )}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <ol className="max-h-[60vh] space-y-3 overflow-y-auto pr-1" aria-label="Сообщения">
          {t.messages.map((m) => (
            <li key={m.id} className={cn('flex', m.is_mine ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14.5px]',
                  m.is_mine ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-surface-2',
                )}
              >
                {m.offer_price != null && (
                  <p
                    className={cn(
                      'mb-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[13px] font-semibold',
                      m.is_mine ? 'bg-white/15' : 'bg-warning-soft text-fg',
                    )}
                  >
                    <BadgeDollarSign className="size-4" /> Предложение: {formatOffer(m.offer_price, t.listing.currency)}
                  </p>
                )}
                <p className="whitespace-pre-line break-words">{m.body}</p>
                <p className={cn('mt-1 text-right text-[11px]', m.is_mine ? 'text-white/70' : 'text-subtle')}>
                  {formatDateTime(m.created_at)}
                  {m.is_mine && new Date(m.created_at).getTime() <= readUpTo && ' · прочитано'}
                </p>
              </div>
            </li>
          ))}
          <div ref={endRef} />
        </ol>
      </Card>

      <Card className="space-y-3 p-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Textarea
          aria-label="Сообщение"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Ваше сообщение… (Ctrl + Enter — отправить)"
        />
        {offerOpen && (
          <div className="flex items-center gap-2">
            <Input
              aria-label={`Сумма, ${t.listing.currency}`}
              inputMode="numeric"
              maxLength={12}
              value={offer}
              onChange={(e) => setOffer(e.target.value.replace(/[^\d\s]/g, ''))}
              placeholder={`Сумма, ${t.listing.currency}`}
              className="max-w-[220px]"
            />
            <span className="text-sm text-muted">{t.listing.currency}</span>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {canOffer ? (
            <Button variant="ghost" size="sm" onClick={() => setOfferOpen((v) => !v)} aria-expanded={offerOpen}>
              <BadgeDollarSign className="size-4" /> {offerOpen ? 'Без суммы' : t.role === 'buyer' ? 'Предложить цену' : 'Назвать цену'}
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={send} loading={pending}>
            <Send className="size-4" /> Отправить
          </Button>
        </div>
        <p className="text-[12px] text-subtle">
          Не передавайте пароли и данные банковских карт. Оплату и передачу кода согласуйте напрямую — безопасная сделка появится позже.
        </p>
      </Card>
    </div>
  )
}
