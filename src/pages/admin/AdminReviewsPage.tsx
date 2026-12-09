import { useState } from 'react'
import { Link } from 'react-router'
import { ExternalLink, EyeOff, Flag, RotateCcw, Star, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useConfirm } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Badge, Card, PageHeader } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { AdminListView } from '@/features/admin/AdminListView'
import { useAdminAction, useAdminList } from '@/features/admin/hooks'
import { formatDate } from '@/features/admin/labels'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { UserLine } from '@/features/public-profile/SocialProof'
import { cn } from '@/lib/cn'
import { adminService } from '@/services/admin.service'
import type { AdminCompanyReview } from '@/types/admin'

type Filter = 'all' | 'published' | 'hidden'
const TABS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'published', label: 'Опубликованные' },
  { id: 'hidden', label: 'Скрытые' },
]

const RELATION: Record<string, string> = {
  employee: 'Сотрудник',
  former_employee: 'Бывший сотрудник',
  intern: 'Стажёр',
  contractor: 'Подрядчик',
  candidate: 'Кандидат',
}

export default function AdminReviewsPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const status = filter === 'all' ? null : filter
  const { q, items, count } = useAdminList('company-reviews', filter, (offset) => adminService.companyReviews(status, offset))

  return (
    <>
      <PageHeader
        title="Отзывы о работодателях"
        description="Отзывы публикуются сразу. Скрывайте те, что нарушают правила: оскорбления, личные данные, реклама. Автора анонимного отзыва видите только вы."
      />
      <SegmentTabs label="Фильтр отзывов" className="mb-4 w-fit" tabs={TABS} value={filter} onChange={setFilter} />
      <AdminListView
        q={q}
        items={items}
        count={count}
        emptyIcon={<Star className="size-5" />}
        empty="Отзывов нет"
        render={(r) => <ReviewCard key={r.id} r={r} />}
      />
    </>
  )
}

function ReviewCard({ r }: { r: AdminCompanyReview }) {
  const confirm = useConfirm()
  const { run, busy } = useAdminAction()
  const pending = busy === r.id

  const hide = async () => {
    const ok = await confirm({ title: 'Скрыть отзыв?', description: 'Его перестанут видеть все, кроме автора и модераторов. Вернуть можно в любой момент.', confirmLabel: 'Скрыть' })
    if (ok) await run(r.id, () => adminService.moderateReview(r.id, 'hidden'), 'Отзыв скрыт')
  }

  return (
    <Card className={cn('p-5 sm:p-6', r.status === 'hidden' && 'border-warning/40')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex text-warning" aria-label={`Оценка ${r.rating} из 5`}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className={cn('size-4', i <= r.rating ? 'fill-current' : 'opacity-30')} />
          ))}
        </span>
        {r.status === 'hidden' && <Badge tone="warning">Скрыт</Badge>}
        {r.is_anonymous && <Badge>Анонимно</Badge>}
        {r.reports_open > 0 && (
          <Badge tone="danger">
            <Flag className="size-3" /> Жалоб: {r.reports_open}
          </Badge>
        )}
        <span className="ml-auto text-[12px] text-subtle">{formatDate(r.created_at)}</span>
      </div>

      <h3 className="mt-3 font-semibold">{r.title}</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-success">
            <ThumbsUp className="size-3.5" /> Плюсы
          </p>
          <p className="mt-1 line-clamp-6 whitespace-pre-line text-[13.5px] text-muted">{r.pros}</p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
            <ThumbsDown className="size-3.5" /> Минусы
          </p>
          <p className="mt-1 line-clamp-6 whitespace-pre-line text-[13.5px] text-muted">{r.cons}</p>
        </div>
      </div>
      {r.company_reply && (
        <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[13px] text-muted">
          <span className="font-medium text-fg">Ответ компании: </span>
          {r.company_reply}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-subtle">Компания</p>
          <UserLine user={r.company} size={32} />
        </div>
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-subtle">Автор{r.is_anonymous && ' (скрыт от всех)'}</p>
          <UserLine user={r.author} size={32} meta={[RELATION[r.relation] ?? r.relation, r.position].filter(Boolean).join(' · ')} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        {r.company.username && (
          <Link to={`${ROUTES.publicProfile(r.company.username)}?tab=employer-reviews`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline">
              <ExternalLink className="size-4" /> Открыть
            </Button>
          </Link>
        )}
        {r.status === 'published' ? (
          <Button size="sm" variant="danger" loading={pending} onClick={hide}>
            <EyeOff className="size-4" /> Скрыть
          </Button>
        ) : (
          <Button size="sm" variant="outline" loading={pending} onClick={() => run(r.id, () => adminService.moderateReview(r.id, 'published'), 'Отзыв снова опубликован')}>
            <RotateCcw className="size-4" /> Вернуть
          </Button>
        )}
      </div>
      {r.reports_open > 0 && (
        <p className="mt-2 text-[12px] text-subtle">Открытые жалобы на этот отзыв закрываются в разделе «Жалобы».</p>
      )}
    </Card>
  )
}
