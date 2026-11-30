import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BrandIcon } from '@/components/ui/BrandIcon'
import { useI18n } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { authService } from '@/services/auth.service'

export function OAuthButtons({ next, onError }: { next?: string; onError: (msg: string) => void }) {
  const { t } = useI18n()
  const [pending, setPending] = useState<'google' | 'github' | null>(null)

  const go = async (provider: 'google' | 'github') => {
    if (pending) return
    setPending(provider)
    try {
      await authService.signInWithOAuth(provider, next)
      // браузер уходит на страницу провайдера
    } catch (e) {
      onError(getErrorMessage(e))
      setPending(null)
    }
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Button variant="outline" size="lg" onClick={() => go('google')} loading={pending === 'google'} disabled={!!pending}>
        {pending !== 'google' && <BrandIcon brand="google" className="size-[18px]" />}
        <span className="truncate">Google</span>
      </Button>
      <Button variant="outline" size="lg" onClick={() => go('github')} loading={pending === 'github'} disabled={!!pending}>
        {pending !== 'github' && <BrandIcon brand="github" className="size-[18px]" />}
        <span className="truncate">GitHub</span>
      </Button>
      <span className="sr-only">
        {t.auth.continueWithGoogle} / {t.auth.continueWithGithub}
      </span>
    </div>
  )
}

export function Divider({ label }: { label: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-[12px] uppercase tracking-wider text-subtle">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
