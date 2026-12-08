import type { CompanyFilters, DeveloperFilters } from '@/types/people'

export function countDeveloperFilters(f: DeveloperFilters) {
  return f.specializations.length + f.skills.length + f.workStatuses.length + f.workFormats.length + (f.city ? 1 : 0)
}

export function countCompanyFilters(f: CompanyFilters) {
  return f.activities.length + (f.verifiedOnly ? 1 : 0) + (f.city ? 1 : 0)
}
