import { useState } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { ADMIN_PAGE } from '@/services/admin.service'
import type { Paged } from '@/types/admin'

/** Список панели с подгрузкой «Показать ещё» */
export function useAdminList<T>(kind: string, filters: unknown, fetch: (offset: number) => Promise<Paged<T>>) {
  const q = useInfiniteQuery({
    queryKey: queryKeys.adminList(kind, filters),
    queryFn: ({ pageParam }) => fetch(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0)
      return last.items.length === ADMIN_PAGE && loaded < last.count ? loaded : undefined
    },
  })
  const items = q.data?.pages.flatMap((p) => p.items) ?? []
  const count = q.data?.pages[0]?.count ?? 0
  return { q, items, count }
}

/**
 * Действие в панели: блокирует кнопки, показывает итог, обновляет все списки и счётчики.
 * busy — id элемента, над которым идёт действие.
 */
export function useAdminAction() {
  const toast = useToast()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const run = async (id: string, fn: () => Promise<unknown>, success?: string) => {
    setBusy(id)
    try {
      await fn()
      if (success) toast.success(success)
      await qc.invalidateQueries({ queryKey: queryKeys.adminAll() })
      return true
    } catch (e) {
      toast.error(getErrorMessage(e))
      return false
    } finally {
      setBusy(null)
    }
  }
  return { run, busy }
}
