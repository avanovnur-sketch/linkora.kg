import { Link } from 'react-router'
import { Lock, UsersRound } from 'lucide-react'
import { AnimatedProfileCover } from '@/components/ui/AnimatedWaves'
import { Badge, Card } from '@/components/ui/display'
import { Skeleton } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { communityService } from '@/services/community.service'
import type { Group } from '@/types/community'
import { formatCount, plural } from './format'
import { GroupAvatar } from './GroupAvatar'

export function GroupStateBadge({ state }: { state: Group['my_state'] }) {
  if (state === 'owner') return <Badge tone="primary">Вы владелец</Badge>
  if (state === 'admin') return <Badge tone="primary">Вы администратор</Badge>
  if (state === 'member') return <Badge tone="success">Вы участник</Badge>
  if (state === 'pending') return <Badge tone="warning">Заявка отправлена</Badge>
  return null
}

export function GroupCard({ group }: { group: Group }) {
  return (
    <Card className="group/card relative flex flex-col overflow-hidden transition-shadow hover:shadow-card">
      {group.cover ? (
        <div aria-hidden className="h-20 bg-cover bg-center" style={{ backgroundImage: `url(${communityService.imageUrl(group.cover)})` }} />
      ) : (
        <AnimatedProfileCover className="h-20" />
      )}
      <div className="flex flex-1 flex-col px-4 pb-4">
        <GroupAvatar group={group} size={56} className="relative -mt-7 ring-4 ring-surface" />
        <h3 className="mt-2 flex items-center gap-1.5 font-semibold">
          <Link to={ROUTES.communityGroup(group.slug)} className="min-w-0 truncate after:absolute after:inset-0 group-hover/card:text-primary">
            {group.name}
          </Link>
          {group.visibility === 'closed' && <Lock className="size-3.5 shrink-0 text-muted" aria-label="Закрытая группа" />}
        </h3>
        <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-subtle">
          <UsersRound className="size-3.5" /> {formatCount(group.members_count)}{' '}
          {plural(group.members_count, 'участник', 'участника', 'участников')}
          {' · '}
          {group.visibility === 'closed' ? 'закрытая' : 'открытая'}
        </p>
        {group.description && <p className="mt-2 line-clamp-2 text-[13px] text-muted">{group.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
          <GroupStateBadge state={group.my_state} />
          {group.tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11.5px] text-muted">
              #{t}
            </span>
          ))}
        </div>
      </div>
    </Card>
  )
}

export function GroupCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="h-20 w-full rounded-none" />
      <div className="space-y-2 px-4 pb-4">
        <Skeleton className="-mt-7 size-14 rounded-xl" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-full" />
      </div>
    </Card>
  )
}
