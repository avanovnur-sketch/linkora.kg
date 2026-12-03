import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { developerService } from '@/services/developer.service'

/** Названия навыков из общего справочника — подсказки при вводе */
export function useSkillSuggestions(): string[] {
  const { data } = useQuery({
    queryKey: queryKeys.skillCatalog(),
    queryFn: () => developerService.listSkillCatalog(),
    staleTime: 5 * 60_000,
  })
  return useMemo(() => (data ?? []).map((s) => s.name), [data])
}
