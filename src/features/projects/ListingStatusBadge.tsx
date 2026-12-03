import { Badge } from '@/components/ui/display'
import { LISTING_STATUS_LABELS, LISTING_STATUS_TONES } from '@/constants/projects'
import type { Enums } from '@/types/database'

export function ListingStatusBadge({ status }: { status: Enums<'listing_status'> }) {
  return <Badge tone={LISTING_STATUS_TONES[status]}>{LISTING_STATUS_LABELS[status]}</Badge>
}
