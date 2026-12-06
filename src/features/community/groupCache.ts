import { useCallback } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Group } from '@/types/community'

/** Обновить группу во всех загруженных списках и на её странице */
export function updateGroupEverywhere(qc: QueryClient, next: Group) {
  qc.setQueriesData<Group>({ queryKey: ['community', 'group', next.slug] }, (g) => (g ? next : g))
  qc.setQueriesData<{ pages: Group[][]; pageParams: unknown[] }>({ queryKey: ['community', 'groups'] }, (data) =>
    data ? { ...data, pages: data.pages.map((page) => page.map((g) => (g.id === next.id ? next : g))) } : data,
  )
}

export function useGroupCache() {
  const qc = useQueryClient()
  const update = useCallback((g: Group) => updateGroupEverywhere(qc, g), [qc])
  /** После вступления/выхода меняется видимость публикаций: сбрасываем ленты и списки */
  const refresh = useCallback(
    (g: Group) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['community', 'group-feed', g.id] }),
        qc.invalidateQueries({ queryKey: ['community', 'group-members', g.id] }),
        qc.invalidateQueries({ queryKey: ['community', 'groups'] }),
        qc.invalidateQueries({ queryKey: ['community', 'feed'] }),
      ]),
    [qc],
  )
  return { update, refresh }
}
