import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Building2, Search, SlidersHorizontal, UserSearch } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input, Select } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { countCompanyFilters, countDeveloperFilters } from '@/features/people/filterCount'
import { CompanyFiltersPanel, DeveloperFiltersPanel } from '@/features/people/PeopleFilters'
import { CompanyCardItem, DeveloperCardItem } from '@/features/people/PersonCards'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { PEOPLE_PAGE_SIZE, peopleService } from '@/services/people.service'
import {
  EMPTY_COMPANY_FILTERS,
  EMPTY_DEVELOPER_FILTERS,
  type CompanyCard,
  type CompanyFilters,
  type DeveloperCard,
  type DeveloperFilters,
  type PeopleSearchResult,
  type PeopleSort,
  type PeopleType,
} from '@/types/people'
import { pluralize } from '@/utils/format'

const COPY: Record<PeopleType, { title: string; text: string; placeholder: string; forms: [string, string, string] }> = {
  developer: {
    title: 'Специалисты',
    text: 'Разработчики, дизайнеры и другие специалисты. Ищите по навыкам, специализации и городу.',
    placeholder: 'Имя, должность или навык',
    forms: ['специалист', 'специалиста', 'специалистов'],
  },
  company: {
    title: 'Компании',
    text: 'Компании и заказчики на платформе: от IT-студий до кафе и магазинов.',
    placeholder: 'Название, сфера или описание',
    forms: ['компания', 'компании', 'компаний'],
  },
}

/** Каталог людей: специалисты или компании (тип задаёт маршрут) */
export default function PeoplePage({ type }: { type: PeopleType }) {
  // key сбрасывает фильтры при переключении между специалистами и компаниями
  return <PeopleCatalog key={type} type={type} />
}

function PeopleCatalog({ type }: { type: PeopleType }) {
  const { user } = useAuth()
  const copy = COPY[type]
  const [dev, setDev] = useState<DeveloperFilters>(EMPTY_DEVELOPER_FILTERS)
  const [co, setCo] = useState<CompanyFilters>(EMPTY_COMPANY_FILTERS)
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const debounced = useDebouncedValue(query.trim(), 350)

  const isDev = type === 'developer'
  const sort = isDev ? dev.sort : co.sort
  const activeCount = isDev ? countDeveloperFilters(dev) : countCompanyFilters(co)
  const effective = isDev ? { ...dev, query: debounced } : { ...co, query: debounced }

  const results = useInfiniteQuery<PeopleSearchResult<DeveloperCard | CompanyCard>>({
    queryKey: queryKeys.peopleSearch(type, effective, user?.id ?? null),
    queryFn: ({ pageParam }) =>
      isDev
        ? peopleService.searchDevelopers(effective as DeveloperFilters, pageParam as number)
        : peopleService.searchCompanies(effective as CompanyFilters, pageParam as number),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === PEOPLE_PAGE_SIZE ? loaded : undefined
    },
  })

  const items = results.data?.pages.flatMap((p) => p.items) ?? []
  const total = results.data?.pages[0]?.total ?? 0
  const searching = !!debounced || activeCount > 0

  const setSort = (s: PeopleSort) => (isDev ? setDev((f) => ({ ...f, sort: s })) : setCo((f) => ({ ...f, sort: s })))
  const reset = () => {
    setDev(EMPTY_DEVELOPER_FILTERS)
    setCo(EMPTY_COMPANY_FILTERS)
    setResetKey((k) => k + 1)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
          {isDev ? <UserSearch className="size-6" /> : <Building2 className="size-6" />}
        </span>
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">{copy.title}</h1>
          <p className="mt-1 max-w-2xl text-muted">{copy.text}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="flex-1">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            leftIcon={<Search className="size-4" />}
            aria-label={`Поиск: ${copy.title.toLowerCase()}`}
            maxLength={100}
          />
        </div>
        <div className="flex gap-2.5">
          <Select aria-label="Сортировка" value={sort} onChange={(e) => setSort(e.target.value as PeopleSort)} className="sm:w-[190px]">
            <option value="new">Сначала новые</option>
            <option value="name">По имени</option>
          </Select>
          <Button variant="outline" className="lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="size-4" /> Фильтры{activeCount > 0 && ` · ${activeCount}`}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className={cn('lg:sticky lg:top-20 lg:block', filtersOpen ? 'block' : 'hidden')}>
          {isDev ? (
            <DeveloperFiltersPanel key={resetKey} value={dev} onChange={(p) => setDev((f) => ({ ...f, ...p }))} onReset={reset} />
          ) : (
            <CompanyFiltersPanel key={resetKey} value={co} onChange={(p) => setCo((f) => ({ ...f, ...p }))} onReset={reset} />
          )}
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
              icon={isDev ? <UserSearch className="size-5" /> : <Building2 className="size-5" />}
              title={searching ? 'Никого не нашлось' : isDev ? 'Специалистов пока нет' : 'Компаний пока нет'}
              description={
                searching
                  ? 'Попробуйте изменить запрос или убрать часть фильтров. Часть профилей может быть скрыта настройками приватности.'
                  : 'Здесь появятся профили, открытые для поиска.'
              }
              action={
                searching ? (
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
                ) : null
              }
            />
          ) : (
            <>
              <p className="text-sm text-muted">
                Найдено {total} {pluralize(total, copy.forms)}
              </p>
              {items.map((p) =>
                p.account_type === 'developer' ? (
                  <DeveloperCardItem key={p.id} person={p} />
                ) : (
                  <CompanyCardItem key={p.id} company={p} />
                ),
              )}
              {results.hasNextPage && (
                <div className="flex justify-center pt-2">
                  <Button variant="outline" loading={results.isFetchingNextPage} onClick={() => results.fetchNextPage()}>
                    Показать ещё
                  </Button>
                </div>
              )}
            </>
          )}
          {!user && items.length > 0 && (
            <p className="text-center text-[12.5px] text-subtle">
              Некоторые профили видны только зарегистрированным пользователям.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
