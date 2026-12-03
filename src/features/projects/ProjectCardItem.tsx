import { Link } from 'react-router'
import { BadgeCheck, Layers, MonitorPlay } from 'lucide-react'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { categoryLabel, LICENSE_LABELS } from '@/constants/projects'
import { ROUTES } from '@/constants/routes'
import type { ProjectCard } from '@/types/projects'
import { formatPrice } from './format'
import { ProjectFavoriteButton } from './ProjectFavoriteButton'

export function ProjectCardItem({ project: p }: { project: ProjectCard }) {
  return (
    <Card className="group relative flex flex-col overflow-hidden transition-colors hover:border-border-strong">
      <div className="relative aspect-[16/10] bg-surface-2">
        {p.cover ? (
          <img src={p.cover} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-subtle">
            <Layers className="size-8" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge className="bg-surface/90 backdrop-blur">{categoryLabel(p.category)}</Badge>
          {p.status === 'sold' && <Badge tone="primary">Продан</Badge>}
        </div>
        <div className="absolute right-2 top-2 z-10 rounded-full bg-surface/90 backdrop-blur">
          <ProjectFavoriteButton key={String(p.is_favorite)} listingId={p.id} initial={p.is_favorite} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="text-[16px] font-semibold leading-snug">
          <Link to={ROUTES.projectDetail(p.id)} className="after:absolute after:inset-0 hover:text-primary">
            {p.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-[13.5px] text-muted">{p.summary}</p>

        {p.technologies.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {p.technologies.slice(0, 4).map((t) => (
              <li key={t} className="rounded-lg bg-surface-2 px-2 py-0.5 text-[12px] text-muted">
                {t}
              </li>
            ))}
            {p.technologies.length > 4 && <li className="px-1 py-0.5 text-[12px] text-subtle">+{p.technologies.length - 4}</li>}
          </ul>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-2">
            <p className="text-[16px] font-bold">{formatPrice(p)}</p>
            <span className="flex items-center gap-1.5 text-[12px] text-subtle">
              {p.has_demo && <MonitorPlay className="size-3.5" aria-label="Есть демо" />}
              {LICENSE_LABELS[p.license]}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-[13px]">
            <Avatar src={p.seller.avatar_url} name={p.seller.name} size={22} square={p.seller.account_type === 'company'} />
            <span className="truncate text-muted">{p.seller.name}</span>
            {p.seller.is_verified && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-label="Подтверждён" />}
          </div>
        </div>
      </div>
    </Card>
  )
}
