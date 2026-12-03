import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { jobsService } from '@/services/jobs.service'

/** Добавить вакансию в избранное. Гостя отправляет на вход. */
export function FavoriteButton({
  jobId,
  initial,
  withLabel,
  className,
}: {
  jobId: string
  initial: boolean
  withLabel?: boolean
  className?: string
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [favorite, setFavorite] = useState(initial)
  const [busy, setBusy] = useState(false)

  const toggle = async () => {
    if (!user) {
      navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.jobDetail(jobId))}`)
      return
    }
    if (busy) return
    const next = !favorite
    setFavorite(next)
    setBusy(true)
    try {
      await jobsService.setFavorite(user.id, jobId, next)
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobsAll() })
    } catch (e) {
      setFavorite(!next)
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const label = favorite ? 'В избранном' : 'В избранное'
  return (
    <Button
      variant={withLabel ? 'outline' : 'ghost'}
      size={withLabel ? 'md' : 'icon'}
      onClick={toggle}
      aria-pressed={favorite}
      aria-label={label}
      title={label}
      className={className}
    >
      <Heart className={cn('size-[18px]', favorite && 'fill-danger text-danger')} />
      {withLabel && label}
    </Button>
  )
}
