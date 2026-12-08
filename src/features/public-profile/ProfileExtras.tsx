import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  ImagePlus,
  Layers,
  Quote,
  Star,
  Store,
  Trash2,
  UsersRound,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { DropdownMenu } from '@/components/ui/Popover'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CourseCardItem } from '@/features/courses/CourseCardItem'
import { JobCardItem } from '@/features/jobs/JobCardItem'
import { ProjectCardItem } from '@/features/projects/ProjectCardItem'
import { ReviewItem } from '@/features/services/ReviewItem'
import { ServiceCardItem } from '@/features/services/ServiceCardItem'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import { jobsService } from '@/services/jobs.service'
import { marketService } from '@/services/market.service'
import { profileService } from '@/services/profile.service'
import { projectsService } from '@/services/projects.service'
import { BUCKET_RULES } from '@/services/storage.service'
import type { ProfileStats } from '@/types/public-profile'

const PAGE = 12

/**
 * Цифры профиля — только то, что платформа знает наверняка.
 * Нулевые показатели не показываем, чтобы не создавать ощущение пустоты.
 */
export function ProfileStatsBar({ stats }: { stats: ProfileStats }) {
  const items: Array<{ icon: ReactNode; value: ReactNode; label: string }> = []
  if (stats.completed_orders > 0) items.push({ icon: <CheckCircle2 />, value: stats.completed_orders, label: 'выполнено заказов' })
  if (stats.rating != null && stats.reviews > 0)
    items.push({ icon: <Star />, value: stats.rating.toFixed(1), label: `рейтинг · ${stats.reviews} отз.` })
  if (stats.clients > 0) items.push({ icon: <UsersRound />, value: stats.clients, label: 'клиентов' })
  if (stats.services > 0) items.push({ icon: <Store />, value: stats.services, label: 'услуг в продаже' })
  if (stats.projects > 0) items.push({ icon: <Layers />, value: stats.projects, label: stats.projects_sold ? `проектов · ${stats.projects_sold} продано` : 'проектов' })
  if (stats.courses_taught > 0) items.push({ icon: <BookOpen />, value: stats.courses_taught, label: 'курсов автора' })
  if (stats.students > 0) items.push({ icon: <GraduationCap />, value: stats.students, label: 'учеников' })
  if (stats.courses_completed) items.push({ icon: <GraduationCap />, value: stats.courses_completed, label: 'курсов пройдено' })
  if (stats.jobs_open > 0) items.push({ icon: <Briefcase />, value: stats.jobs_open, label: 'открытых вакансий' })
  if (stats.groups > 0) items.push({ icon: <UsersRound />, value: stats.groups, label: 'групп' })
  if (stats.recommendations > 0) items.push({ icon: <Quote />, value: stats.recommendations, label: 'рекомендаций' })
  if (stats.employer_rating != null && stats.employer_reviews > 0)
    items.push({ icon: <Building2 />, value: stats.employer_rating.toFixed(1), label: `оценка сотрудников · ${stats.employer_reviews} отз.` })
  if (items.length === 0) return null

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((it) => (
        <Card key={it.label} className="flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary [&>svg]:size-5">{it.icon}</span>
          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight">{it.value}</p>
            <p className="truncate text-[12.5px] text-muted">{it.label}</p>
          </div>
        </Card>
      ))}
    </div>
  )
}

type Paged<T> = { total: number; items: T[] }

/** Список карточек из каталога раздела с подгрузкой */
function ListingTab<T extends { id: string }>({
  queryKey,
  fetch,
  render,
  empty,
  footer,
}: {
  queryKey: readonly unknown[]
  fetch: (offset: number) => Promise<Paged<T>>
  render: (item: T) => ReactNode
  empty: string
  footer?: ReactNode
}) {
  const q = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetch(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === PAGE ? loaded : undefined
    },
  })
  if (q.isPending)
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  const items = q.data.pages.flatMap((p) => p.items)
  if (items.length === 0) return <p className="text-sm text-muted">{empty}</p>
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">{items.map((it) => <div key={it.id}>{render(it)}</div>)}</div>
      <div className="flex flex-wrap justify-center gap-2">
        {q.hasNextPage && (
          <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Показать ещё
          </Button>
        )}
        {footer}
      </div>
    </div>
  )
}

