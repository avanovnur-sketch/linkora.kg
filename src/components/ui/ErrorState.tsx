import type { ReactNode } from 'react'
import { RefreshCw, TriangleAlert, WifiOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

/** Состояние ошибки с возможностью повторить действие */
export function ErrorState({
  title = 'Не удалось загрузить данные',
  description,
  onRetry,
  action,
  offline,
  className,
}: {
  title?: ReactNode
  description?: ReactNode
  onRetry?: () => void
  action?: ReactNode
  offline?: boolean
  className?: string
}) {
  const Icon = offline ? WifiOff : TriangleAlert
  return (
    <div role="alert" className={cn('flex flex-col items-center rounded-2xl border border-danger/25 bg-danger-soft/40 px-6 py-10 text-center', className)}>
      <span className="mb-3 grid size-11 place-items-center rounded-xl bg-danger-soft text-danger">
        <Icon className="size-5" />
      </span>
      <p className="font-medium">{offline ? 'Нет подключения к интернету' : title}</p>
      {description && <p className="mt-1 max-w-md text-[13px] text-muted">{description}</p>}
      {(onRetry || action) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw className="size-4" /> Повторить
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  )
}
