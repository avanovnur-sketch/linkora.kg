import { useEffect, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FolderKanban, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { GalleryUpload } from '@/components/ui/ImageUpload'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { CURRENCIES } from '@/constants/options'
import {
  LICENSE_HINTS,
  LICENSE_LABELS,
  LISTING_LICENSES,
  PORTFOLIO_TO_LISTING_CATEGORY,
  PROJECT_CATEGORY_LABELS,
  PROJECT_LISTING_CATEGORIES,
} from '@/constants/projects'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSkillSuggestions } from '@/features/jobs/useSkillSuggestions'
import { ListingStatusBadge } from '@/features/projects/ListingStatusBadge'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { listingSchema, type ListingFormInput, type ListingFormOutput } from '@/schemas/project'
import { developerService } from '@/services/developer.service'
import { projectsService } from '@/services/projects.service'
import { storageService } from '@/services/storage.service'
import type { Enums, PortfolioProjectRow, ProjectListingRow } from '@/types/database'

/** Создание (/projects/new) и редактирование (/projects/:id/edit) проекта на продажу */
export default function ProjectEditorPage() {
  const { id } = useParams()
  const query = useQuery({
    queryKey: queryKeys.myProjectForEdit(id ?? 'new'),
    queryFn: () => projectsService.getMine(id!),
    enabled: !!id,
  })

  if (!id) return <ListingEditor listing={null} />
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  if (!query.data) {
    return (
      <EmptyState
        icon={<Layers className="size-5" />}
        title="Проект не найден"
        description="Редактировать можно только свои проекты."
        action={
          <Link to={ROUTES.projectsMy}>
            <Button variant="outline" size="sm">
              Мои проекты
            </Button>
          </Link>
        }
      />
    )
  }
  return <ListingEditor key={query.data.updated_at} listing={query.data} />
}

/**
 * Файлы, загруженные в этой форме. Скриншоты из портфолио и уже сохранённые
 * не удаляем никогда — они могут использоваться в другом месте.
 */
function useSessionUploads(userId: string, known: string[]) {
  const knownRef = useRef(new Set(known))
  const uploadedRef = useRef(new Set<string>())
  const savedRef = useRef(false)

  useEffect(
    () => () => {
      if (savedRef.current) return
      for (const url of uploadedRef.current) void storageService.removeByUrl('portfolio', userId, url).catch(() => undefined)
    },
    [userId],
  )

  return {
    markKnown: (urls: string[]) => urls.forEach((u) => knownRef.current.add(u)),
    track: (urls: string[]) => urls.forEach((u) => !knownRef.current.has(u) && uploadedRef.current.add(u)),
    onSaved: (finalUrls: string[]) => {
      savedRef.current = true
      const keep = new Set(finalUrls)
      for (const url of uploadedRef.current) {
        if (!keep.has(url)) void storageService.removeByUrl('portfolio', userId, url).catch(() => undefined)
      }
    },
  }
}

