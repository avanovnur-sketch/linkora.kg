import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ExternalLink,
  Layers,
  MessagesSquare,
  MonitorPlay,
  Pencil,
  PlayCircle,
  Scale,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Avatar, Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { categoryLabel, LICENSE_HINTS, LICENSE_LABELS } from '@/constants/projects'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatPublished } from '@/features/jobs/format'
import { ContactSellerModal } from '@/features/projects/ContactSellerModal'
import { formatPrice } from '@/features/projects/format'
import { ListingStatusBadge } from '@/features/projects/ListingStatusBadge'
import { ProjectFavoriteButton } from '@/features/projects/ProjectFavoriteButton'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { projectsService } from '@/services/projects.service'
import type { ProjectDetail } from '@/types/projects'

const UUID = /^[0-9a-f-]{36}$/i

export default function ProjectDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: queryKeys.project(id, user?.id ?? null),
    queryFn: () => projectsService.get(id),
    enabled: UUID.test(id),
  })
  usePageTitle(query.data?.title)

  if (!UUID.test(id) || query.data === null) {
    return (
      <EmptyState
        icon={<Layers className="size-5" />}
        title="Проект не найден"
        description="Возможно, его сняли с продажи или ссылка неверна."
        action={
          <Link to={ROUTES.projects}>
            <Button variant="outline" size="sm">
              Все проекты
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  return <ProjectView project={query.data} />
}

function ProjectView({ project: p }: { project: ProjectDetail }) {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [contactOpen, setContactOpen] = useState(false)

  const included: [boolean, string][] = [
    [p.includes_source, 'Исходный код'],
    [p.includes_design, 'Дизайн-макеты'],
    [p.includes_docs, 'Документация'],
    [p.includes_deploy, 'Помощь с установкой и запуском'],
  ]

  let action: ReactNode
  if (p.is_owner) {
    action = (
      <>
        <Link to={ROUTES.projectEdit(p.id)} className="block">
          <Button className="w-full">
            <Pencil className="size-4" /> Редактировать
          </Button>
        </Link>
        <Link to={ROUTES.projectsInquiries} className="block">
          <Button variant="outline" className="w-full">
            <MessagesSquare className="size-4" /> Переписка · {p.inquiries_count ?? 0}
          </Button>
        </Link>
      </>
    )
  } else if (p.my_inquiry_id) {
    action = (
      <Link to={ROUTES.projectInquiry(p.my_inquiry_id)} className="block">
        <Button size="lg" className="w-full">
          <MessagesSquare className="size-4" /> Открыть переписку
        </Button>
      </Link>
    )
  } else if (p.can_contact) {
    action = (
      <Button size="lg" className="w-full" onClick={() => setContactOpen(true)}>
        <MessagesSquare className="size-4" /> Написать продавцу
      </Button>
    )
  } else if (p.status === 'sold') {
    action = <p className="text-sm text-muted">Проект продан.</p>
  } else if (p.status !== 'published') {
    action = <p className="text-sm text-muted">Проект снят с продажи.</p>
  } else if (!user) {
    action = (
      <Button
        size="lg"
        className="w-full"
        onClick={() => navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.projectDetail(p.id))}`)}
      >
        <MessagesSquare className="size-4" /> Войти и написать продавцу
      </Button>
    )
  } else if (!profile?.onboarding_completed) {
    action = (
      <Alert tone="info" title="Заполните профиль">
        Писать продавцам можно после заполнения анкеты. <Link to={ROUTES.onboarding}>Перейти к анкете</Link>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <Link to={ROUTES.projects} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все проекты
      </Link>

      {p.is_owner && (
        <Alert tone="info" title="Это ваш проект">
          Так его видят покупатели. <Link to={ROUTES.projectsMy}>Мои проекты</Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <Gallery images={p.screenshots} title={p.title} />

          <Card className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span>{categoryLabel(p.category)}</span>
              {p.published_at && <span>· опубликован {formatPublished(p.published_at)}</span>}
              {p.status !== 'published' && <ListingStatusBadge status={p.status} />}
            </div>
            <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-[28px]">{p.title}</h1>
            <p className="mt-2 text-[15px] text-muted">{p.summary}</p>

            {p.technologies.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-1.5">
                {p.technologies.map((t) => (
                  <li key={t} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-6 p-5 sm:p-7">
            <section>
              <h2 className="text-[15px] font-semibold">О проекте</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-fg/90">{p.description}</p>
            </section>

            <section>
              <h2 className="text-[15px] font-semibold">Что получает покупатель</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {included.map(([ok, label]) => (
                  <li key={label} className={cn('flex items-center gap-2 text-sm', !ok && 'text-subtle')}>
                    {ok ? <Check className="size-4 text-success" /> : <X className="size-4" />}
                    {label}
                  </li>
                ))}
                <li className={cn('flex items-center gap-2 text-sm', !p.support_days && 'text-subtle')}>
                  {p.support_days ? <Check className="size-4 text-success" /> : <X className="size-4" />}
                  {p.support_days ? `Поддержка ${p.support_days} дн. после покупки` : 'Без поддержки после покупки'}
                </li>
              </ul>
              {p.transfer_terms && (
                <div className="mt-4 rounded-xl bg-surface-2 px-4 py-3">
                  <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Условия передачи</p>
                  <p className="mt-1 whitespace-pre-line text-sm">{p.transfer_terms}</p>
                </div>
              )}
            </section>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-4 p-5">
            <div>
              <p className="text-2xl font-bold">{formatPrice(p)}</p>
              <p className="mt-2 flex items-start gap-2 text-sm">
                <Scale className="mt-0.5 size-4 shrink-0 text-subtle" />
                <span>
                  <span className="font-medium">Лицензия: {LICENSE_LABELS[p.license]}</span>
                  <span className="block text-[13px] text-muted">{LICENSE_HINTS[p.license]}</span>
                </span>
              </p>
            </div>
            {action && <div className="space-y-2.5">{action}</div>}
            {!p.is_owner && (
              <ProjectFavoriteButton key={String(p.is_favorite)} listingId={p.id} initial={p.is_favorite} withLabel className="w-full" />
            )}
            {(p.demo_url || p.video_url) && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                {p.demo_url && (
                  <a href={p.demo_url} target="_blank" rel="noreferrer noopener">
                    <Button variant="ghost" size="sm">
                      <MonitorPlay className="size-4" /> Демо <ExternalLink className="size-3.5" />
                    </Button>
                  </a>
                )}
                {p.video_url && (
                  <a href={p.video_url} target="_blank" rel="noreferrer noopener">
                    <Button variant="ghost" size="sm">
                      <PlayCircle className="size-4" /> Видео <ExternalLink className="size-3.5" />
                    </Button>
                  </a>
                )}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Продавец</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar src={p.seller.avatar_url} name={p.seller.name} size={48} square={p.seller.account_type === 'company'} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{p.seller.name}</span>
                  {p.seller.is_verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Подтверждён" />}
                </p>
                {p.seller.headline && <p className="truncate text-[13px] text-muted">{p.seller.headline}</p>}
              </div>
            </div>
            {p.seller.username && (
              <Link to={ROUTES.publicProfile(p.seller.username)} className="mt-4 block">
                <Button variant="outline" size="sm" className="w-full">
                  Профиль продавца
                </Button>
              </Link>
            )}
          </Card>
        </aside>
      </div>

      {p.can_contact && (
        <ContactSellerModal
          open={contactOpen}
          onClose={() => setContactOpen(false)}
          project={p}
          onSent={(inquiryId) => {
            setContactOpen(false)
            toast.success('Сообщение отправлено')
            void queryClient.invalidateQueries({ queryKey: queryKeys.projectsAll() })
            navigate(ROUTES.projectInquiry(inquiryId))
          }}
        />
      )}
    </div>
  )
}

function Gallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0)
  if (images.length === 0) {
    return (
      <div className="grid aspect-[16/9] place-items-center rounded-2xl border border-border bg-surface-2 text-subtle">
        <Layers className="size-10" />
      </div>
    )
  }
  const current = images[Math.min(active, images.length - 1)]
  return (
    <div className="space-y-2.5">
      <a href={current} target="_blank" rel="noreferrer noopener" className="block overflow-hidden rounded-2xl border border-border bg-surface-2">
        <img src={current} alt={`${title} — скриншот ${active + 1}`} className="aspect-[16/9] w-full object-contain" />
      </a>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Скриншот ${i + 1}`}
              aria-pressed={i === active}
              className={cn(
                'h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors',
                i === active ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
