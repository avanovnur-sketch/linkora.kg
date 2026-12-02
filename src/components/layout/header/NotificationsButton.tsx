import { Bell, BellOff } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { useNavBadges } from '@/hooks/useNavigation'

/**
 * Уведомления. Таблицы уведомлений пока нет (появится вместе с мессенджером и вакансиями),
 * поэтому панель честно сообщает, что уведомлений нет, — без фиктивных данных.
 */
export function NotificationsButton() {
  const count = useNavBadges().notifications ?? 0
  return (
    <Popover
      label="Уведомления"
      className="w-80"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={count ? `Уведомления: ${count} новых` : 'Уведомления'}
          className="relative grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Bell className="size-[18px]" />
          {count > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger ring-2 ring-bg" />}
        </button>
      )}
    >
      <div className="border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">Уведомления</p>
      </div>
      <div className="flex flex-col items-center px-6 py-8 text-center">
        <span className="mb-3 grid size-10 place-items-center rounded-xl bg-surface-2 text-subtle">
          <BellOff className="size-5" />
        </span>
        <p className="text-sm font-medium">Уведомлений пока нет</p>
        <p className="mt-1 text-[12.5px] text-muted">
          Здесь будут отклики, сообщения и события по заказам — система уведомлений появится вместе с этими разделами.
        </p>
      </div>
    </Popover>
  )
}
