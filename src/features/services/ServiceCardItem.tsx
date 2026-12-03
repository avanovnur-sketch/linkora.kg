import { Link } from 'react-router'
import { BadgeCheck, Clock, Store } from 'lucide-react'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { serviceCategoryLabel } from '@/constants/services'
import { ROUTES } from '@/constants/routes'
import type { ServiceCard } from '@/types/services'
import { formatDelivery, formatServicePrice } from './format'
import { RatingSummary } from './RatingStars'
import { ServiceFavoriteButton } from './ServiceFavoriteButton'

export function ServiceCardItem({ service: s }: { service: ServiceCard }) {
  return (
    <Card className="group relative flex flex-col overflow-hidden transition-colors hover:border-border-strong">
      <div className="relative aspect-[16/10] bg-surface-2">
        {s.cover ? (
          <img src={s.cover} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-subtle">
            <Store className="size-8" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge className="bg-surface/90 backdrop-blur">{serviceCategoryLabel(s.category)}</Badge>
          {s.kind === 'product' && <Badge tone="primary">Товар</Badge>}
        </div>
        <div className="absolute right-2 top-2 z-10 rounded-full bg-surface/90 backdrop-blur">
          <ServiceFavoriteButton key={String(s.is_favorite)} offerId={s.id} initial={s.is_favorite} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center gap-2 text-[13px]">
          <Avatar src={s.seller.avatar_url} name={s.seller.name} size={22} square={s.seller.account_type === 'company'} />
          <span className="truncate text-muted">{s.seller.name}</span>
          {s.seller.is_verified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Подтверждён" />}
        </div>
        <h3 className="mt-2 text-[16px] font-semibold leading-snug">
          <Link to={ROUTES.serviceDetail(s.id)} className="after:absolute after:inset-0 hover:text-primary">
            {s.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-[13.5px] text-muted">{s.summary}</p>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <RatingSummary rating={s.rating} count={s.reviews_count} />
            <span className="flex items-center gap-1 text-subtle">
              <Clock className="size-3.5" aria-hidden /> {formatDelivery(s.delivery_days)}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2 border-t border-border pt-3">
            <p className="text-[16px] font-bold">{formatServicePrice(s)}</p>
            {s.orders_count > 0 && <span className="text-[12px] text-subtle">Выполнено: {s.orders_count}</span>}
          </div>
        </div>
      </div>
    </Card>
  )
}
