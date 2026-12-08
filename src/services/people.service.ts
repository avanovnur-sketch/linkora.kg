import { supabase } from '@/lib/supabase'
import { AppError, getErrorMessage } from '@/lib/errors'
import type {
  CompanyCard,
  CompanyFilters,
  DeveloperCard,
  DeveloperFilters,
  PeopleSearchResult,
} from '@/types/people'

export const PEOPLE_PAGE_SIZE = 20

const nonEmpty = <T>(list: T[]) => (list.length ? list : undefined)

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

/** Каталог людей. Приватность и блокировки учитывает сервер (search_people). */
export const peopleService = {
  searchDevelopers(filters: DeveloperFilters, offset = 0, limit = PEOPLE_PAGE_SIZE) {
    return rpc<PeopleSearchResult<DeveloperCard>>(
      supabase.rpc('search_people', {
        p_type: 'developer',
        p_query: filters.query.trim() || undefined,
        p_specializations: nonEmpty(filters.specializations),
        p_skills: nonEmpty(filters.skills),
        p_work_statuses: nonEmpty(filters.workStatuses),
        p_work_formats: nonEmpty(filters.workFormats),
        p_city: filters.city.trim() || undefined,
        p_sort: filters.sort,
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },

  searchCompanies(filters: CompanyFilters, offset = 0, limit = PEOPLE_PAGE_SIZE) {
    return rpc<PeopleSearchResult<CompanyCard>>(
      supabase.rpc('search_people', {
        p_type: 'company',
        p_query: filters.query.trim() || undefined,
        p_activities: nonEmpty(filters.activities),
        p_verified_only: filters.verifiedOnly || undefined,
        p_city: filters.city.trim() || undefined,
        p_sort: filters.sort,
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },
}