export function ProfileServices({ username }: { username: string }) {
  return (
    <ListingTab
      queryKey={[...queryKeys.servicesAll(), 'profile', username]}
      fetch={(offset) => marketService.search({ sellerUsername: username }, offset, PAGE)}
      render={(s) => <ServiceCardItem service={s} />}
      empty="Сейчас нет услуг в продаже."
      footer={
        <Link to={ROUTES.serviceSeller(username)}>
          <Button variant="ghost">Витрина продавца</Button>
        </Link>
      }
    />
  )
}

export function ProfileProjects({ username }: { username: string }) {
  return (
    <ListingTab
      queryKey={[...queryKeys.projectsSeller(username), 'profile']}
      fetch={(offset) => projectsService.search({ sellerUsername: username }, offset, PAGE)}
      render={(p) => <ProjectCardItem project={p} />}
      empty="Проектов в продаже пока нет."
    />
  )
}

export function ProfileCourses({ username }: { username: string }) {
  return (
    <ListingTab
      queryKey={[...queryKeys.coursesAll(), 'profile', username]}
      fetch={(offset) => coursesService.search({ authorUsername: username }, offset, PAGE)}
      render={(c) => <CourseCardItem course={c} />}
      empty="Опубликованных курсов пока нет."
    />
  )
}

export function ProfileJobs({ username }: { username: string }) {
  return (
    <ListingTab
      queryKey={['jobs', 'profile', username]}
      fetch={(offset) => jobsService.search({ companyUsername: username }, offset, PAGE)}
      render={(j) => <JobCardItem job={j} />}
      empty="Открытых вакансий нет."
    />
  )
}

/** Отзывы покупателей услуг — только по выполненным заказам */
export function ProfileReviews({ username }: { username: string }) {
  const { user } = useAuth()
  const q = useQuery({
    queryKey: queryKeys.servicesSeller(username, user?.id ?? null),
    queryFn: () => marketService.seller(username),
  })
  if (q.isPending) return <SkeletonCard />
  if (q.isError) return <ErrorState description={getErrorMessage(q.error)} onRetry={() => q.refetch()} />
  const s = q.data
  if (!s || s.reviews.length === 0) return <p className="text-sm text-muted">Отзывов пока нет.</p>
  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[13px] text-muted">Отзывы оставляют только покупатели после выполненного заказа.</p>
      <div className="mt-2 divide-y divide-border">
        {s.reviews.map((r) => (
          <ReviewItem key={r.id} review={r} showOffer canReply={user?.id === s.seller.id} />
        ))}
      </div>
    </Card>
  )
}

/** Кнопка владельца на обложке: загрузить или убрать свою картинку */
export function CoverControl({ userId, hasCover }: { userId: string; hasCover: boolean }) {
  const toast = useToast()
  const qc = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const save = async (file: File | null) => {
    setBusy(true)
    try {
      await profileService.setCover(userId, file)
      toast.success(file ? 'Обложка обновлена' : 'Обложка убрана — снова живые волны')
      await qc.invalidateQueries({ queryKey: ['public-profile'] })
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const pick = () => input.current?.click()

  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept={BUCKET_RULES.avatars.mime.join(',')}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void save(f)
        }}
      />
      {hasCover ? (
        <DropdownMenu
          label="Обложка профиля"
          trigger={(props) => (
            <Button {...props} size="sm" variant="secondary" loading={busy} className="bg-surface/80 backdrop-blur">
              <ImagePlus className="size-4" /> Обложка
            </Button>
          )}
          items={[
            { label: 'Загрузить другую', icon: <ImagePlus />, onSelect: pick },
            { label: 'Вернуть волны', icon: <Trash2 />, danger: true, onSelect: () => void save(null) },
          ]}
        />
      ) : (
        <Button size="sm" variant="secondary" loading={busy} onClick={pick} className="bg-surface/80 backdrop-blur" title={BUCKET_RULES.avatars.label}>
          <ImagePlus className="size-4" /> Своя обложка
        </Button>
      )}
    </>
  )
}
