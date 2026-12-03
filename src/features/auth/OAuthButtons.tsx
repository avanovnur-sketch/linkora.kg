import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BrandIcon } from '@/components/ui/BrandIcon'
import { Skeleton } from '@/components/ui/Skeleton'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { authService } from '@/services/auth.service'
import { useEnabledProviders } from './useEnabledProviders'

type LoginProvider = 'google' | 'github'

const LOGIN_PROVIDERS: { id: LoginProvider; label: string }[] = [
  { id: 'google', label: 'Google' },
  { id: 'github', label: 'GitHub' },
]

/**
 * Кнопки входа через внешние сервисы и разделитель «или» под ними.
 * Показываются только провайдеры, включённые в Supabase; если не включён ни один,
 * блок (вместе с разделителем) не выводится.
 */
export function OAuthButtons({
  next,
  onError,
  dividerLabel,
}: {
  next?: string
  onError: (msg: string) => void
  dividerLabel?: string
}) {
  const { t } = useI18n()
  const [pending, setPending] = useState<LoginProvider | null>(null)
  const { isEnabled, loading } = useEnabledProviders()

  const go = async (provider: LoginProvider) => {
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

  const divider = dividerLabel ? <Divider label={dividerLabel} /> : null

  if (loading) {
    return (
      <>
        <div className="grid grid-cols-2 gap-2.5" aria-busy="true">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
        {divider}
      </>
    )
  }

  const visible = LOGIN_PROVIDERS.filter((p) => isEnabled(p.id))
  if (visible.length === 0) return null

  return (
    <>
      <div className={cn('grid gap-2.5', visible.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
        {visible.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            size="lg"
            onClick={() => go(p.id)}
            loading={pending === p.id}
            disabled={!!pending}
            aria-label={p.id === 'google' ? t.auth.continueWithGoogle : t.auth.continueWithGithub}
          >
            {pending !== p.id && <BrandIcon brand={p.id} className="size-[18px]" />}
            <span className="truncate">{p.label}</span>
          </Button>
        ))}
      </div>
      {divider}
    </>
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
