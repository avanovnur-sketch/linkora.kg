import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { queryKeys } from '@/lib/queryKeys'
import { developerService } from '@/services/developer.service'

export type JobMatch = {
  /** Доля навыков вакансии, которые есть у специалиста, 0–100 */
  percent: number
  matched: string[]
  missing: string[]
}

const norm = (s: string) => s.trim().toLowerCase()

/** Совпадение навыков вакансии с навыками специалиста. null — сравнивать не с чем. */
export function computeJobMatch(jobSkills: string[], mySkills: Set<string> | null): JobMatch | null {
  if (!mySkills || mySkills.size === 0 || jobSkills.length === 0) return null
  const matched: string[] = []
  const missing: string[] = []
  for (const s of jobSkills) (mySkills.has(norm(s)) ? matched : missing).push(s)
  return { percent: Math.round((matched.length / jobSkills.length) * 100), matched, missing }
}

/**
 * Навыки текущего специалиста в виде множества (в нижнем регистре).
 * Тот же ключ кэша, что и в анкете: после правки навыков проценты обновятся сами.
 */
export function useMySkillSet(): Set<string> | null {
  const { user, profile } = useAuth()
  const isDeveloper = !!user && profile?.account_type === 'developer'
  const query = useQuery({
    queryKey: queryKeys.developerSkills(user?.id ?? ''),
    queryFn: () => developerService.listMySkills(user!.id),
    enabled: isDeveloper,
    staleTime: 5 * 60_000,
  })
  return useMemo(() => {
    if (!isDeveloper || !query.data) return null
    return new Set(query.data.map((s) => norm(s.skill.name)))
  }, [isDeveloper, query.data])
}

/** Оттенок бейджа по проценту совпадения */
export function matchTone(percent: number): 'success' | 'primary' | 'neutral' {
  if (percent >= 70) return 'success'
  if (percent >= 40) return 'primary'
  return 'neutral'
}
