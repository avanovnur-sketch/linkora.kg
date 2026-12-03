import { useState } from 'react'
import { Link } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Plus, Search, SlidersHorizontal, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input, Select } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from '@/constants/services'
import { useAuth } from '@/features/auth/AuthProvider'
import { countActiveServiceFilters } from '@/features/services/format'
import { ServiceCardItem } from '@/features/services/ServiceCardItem'
import { ServiceFiltersPanel } from '@/features/services/ServiceFiltersPanel'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService, SERVICES_PAGE_SIZE } from '@/services/market.service'
import { EMPTY_SERVICE_FILTERS, type ServiceFilters } from '@/types/services'
import { pluralize } from '@/utils/format'

export default function ServicesCatalogPage() {
  const { user, profile } = useAuth()
  const [filters, setFilters] = useState<ServiceFilters>(EMPTY_SERVICE_FILTERS)
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const debouncedQuery = useDebouncedValue(query.trim(), 350)
  const effective = { ...filters, query: debouncedQuery }
  const panelCount = countActiveServiceFilters({ ...filters, categories: [] })
  const activeCount = countActiveServiceFilters(filters)
  const canSell = !!profile?.onboarding_completed

  const results = useInfiniteQuery({
    queryKey: queryKeys.servicesSearch(effective, user?.id ?? null),
    queryFn: ({ pageParam }) => marketService.search(effective, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === SERVICES_PAGE_SIZE ? loaded : undefined
    },
  })

  const items = results.data?.pages.flatMap((p) => p.items) ?? []
  const total = results.data?.pages[0]?.total ?? 0
  const patch = (p: Partial<ServiceFilters>) => setFilters((f) => ({ ...f, ...p }))
  const reset = () => {
    setFilters((f) => ({ ...EMPTY_SERVICE_FILTERS, categories: f.categories, sort: f.sort }))
    setResetKey((k) => k + 1)
  }
  const toggleCategory = (c: string | null) =>
    patch({ categories: c === null ? [] : filters.categories.includes(c) ? filters.categories.filter((x) => x !== c) : [...filters.categories, c] })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Store className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold sm:text-[28px]">Услуги и товары</h1>
            <p className="mt-1 max-w-2xl text-muted">
              Разработка, дизайн, настройка и готовые цифровые товары от специалистов и компаний — с отзывами, сроками и понятной ценой.
            </p>
          </div>
        </div>
        {canSell && (
          <Link to={ROUTES.servicesNew} className="shrink-0">
            <Button>
              <Plus className="size-4" /> Разместить услугу
            </Button>
          </Link>
        )}
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Категории">
        <CategoryChip active={filters.categories.length === 0} onClick={() => toggleCategory(null)}>
          Все
        </CategoryChip>
        {SERVICE_CATEGORIES.map((c) => (
          <CategoryChip key={c} active={filters.categories.includes(c)} onClick={() => toggleCategory(c)}>
            {SERVICE_CATEGORY_LABELS[c]}
          </CategoryChip>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="flex-1">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Что нужно сделать? Например, лендинг или Telegram-бот"
            leftIcon={<Search className="size-4" />}
            aria-label="Поиск услуг"
            maxLength={100}
          />
        </div>
        <div className="flex gap-2.5">
          <Select
            aria-label="Сортировка"
            value={filters.sort}
            onChange={(e) => patch({ sort: e.target.value as ServiceFilters['sort'] })}
            className="sm:w-[200px]"
          >
            <option value="new">Сначала новые</option>
            <option value="popular">Популярные</option>
            <option value="rating">С высоким рейтингом</option>
            <option value="price_asc">Сначала дешевле</option>
            <option value="price_desc">Сначала дороже</option>
          </Select>
          <Button variant="outline" className="lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="size-4" /> Фильтры{panelCount > 0 && ` · ${panelCount}`}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
        <aside className={cn('lg:sticky lg:top-20 lg:block', filtersOpen ? 'block' : 'hidden')}>
          <ServiceFiltersPanel key={resetKey} value={filters} onChange={patch} onReset={reset} activeCount={panelCount} />
        </aside>

        <section className="min-w-0 space-y-4" aria-live="polite">
          {results.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : results.isError ? (
            <ErrorState description={getErrorMessage(results.error)} onRetry={() => results.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Store className="size-5" />}
              title={debouncedQuery || activeCount ? 'Ничего не нашлось' : 'Услуг пока нет'}
              description={
                debouncedQuery || activeCount
                  ? 'Попробуйте изменить запрос, категорию или фильтры.'
                  : 'Специалисты ещё не разместили услуги. Загляните позже.'
              }
              action={
                debouncedQuery || activeCount ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery('')
                      setFilters(EMPTY_SERVICE_FILTERS)
                      setResetKey((k) => k + 1)
                    }}
                  >
                    Сбросить поиск
                  </Button>
                ) : canSell ? (
                  <Link to={ROUTES.servicesNew}>
                    <Button size="sm">
                      <Plus className="size-4" /> Разместить первую услугу
                    </Button>
                  </Link>
                ) : null
              }
            />
          ) : (
            <>
              <p className="text-sm text-muted">
                Найдено {total} {pluralize(total, ['предложение', 'предложения', 'предложений'])}
              </p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((s) => (
                  <ServiceCardItem key={s.id} service={s} />
                ))}
              </div>
              {results.hasNextPage && (
                <div className="flex justify-center pt-2">
                  <Button variant="outline" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                    Показать ещё
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
        active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}
