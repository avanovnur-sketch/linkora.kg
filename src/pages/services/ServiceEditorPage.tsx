import { useEffect, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { OptionCards } from '@/components/ui/ChipGroup'
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { GalleryUpload } from '@/components/ui/ImageUpload'
import { Field, Input, Select, Textarea } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { TagInput } from '@/components/ui/TagInput'
import { useToast } from '@/components/ui/Toast'
import { CURRENCIES } from '@/constants/options'
import { ROUTES } from '@/constants/routes'
import { OFFER_STATUS_LABELS, PRICE_TYPE_LABELS, SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { useSubmitLock } from '@/hooks/useSubmitLock'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { offerSchema, type OfferFormInput, type OfferFormOutput } from '@/schemas/service'
import { marketService } from '@/services/market.service'
import { storageService } from '@/services/storage.service'
import type { Enums, ServiceOfferRow } from '@/types/database'

/** Создание (/services/new) и редактирование (/services/:id/edit) услуги */
export default function ServiceEditorPage() {
  const { id } = useParams()
  const query = useQuery({
    queryKey: queryKeys.myServiceForEdit(id ?? 'new'),
    queryFn: () => marketService.getMine(id!),
    enabled: !!id,
  })

  if (!id) return <OfferEditor offer={null} />
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
  if (!query.data) {
    return (
      <EmptyState
        icon={<Store className="size-5" />}
        title="Услуга не найдена"
        description="Редактировать можно только свои услуги."
        action={
          <Link to={ROUTES.servicesMy}>
            <Button variant="outline" size="sm">
              Мои услуги
            </Button>
          </Link>
        }
      />
    )
  }
  return <OfferEditor key={query.data.updated_at} offer={query.data} />
}

/** Удаляем только файлы, загруженные в этой форме и не сохранённые в услуге */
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

function OfferEditor({ offer }: { offer: ServiceOfferRow | null }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { run, pending } = useSubmitLock()
  const [intent, setIntent] = useState<Enums<'listing_status'> | null>(null)
  const [images, setImages] = useState<string[]>(offer?.images ?? [])
  const uploads = useSessionUploads(user!.id, offer?.images ?? [])

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<OfferFormInput, unknown, OfferFormOutput>({
    resolver: zodResolver(offerSchema),
    mode: 'onTouched',
    defaultValues: {
      kind: offer?.kind ?? 'service',
      title: offer?.title ?? '',
      summary: offer?.summary ?? '',
      category: (offer?.category as OfferFormInput['category']) ?? ('' as OfferFormInput['category']),
      description: offer?.description ?? '',
      tags: offer?.tags ?? [],
      price: offer?.price?.toString() ?? '',
      currency: (offer?.currency as OfferFormInput['currency']) ?? 'USD',
      price_type: offer?.price_type ?? 'fixed',
      delivery_days: offer?.delivery_days?.toString() ?? '7',
      revisions: offer?.revisions?.toString() ?? '1',
      requirements_hint: offer?.requirements_hint ?? '',
    },
  })
  const kind = useWatch({ control, name: 'kind' })
  const summary = useWatch({ control, name: 'summary' }) ?? ''
  const description = useWatch({ control, name: 'description' }) ?? ''

  const save = (status: Enums<'listing_status'>) =>
    handleSubmit((v) =>
      run(async () => {
        setIntent(status)
        try {
          const input = { ...v, revisions: v.kind === 'product' ? 0 : v.revisions, images, status }
          let id = offer?.id
          if (offer) await marketService.update(offer.id, input)
          else id = (await marketService.create(user!.id, input)).id
          uploads.onSaved(images)
          await queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })
          toast.success(
            status === 'published' && offer?.status !== 'published'
              ? 'Услуга опубликована'
              : status === 'draft'
                ? 'Черновик сохранён'
                : 'Изменения сохранены',
          )
          navigate(status === 'draft' ? ROUTES.servicesMy : ROUTES.serviceDetail(id!), { replace: true })
        } catch (e) {
          setError('root', { message: getErrorMessage(e) })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } finally {
          setIntent(null)
        }
      }),
    )()

  const current = offer?.status ?? 'draft'

  return (
    <>
      <Link to={ROUTES.servicesMy} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Мои услуги
      </Link>
      <PageHeader
        title={offer ? 'Редактирование услуги' : 'Разместить услугу'}
        description={offer ? undefined : 'Покупатели увидят ваше имя, аватар, рейтинг и всё, что вы укажете ниже.'}
        action={offer ? <Badge>{OFFER_STATUS_LABELS[offer.status]}</Badge> : undefined}
      />

      <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-6">
        {errors.root?.message && <Alert tone="danger">{errors.root.message}</Alert>}

        <Card>
          <CardHeader title="Что вы продаёте" />
          <div className="p-5 sm:p-6">
            <Controller
              control={control}
              name="kind"
              render={({ field }) => (
                <OptionCards
                  options={[
                    { value: 'service', label: 'Услуга', description: 'Работа под задачу покупателя: разработка, дизайн, настройка' },
                    { value: 'product', label: 'Цифровой товар', description: 'Готовый шаблон, UI-кит, плагин, исходники' },
                  ]}
                  value={[field.value]}
                  onChange={(next) => field.onChange(next.find((k) => k !== field.value) ?? field.value)}
                />
              )}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Основное" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Название" htmlFor="title" required error={errors.title?.message} className="sm:col-span-2">
              <Input id="title" maxLength={120} placeholder={kind === 'product' ? 'Шаблон интернет-магазина на Tilda' : 'Разработаю лендинг на React'} {...register('title')} />
            </Field>
            <Field label="Категория" htmlFor="category" required error={errors.category?.message}>
              <Select id="category" {...register('category')}>
                <option value="">Выберите…</option>
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {SERVICE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Метки" htmlFor="tags" optional error={errors.tags?.message} hint="Технологии и ключевые слова для поиска">
              <Controller
                control={control}
                name="tags"
                render={({ field }) => <TagInput id="tags" value={field.value} onChange={field.onChange} max={20} placeholder="React, Figma, Telegram…" />}
              />
            </Field>
            <Field
              label="Коротко"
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
              hint={`${description.length} / 10 000 · Что входит, как проходит работа, что не входит`}
              className="sm:col-span-2"
            >
              <Textarea id="description" rows={8} maxLength={10000} {...register('description')} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Изображения" description="Первое изображение — обложка в каталоге. Примеры работ, скриншоты, превью товара." />
          <div className="p-5 sm:p-6">
            <GalleryUpload
              userId={user!.id}
              bucket="portfolio"
              value={images}
              onChange={(urls) => {
                uploads.track(urls)
                setImages(urls)
              }}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Цена и сроки" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <Field label="Тип цены" htmlFor="price_type" required>
              <Select id="price_type" {...register('price_type')}>
                {(['fixed', 'from', 'hourly'] as const).map((p) => (
                  <option key={p} value={p}>
                    {PRICE_TYPE_LABELS[p]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <Field label="Цена" htmlFor="price" required error={errors.price?.message}>
                <Input id="price" inputMode="numeric" maxLength={12} placeholder="100" {...register('price')} />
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
            <Field label="Срок выполнения, дней" htmlFor="delivery_days" required error={errors.delivery_days?.message} hint="0 — сразу после согласования">
              <Input id="delivery_days" inputMode="numeric" maxLength={3} {...register('delivery_days')} />
            </Field>
            {kind === 'service' && (
              <Field label="Бесплатных доработок" htmlFor="revisions" required error={errors.revisions?.message}>
                <Input id="revisions" inputMode="numeric" maxLength={2} {...register('revisions')} />
              </Field>
            )}
            <Field
              label="Что нужно от покупателя"
              htmlFor="requirements_hint"
              optional
              error={errors.requirements_hint?.message}
              hint="Покупатель увидит это при оформлении заказа: доступы, тексты, примеры, пожелания"
              className="sm:col-span-2"
            >
              <Textarea id="requirements_hint" rows={3} maxLength={1000} {...register('requirements_hint')} />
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
