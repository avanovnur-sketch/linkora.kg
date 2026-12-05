import { useCallback } from 'react'
import { useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import type { Post, PostCore } from '@/types/community'

/** Похоже ли значение из кэша на публикацию (а не на комментарий, теги или статистику) */
function isPost(x: unknown): x is Post {
  return !!x && typeof x === 'object' && 'kind' in x && 'author' in x && 'reactions_count' in x
}

function core(p: Post): PostCore {
  const rest: Partial<Post> = { ...p }
  delete rest.repost_of
  delete rest.bookmarked_at
  return rest as PostCore
}

function patch(x: Post, next: Post): Post {
  if (x.id === next.id) return { ...next, bookmarked_at: x.bookmarked_at }
  if (x.repost_of && 'kind' in x.repost_of && x.repost_of.id === next.id) return { ...x, repost_of: core(next) }
  return x
}

function mapCached(data: unknown, fn: (p: Post) => Post | null): unknown {
  if (!data || typeof data !== 'object') return data
  if ('pages' in data && Array.isArray((data as InfiniteData<unknown>).pages)) {
    const d = data as InfiniteData<unknown>
    return {
      ...d,
      pages: d.pages.map((page) => (Array.isArray(page) && (page.length === 0 || isPost(page[0])) ? page.map(fn).filter(Boolean) : page)),
    }
  }
  if (Array.isArray(data)) return data.length && isPost(data[0]) ? data.map(fn).filter(Boolean) : data
  if (isPost(data)) return fn(data) ?? data
  return data
}

/** Обновить публикацию во всех лентах и на её странице */
export function updatePostEverywhere(qc: QueryClient, next: Post) {
  qc.setQueriesData({ queryKey: queryKeys.communityAll() }, (data) => mapCached(data, (p) => patch(p, next)))
}

/** Убрать публикацию из лент (после удаления) */
export function removePostEverywhere(qc: QueryClient, id: string) {
  qc.setQueriesData({ queryKey: queryKeys.communityAll() }, (data) => {
    if (isPost(data)) return data
    return mapCached(data, (p) =>
      p.id === id ? null : p.repost_of?.id === id ? { ...p, repost_of: { id, unavailable: true } } : p,
    )
  })
}

export function usePostCache() {
  const qc = useQueryClient()
  return {
    update: useCallback((p: Post) => updatePostEverywhere(qc, p), [qc]),
    remove: useCallback((id: string) => removePostEverywhere(qc, id), [qc]),
    invalidate: useCallback(() => qc.invalidateQueries({ queryKey: queryKeys.communityAll() }), [qc]),
  }
}