function ListingEditor({ listing }: { listing: ProjectListingRow | null }) {
  const { user, roles } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const suggestions = useSkillSuggestions()
  const { run, pending } = useSubmitLock()
  const [intent, setIntent] = useState<Enums<'listing_status'> | null>(null)
  const [screens, setScreens] = useState<string[]>(listing?.screenshots ?? [])
  const [portfolioId, setPortfolioId] = useState<string | null>(listing?.portfolio_project_id ?? null)
  const uploads = useSessionUploads(user!.id, listing?.screenshots ?? [])
  const isDeveloper = roles.includes('developer')

  const portfolio = useQuery({
    queryKey: queryKeys.developerSection('portfolio_projects', user!.id),
    queryFn: () => developerService.list('portfolio_projects', user!.id),
    enabled: isDeveloper && !listing,
  })

  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    getValues,
    formState: { errors },
  } = useForm<ListingFormInput, unknown, ListingFormOutput>({
    resolver: zodResolver(listingSchema),
    mode: 'onTouched',
    defaultValues: {
      title: listing?.title ?? '',
      summary: listing?.summary ?? '',
      category: (listing?.category as ListingFormInput['category']) ?? ('' as ListingFormInput['category']),
      description: listing?.description ?? '',
      technologies: listing?.technologies ?? [],
      demo_url: listing?.demo_url ?? '',
      video_url: listing?.video_url ?? '',
      price: listing?.price?.toString() ?? '',
      currency: (listing?.currency as ListingFormInput['currency']) ?? 'USD',
      price_negotiable: listing?.price_negotiable ?? false,
      license: listing?.license ?? 'commercial',
      includes_source: listing?.includes_source ?? true,
      includes_design: listing?.includes_design ?? false,
      includes_docs: listing?.includes_docs ?? false,
      includes_deploy: listing?.includes_deploy ?? false,
      support_days: listing?.support_days?.toString() ?? '0',
      transfer_terms: listing?.transfer_terms ?? '',
    },
  })
  const license = useWatch({ control, name: 'license' })
  const summary = useWatch({ control, name: 'summary' }) ?? ''
  const description = useWatch({ control, name: 'description' }) ?? ''

  const fillFromPortfolio = (pp: PortfolioProjectRow) => {
    const cur = getValues()
    reset({
      ...cur,
      title: pp.title.slice(0, 120),
      summary: (pp.description ?? '').split('\n')[0]?.slice(0, 300) ?? '',
      description: pp.description ?? '',
      category: (pp.category && PORTFOLIO_TO_LISTING_CATEGORY[pp.category]) || cur.category,
      technologies: pp.technologies.slice(0, 30),
      demo_url: pp.demo_url ?? '',
      video_url: pp.video_url ?? '',
    })
    uploads.markKnown(pp.screenshots)
    setScreens(pp.screenshots)
    setPortfolioId(pp.id)
    toast.success('Данные перенесены из портфолио — проверьте и дополните')
  }

  const save = (status: Enums<'listing_status'>) =>
    handleSubmit((v) =>
      run(async () => {
        setIntent(status)
        try {
          const input = { ...v, screenshots: screens, portfolio_project_id: portfolioId, status }
          let id = listing?.id
          if (listing) await projectsService.update(listing.id, input)
          else id = (await projectsService.create(user!.id, input)).id
          uploads.onSaved(screens)
          await queryClient.invalidateQueries({ queryKey: queryKeys.projectsAll() })
          toast.success(
            status === 'published' && listing?.status !== 'published'
              ? 'Проект опубликован'
              : status === 'draft'
                ? 'Черновик сохранён'
                : 'Изменения сохранены',
          )
          navigate(status === 'draft' ? ROUTES.projectsMy : ROUTES.projectDetail(id!), { replace: true })
        } catch (e) {
          setError('root', { message: getErrorMessage(e) })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } finally {
          setIntent(null)
        }
      }),
    )()

  const current = listing?.status ?? 'draft'
  const portfolioItems = portfolio.data ?? []

  return (
    <>
      <Link to={ROUTES.projectsMy} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Мои проекты
      </Link>
      <PageHeader
        title={listing ? 'Редактирование проекта' : 'Продать проект'}
        description={listing ? undefined : 'Покупатели увидят ваше имя, аватар и всё, что вы укажете ниже.'}
        action={listing ? <ListingStatusBadge status={listing.status} /> : undefined}
      />

      <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-6">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}

        {!listing && portfolioItems.length > 0 && (
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Взять из портфолио" htmlFor="from-portfolio" hint="Название, описание, технологии, ссылки и скриншоты" className="flex-1">
                <Select
                  id="from-portfolio"
                  value={portfolioId ?? ''}
                  onChange={(e) => {
                    const pp = portfolioItems.find((x) => x.id === e.target.value)
                    if (pp) fillFromPortfolio(pp)
                  }}
                >
                  <option value="">Выберите проект…</option>
                  {portfolioItems.map((pp) => (
                    <option key={pp.id} value={pp.id}>
                      {pp.title}
                      {pp.ready_for_sale ? ' · готов к продаже' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <FolderKanban className="mb-2.5 hidden size-5 text-subtle sm:block" />
            </div>
          </Card>
        )}

        <Card>
          <CardHeader title="Основное" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Название" htmlFor="title" required error={errors.title?.message} className="sm:col-span-2">
              <Input id="title" maxLength={120} placeholder="Интернет-магазин одежды на Next.js" {...register('title')} />
            </Field>
            <Field label="Категория" htmlFor="category" required error={errors.category?.message}>
              <Select id="category" {...register('category')}>
                <option value="">Выберите…</option>
                {PROJECT_LISTING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {PROJECT_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Технологии" htmlFor="technologies" optional error={errors.technologies?.message}>
              <Controller
                control={control}
                name="technologies"
                render={({ field }) => (
                  <TagInput id="technologies" value={field.value} onChange={field.onChange} max={30} suggestions={suggestions} placeholder="React, Node.js…" />
                )}
              />
            </Field>
            <Field
              label="Коротко о проекте"
              htmlFor="summary"
              required
              error={errors.summary?.message}
              hint={`${summary.length} / 300 · Показывается в каталоге`}
              className="sm:col-span-2"
            >
              <Textarea id="summary" rows={2} maxLength={300} {...register('summary')} />
            </Field>
            <Field
              label="Подробное описание"
              htmlFor="description"
              required
              error={errors.description?.message}
              hint={`${description.length} / 10 000 · Возможности, для кого подходит, что можно доработать`}
              className="sm:col-span-2"
            >
              <Textarea id="description" rows={8} maxLength={10000} {...register('description')} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Скриншоты и демо" description="Первый скриншот — обложка в каталоге." />
          <div className="space-y-4 p-5 sm:p-6">
            <GalleryUpload
              userId={user!.id}
              bucket="portfolio"
              value={screens}
              onChange={(urls) => {
                uploads.track(urls)
                setScreens(urls)
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Демо" htmlFor="demo_url" optional error={errors.demo_url?.message} hint="Ссылка на рабочую версию">
                <Input id="demo_url" type="url" placeholder="https://" {...register('demo_url')} />
              </Field>
              <Field label="Видео" htmlFor="video_url" optional error={errors.video_url?.message} hint="YouTube, Loom, Vimeo">
                <Input id="video_url" type="url" placeholder="https://" {...register('video_url')} />
              </Field>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Цена и лицензия" />
          <div className="space-y-4 p-5 sm:p-6">
            <Field label="Лицензия" htmlFor="license" required hint={LICENSE_HINTS[license]}>
              <Select id="license" {...register('license')}>
                {LISTING_LICENSES.map((l) => (
                  <option key={l} value={l}>
                    {LICENSE_LABELS[l]}
                  </option>
                ))}
              </Select>
            </Field>
            {license !== 'open_source' && (
              <>
                <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                  <Field label="Цена" htmlFor="price" error={errors.price?.message} hint="Оставьте пустым, если цена договорная">
                    <Input id="price" inputMode="numeric" maxLength={12} placeholder="500" {...register('price')} />
                  </Field>
                  <Field label="Валюта" htmlFor="currency">
                    <Select id="currency" {...register('currency')}>
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Checkbox
                  label="Цена договорная / возможен торг"
                  description="Покупатели смогут предложить свою цену в переписке"
                  {...register('price_negotiable')}
                />
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Что получает покупатель" />
          <div className="space-y-4 p-5 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <Checkbox label="Исходный код" {...register('includes_source')} />
              <Checkbox label="Дизайн-макеты (Figma и др.)" {...register('includes_design')} />
              <Checkbox label="Документация" {...register('includes_docs')} />
              <Checkbox label="Помощь с установкой и запуском" {...register('includes_deploy')} />
            </div>
            <Field label="Поддержка после покупки, дней" htmlFor="support_days" error={errors.support_days?.message} className="max-w-[240px]">
              <Input id="support_days" inputMode="numeric" maxLength={3} {...register('support_days')} />
            </Field>
            <Field
              label="Условия передачи"
              htmlFor="transfer_terms"
              optional
              error={errors.transfer_terms?.message}
              hint="Как передаётся код (репозиторий, архив), сроки, доработки, ограничения"
            >
              <Textarea id="transfer_terms" rows={4} maxLength={3000} {...register('transfer_terms')} />
            </Field>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {current === 'draft' ? (
            <>
              <Button variant="outline" onClick={() => save('draft')} loading={pending && intent === 'draft'} disabled={pending}>
                Сохранить черновик
              </Button>
              <Button onClick={() => save('published')} loading={pending && intent === 'published'} disabled={pending}>
                Опубликовать
              </Button>
            </>
          ) : (
            <Button onClick={() => save(current)} loading={pending} disabled={pending}>
              Сохранить изменения
            </Button>
          )}
        </div>
      </form>
    </>
  )
}
