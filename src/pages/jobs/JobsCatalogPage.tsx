import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Briefcase, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input, Select } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { countActiveFilters } from '@/features/jobs/format'
import { JobCardItem } from '@/features/jobs/JobCardItem'
import { JobFiltersPanel } from '@/features/jobs/JobFiltersPanel'
import { SubscribeToSearchButton } from '@/features/jobs/SubscribeToSearchButton'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { JOBS_PAGE_SIZE, jobsService } from '@/services/jobs.service'
import { EMPTY_JOB_FILTERS, type JobFilters } from '@/types/jobs'
import { pluralize } from '@/utils/format'

export default function JobsCatalogPage() {
  const { user, roles } = useAuth()
  // Подписка из «Мои подписки» открывается сюда с готовыми фильтрами
  const initial = (useLocation().state as { filters?: JobFilters } | null)?.filters
  const [filters, setFilters] = useState<JobFilters>(() => (initial ? { ...initial, query: '' } : EMPTY_JOB_FILTERS))
  const [query, setQuery] = useState(initial?.query ?? '')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const debouncedQuery = useDebouncedValue(query.trim(), 350)
  const effective = { ...filters, query: debouncedQuery }
  const activeCount = countActiveFilters(filters)
  const isCompany = roles.includes('company')

  const results = useInfiniteQuery({
    queryKey: queryKeys.jobsSearch(effective, user?.id ?? null),
    queryFn: ({ pageParam }) => jobsService.search(effective, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === JOBS_PAGE_SIZE ? loaded : undefined
    },
  })

  const items = results.data?.pages.flatMap((p) => p.items) ?? []
  const total = results.data?.pages[0]?.total ?? 0
  const patch = (p: Partial<JobFilters>) => setFilters((f) => ({ ...f, ...p }))
  const reset = () => {
    setFilters(EMPTY_JOB_FILTERS)
    setResetKey((k) => k + 1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Briefcase className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold sm:text-[28px]">Вакансии</h1>
            <p className="mt-1 max-w-2xl text-muted">
              Работа в IT и не только: удалённо, в офисе, гибрид, стажировки и проектная занятость.
            </p>
          </div>
        </div>
        {isCompany && (
          <Link to={ROUTES.jobsNew} className="shrink-0">
            <Button>
              <Plus className="size-4" /> Разместить вакансию
            </Button>
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="flex-1">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Должность, навык или ключевое слово"
            leftIcon={<Search className="size-4" />}
            aria-label="Поиск вакансий"
            maxLength={100}
          />
        </div>
        <div className="flex gap-2.5">
          <Select
            aria-label="Сортировка"
            value={filters.sort}
            onChange={(e) => patch({ sort: e.target.value as JobFilters['sort'] })}
            className="sm:w-[190px]"
          >
            <option value="new">Сначала новые</option>
            <option value="salary">По зарплате</option>
          </Select>
          <Button variant="outline" className="lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="size-4" /> Фильтры{activeCount > 0 && ` · ${activeCount}`}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className={cn('lg:sticky lg:top-20 lg:block', filtersOpen ? 'block' : 'hidden')}>
          <JobFiltersPanel key={resetKey} value={filters} onChange={patch} onReset={reset} activeCount={activeCount} />
        </aside>

        <section className="min-w-0 space-y-4" aria-live="polite">
          {results.isPending ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : results.isError ? (
            <ErrorState description={getErrorMessage(results.error)} onRetry={() => results.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="size-5" />}
              title={debouncedQuery || activeCount ? 'Ничего не нашлось' : 'Вакансий пока нет'}
              description={
                debouncedQuery || activeCount
                  ? 'Попробуйте изменить запрос или убрать часть фильтров.'
                  : 'Компании ещё не разместили вакансии. Загляните позже.'
              }
              action={
                debouncedQuery || activeCount ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {!isCompany && <SubscribeToSearchButton filters={effective} />}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery('')
                        reset()
                      }}
                    >
                      Сбросить поиск
                    </Button>
                  </div>
                ) : isCompany ? (
                  <Link to={ROUTES.jobsNew}>
                    <Button size="sm">
                      <Plus className="size-4" /> Разместить первую вакансию
                    </Button>
                  </Link>
                ) : null
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  Найдено {total} {pluralize(total, ['вакансия', 'вакансии', 'вакансий'])}
                </p>
                {!isCompany && <SubscribeToSearchButton filters={effective} />}
              </div>
              {items.map((job) => (
                <JobCardItem key={job.id} job={job} />
              ))}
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
