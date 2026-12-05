import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { BookOpen, GraduationCap, Plus, RotateCcw, Route, Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field, Input, Select, Switch } from '@/components/ui/inputs'
import { SkeletonCard } from '@/components/ui/Skeleton'
import {
  COURSE_DIRECTIONS,
  COURSE_DIRECTION_LABELS,
  COURSE_FORMATS,
  COURSE_FORMAT_LABELS,
  COURSE_LEVELS,
  COURSE_LEVEL_LABELS,
  type CourseDirection,
} from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { CourseCardItem } from '@/features/courses/CourseCardItem'
import { countActiveCourseFilters } from '@/features/courses/format'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService, COURSES_PAGE_SIZE } from '@/services/courses.service'
import { EMPTY_COURSE_FILTERS, type CourseFilters } from '@/types/courses'
import { pluralize } from '@/utils/format'

const isDirection = (v: string): v is CourseDirection => (COURSE_DIRECTIONS as readonly string[]).includes(v)

export default function CoursesCatalogPage() {
  const { user, profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const directions = params.getAll('direction').filter(isDirection)
  const [filters, setFilters] = useState<Omit<CourseFilters, 'directions'>>(EMPTY_COURSE_FILTERS)
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const debouncedQuery = useDebouncedValue(query.trim(), 350)
  const effective: CourseFilters = { ...filters, directions, query: debouncedQuery }
  const panelCount = countActiveCourseFilters({ ...effective, directions: [] })
  const activeCount = countActiveCourseFilters(effective)
  const canTeach = !!profile?.onboarding_completed

  const results = useInfiniteQuery({
    queryKey: queryKeys.coursesSearch(effective, user?.id ?? null),
    queryFn: ({ pageParam }) => coursesService.search(effective, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return loaded < last.total && last.items.length === COURSES_PAGE_SIZE ? loaded : undefined
    },
  })

  const items = results.data?.pages.flatMap((p) => p.items) ?? []
  const total = results.data?.pages[0]?.total ?? 0
  const patch = (p: Partial<CourseFilters>) => setFilters((f) => ({ ...f, ...p }))
  const setDirections = (next: string[]) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.delete('direction')
        next.forEach((d) => p.append('direction', d))
        return p
      },
      { replace: true },
    )
  const toggleDirection = (d: string | null) =>
    setDirections(d === null ? [] : directions.includes(d as CourseDirection) ? directions.filter((x) => x !== d) : [...directions, d])
  const resetAll = () => {
    setQuery('')
    setFilters(EMPTY_COURSE_FILTERS)
    setDirections([])
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
            <GraduationCap className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold sm:text-[28px]">Курсы</h1>
            <p className="mt-1 max-w-2xl text-muted">
              Онлайн- и офлайн-обучение IT-профессиям: уроки, видео, тесты и домашние задания с проверкой преподавателем, прогресс и сертификат по итогам.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {user && (
            <Link to={ROUTES.coursesLearning}>
              <Button variant="outline">
                <BookOpen className="size-4" /> Моё обучение
              </Button>
            </Link>
          )}
          {canTeach && (
            <Link to={ROUTES.coursesNew}>
              <Button>
                <Plus className="size-4" /> Создать курс
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Link
        to={ROUTES.careers}
        className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/40 sm:p-5"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Route className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Не знаете, с чего начать?</span>
          <span className="block text-sm text-muted">Карьерные карты: что изучать шаг за шагом, чтобы получить первую работу в IT.</span>
        </span>
        <span className="hidden text-sm font-medium text-primary sm:block">Выбрать профессию →</span>
      </Link>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Направления">
        <DirectionChip active={directions.length === 0} onClick={() => toggleDirection(null)}>
          Все
        </DirectionChip>
        {COURSE_DIRECTIONS.map((d) => (
          <DirectionChip key={d} active={directions.includes(d)} onClick={() => toggleDirection(d)}>
            {COURSE_DIRECTION_LABELS[d]}
          </DirectionChip>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="flex-1">
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Чему хотите научиться? Например, React или тестирование"
            leftIcon={<Search className="size-4" />}
            aria-label="Поиск курсов"
            maxLength={100}
          />
        </div>
        <div className="flex gap-2.5">
          <Select
            aria-label="Сортировка"
            value={filters.sort}
            onChange={(e) => patch({ sort: e.target.value as CourseFilters['sort'] })}
            className="sm:w-[200px]"
          >
            <option value="new">Сначала новые</option>
            <option value="popular">Популярные</option>
            <option value="price_asc">Сначала дешевле</option>
          </Select>
          <Button variant="outline" className="lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="size-4" /> Фильтры{panelCount > 0 && ` · ${panelCount}`}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className={cn('lg:sticky lg:top-20 lg:block', filtersOpen ? 'block' : 'hidden')}>
          <Card className="space-y-5 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Фильтры</h2>
              {panelCount > 0 && (
                <Button variant="ghost" size="sm" onClick={() => patch({ levels: [], formats: [], freeOnly: false })}>
                  <RotateCcw className="size-3.5" /> Сбросить
                </Button>
              )}
            </div>
            <Field label="Уровень">
              <ChipGroup
                options={COURSE_LEVELS.map((l) => ({ value: l, label: COURSE_LEVEL_LABELS[l] }))}
                value={filters.levels}
                onChange={(levels) => patch({ levels })}
              />
            </Field>
            <Field label="Формат">
              <ChipGroup
                options={COURSE_FORMATS.map((f) => ({ value: f, label: COURSE_FORMAT_LABELS[f] }))}
                value={filters.formats}
                onChange={(formats) => patch({ formats })}
              />
            </Field>
            <Switch checked={filters.freeOnly} onChange={(freeOnly) => patch({ freeOnly })} label="Только бесплатные" />
          </Card>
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
              icon={<GraduationCap className="size-5" />}
              title={debouncedQuery || activeCount ? 'Ничего не нашлось' : 'Курсов пока нет'}
              description={
                debouncedQuery || activeCount
                  ? 'Попробуйте изменить запрос, направление или фильтры.'
                  : 'Преподаватели ещё не опубликовали курсы. Пока можно выбрать профессию по карьерной карте.'
              }
              action={
                debouncedQuery || activeCount ? (
                  <Button variant="outline" size="sm" onClick={resetAll}>
                    Сбросить поиск
                  </Button>
                ) : canTeach ? (
                  <Link to={ROUTES.coursesNew}>
                    <Button size="sm">
                      <Plus className="size-4" /> Создать первый курс
                    </Button>
                  </Link>
                ) : (
                  <Link to={ROUTES.careers}>
                    <Button variant="outline" size="sm">
                      <Route className="size-4" /> Карьерные карты
                    </Button>
                  </Link>
                )
              }
            />
          ) : (
            <>
              <p className="text-sm text-muted">
                Найдено {total} {pluralize(total, ['курс', 'курса', 'курсов'])}
              </p>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((c) => (
                  <CourseCardItem key={c.id} course={c} />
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

function DirectionChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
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
