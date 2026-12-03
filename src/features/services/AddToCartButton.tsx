import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { marketService } from '@/services/market.service'

/** «В корзину» / «Перейти в корзину». Если goToCart — сразу открывает корзину (кнопка «Заказать»). */
export function AddToCartButton({
  offerId,
  inCart,
  goToCart,
  label = 'В корзину',
  variant = 'primary',
  className,
}: {
  offerId: string
  inCart: boolean
  goToCart?: boolean
  label?: string
  variant?: 'primary' | 'outline'
  className?: string
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)

  if (inCart) {
    return (
      <Button size="lg" variant={variant} className={className} onClick={() => navigate(ROUTES.servicesCart)}>
        <ShoppingCart className="size-4" /> Перейти в корзину
      </Button>
    )
  }

  const add = async () => {
    if (!user) {
      navigate(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.serviceDetail(offerId))}`)
      return
    }
    setBusy(true)
    try {
      await marketService.addToCart(user.id, offerId)
      await queryClient.invalidateQueries({ queryKey: queryKeys.servicesAll() })
      if (goToCart) navigate(ROUTES.servicesCart)
      else toast.success('Добавлено в корзину')
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="lg" variant={variant} className={className} onClick={add} loading={busy}>
      <ShoppingCart className="size-4" /> {label}
    </Button>
  )
}
