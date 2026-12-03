import { Badge } from '@/components/ui/display'
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/constants/services'
import type { Enums } from '@/types/database'

export function OrderStatusBadge({ status }: { status: Enums<'order_status'> }) {
  return <Badge tone={ORDER_STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>
}
