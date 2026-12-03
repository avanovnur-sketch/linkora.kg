import { Badge } from '@/components/ui/display'
import {
  APPLICATION_STATUS_FOR_APPLICANT,
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_TONES,
  JOB_STATUS_LABELS,
  JOB_STATUS_TONES,
} from '@/constants/jobs'
import type { Enums } from '@/types/database'

export function JobStatusBadge({ status }: { status: Enums<'job_status'> }) {
  return <Badge tone={JOB_STATUS_TONES[status]}>{JOB_STATUS_LABELS[status]}</Badge>
}

export function ApplicationStatusBadge({
  status,
  forApplicant,
}: {
  status: Enums<'application_status'>
  forApplicant?: boolean
}) {
  return (
    <Badge tone={APPLICATION_STATUS_TONES[status]}>
      {forApplicant ? APPLICATION_STATUS_FOR_APPLICANT[status] : APPLICATION_STATUS_LABELS[status]}
    </Badge>
  )
}
