import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { logger } from './logger'

/** Ошибки доступа и валидации повторять бессмысленно — повторяем только сетевые сбои */
function shouldRetry(failureCount: number, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (/прав|авториз|проверку|не найден|permission|denied|invalid/i.test(message)) return false
  return failureCount < 2
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => logger.warn('Ошибка запроса', { queryKey: query.queryKey, error }),
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => logger.warn('Ошибка изменения данных', { mutationKey: mutation.options.mutationKey, error }),
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: shouldRetry,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
})
