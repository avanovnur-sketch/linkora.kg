import { useState } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Reply } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/display'
import { Textarea } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { formatPublished } from '@/features/jobs/format'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'
import type { ServiceReview } from '@/types/services'
import { Stars } from './RatingStars'

/** Отзыв покупателя. Продавец (canReply) может один раз ответить. */
export function ReviewItem({ review: r, showOffer, canReply }: { review: ServiceReview; showOffer?: boolean; canReply?: boolean }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')

  const send = () =>
    run(async () => {
      if (!reply.trim()) return
      try {
        await marketService.replyReview(r.id, reply)
        toast.success('Ответ опубликован')
        setOpen(false)
        await queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })

  return (
    <article className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <Avatar src={r.author.avatar_url} name={r.author.name} size={36} square={r.author.account_type === 'company'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium">{r.author.name}</p>
            <span className="text-[12px] text-subtle">{formatPublished(r.created_at)}</span>
          </div>
          <Stars value={r.rating} />
          {showOffer && r.offer.title && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              Услуга: <Link to={ROUTES.serviceDetail(r.offer.id)} className="hover:text-primary">{r.offer.title}</Link>
            </p>
          )}
          {r.body && <p className="mt-1.5 whitespace-pre-line text-[14px]">{r.body}</p>}
          {r.seller_reply && (
            <div className="mt-2.5 rounded-xl bg-surface-2 px-3.5 py-2.5">
              <p className="text-[12px] font-medium text-subtle">Ответ продавца</p>
              <p className="mt-0.5 whitespace-pre-line text-[13.5px]">{r.seller_reply}</p>
            </div>
          )}
          {canReply && !r.seller_reply && (
            <div className="mt-2">
              {open ? (
                <div className="space-y-2">
                  <Textarea aria-label="Ответ на отзыв" rows={3} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={send} loading={pending} disabled={!reply.trim()}>
                      Ответить
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                      Отмена
                    </Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
                  <Reply className="size-4" /> Ответить на отзыв
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
