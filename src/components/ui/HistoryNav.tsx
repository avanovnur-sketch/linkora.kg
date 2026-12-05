import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { Button } from './Button'

type NavigationApi = { canGoForward?: boolean }

/**
 * Кнопки «Назад» и «Вперёд» по истории браузера. Если страницу открыли по прямой ссылке
 * и назад идти некуда, «Назад» ведёт на запасной адрес.
 */
export function HistoryNav({ fallback = '/', className }: { fallback?: string; className?: string }) {
  const navigate = useNavigate()
  // Подписка на смену адреса, чтобы доступность кнопок пересчитывалась
  useLocation()
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
  const canForward = (window as unknown as { navigation?: NavigationApi }).navigation?.canGoForward ?? true

  return (
    <nav aria-label="История переходов" className={cn('flex items-center gap-2', className)}>
      <Button variant="outline" size="sm" onClick={() => (idx > 0 ? navigate(-1) : navigate(fallback))}>
        <ArrowLeft className="size-4" aria-hidden /> Назад
      </Button>
      <Button variant="outline" size="sm" onClick={() => navigate(1)} disabled={!canForward}>
        Вперёд <ArrowRight className="size-4" aria-hidden />
      </Button>
    </nav>
  )
}
