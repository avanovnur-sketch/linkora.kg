import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { UserIdentity } from '@supabase/supabase-js'
import { ExternalLink, GitFork, Info, KeyRound, Link2, RefreshCw, Star, Unplug } from 'lucide-react'
import { BrandIcon } from '@/components/ui/BrandIcon'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, Spinner } from '@/components/ui/display'
import { Input, Switch } from '@/components/ui/inputs'
import { useToast } from '@/components/ui/Toast'
import { SERVICES, type ServiceConfig } from '@/constants/providers'
import { useAuth } from '@/features/auth/AuthProvider'
import { useEnabledProviders } from '@/features/auth/useEnabledProviders'
import { getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { authService } from '@/services/auth.service'
import { socialService, type GithubRepo } from '@/services/social.service'
import type { Json, SocialAccountRow } from '@/types/database'
import { formatDate } from '@/utils/format'

type Status = 'oauth' | 'manual' | 'login-only' | 'none'

function statusOf(service: ServiceConfig, identity?: UserIdentity, row?: SocialAccountRow): Status {
  if (row?.connection_type === 'oauth' && row.is_verified) return 'oauth'
  if (row?.connection_type === 'manual') return 'manual'
  if (identity) return 'login-only'
  void service
  return 'none'
}

export function ConnectedAccounts() {
  const { user } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [identities, setIdentities] = useState<UserIdentity[] | null>(null)
  const [rows, setRows] = useState<SocialAccountRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const handledLinked = useRef(false)
  const { isEnabled, loading: providersLoading } = useEnabledProviders()
  const userId = user!.id

  const load = useCallback(async () => {
    try {
      const [ids, list] = await Promise.all([authService.getIdentities(), socialService.list(userId)])
      setIdentities(ids)
      setRows(list)
      return { ids, list }
    } catch (e) {
      setError(getErrorMessage(e))
      return null
    }
  }, [userId])

  /** Сохранить подключение из OAuth-идентичности (+ репозитории для GitHub) */
  const syncFromIdentity = useCallback(
    async (service: ServiceConfig, identity: UserIdentity) => {
      let data: Json = {}
      let scopes: string[] = []
      if (service.id === 'github') {
        const login = (identity.identity_data?.user_name as string | undefined) ?? (identity.identity_data?.preferred_username as string | undefined)
        if (login) {
          const { data: s } = await supabase.auth.getSession()
          const repos = await socialService.fetchGithubRepos(login, s.session?.provider_token)
          data = { repos: repos.filter((r) => !r.fork).slice(0, 20) } as unknown as Json
          scopes = ['read:user']
        }
      }
      await socialService.saveFromIdentity(userId, service.id, identity, { data, scopes })
    },
    [userId],
  )

  useEffect(() => {
    void (async () => {
      const res = await load()
      // Возврат после привязки аккаунта: /dashboard/connections?linked=github
      const linked = params.get('linked')
      if (!res || !linked || handledLinked.current) return
      handledLinked.current = true
      const service = SERVICES.find((s) => s.id === linked)
      const identity = service?.oauthProvider ? res.ids.find((i) => i.provider === service.oauthProvider) : undefined
      setParams({}, { replace: true })
      if (!service || !identity) {
        toast.error('Не удалось подтвердить подключение. Попробуйте ещё раз.')
        return
      }
      try {
        if (service.showOnProfileDefault) await syncFromIdentity(service, identity)
        toast.success(`${service.name} подключён`)
        await load()
      } catch (e) {
        toast.error(getErrorMessage(e))
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!identities || providersLoading) return <Spinner />

  const loginMethods = identities.length

  const act = async (key: string, fn: () => Promise<void>, success?: string) => {
    if (busy) return
    setBusy(key)
    try {
      await fn()
      if (success) toast.success(success)
      await load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Вход через сервис и подключение к профилю — разные вещи">
        <b>Вход</b> — вы можете авторизоваться на платформе через этот сервис (Google, GitHub). <b>Подключение к профилю</b> —
        данные сервиса показываются в вашем публичном профиле. Подтверждёнными считаются только подключения через OAuth;
        ссылки, указанные вручную, помечаются как «не подтверждено».
      </Alert>

      <div className="grid gap-4">
        {SERVICES.map((service) => {
          const identity = service.oauthProvider ? identities.find((i) => i.provider === service.oauthProvider) : undefined
          const row = rows.find((r) => r.provider === service.id)
          // Провайдер выключен в Supabase — кнопку «Подключить» не показываем.
          // Если у сервиса нет и ручного способа и он ещё не подключён, карточку скрываем целиком.
          const oauthEnabled = !!service.oauthProvider && isEnabled(service.oauthProvider)
          if (!identity && !row && !service.manual && !oauthEnabled) return null
          return (
            <ServiceCard
              key={service.id}
              service={service}
              identity={identity}
              row={row}
              oauthEnabled={oauthEnabled}
              busy={busy}
              canUnlink={loginMethods > 1}
              onConnect={() =>
                act(`connect-${service.id}`, async () => {
                  await authService.linkIdentity(service.oauthProvider!, {
                    scopes: service.id === 'github' ? 'read:user' : undefined,
                    next: `/dashboard/connections?linked=${service.id}`,
                  })
                })
              }
              onSync={() => identity && act(`sync-${service.id}`, () => syncFromIdentity(service, identity), 'Данные обновлены')}
              onDisconnect={() =>
                act(
                  `disconnect-${service.id}`,
                  async () => {
                    if (identity) {
                      if (loginMethods <= 1) throw new Error('Нельзя отключить единственный способ входа. Сначала установите пароль в настройках аккаунта.')
                      await authService.unlinkIdentity(identity)
                    }
                    if (row) await socialService.remove(userId, service.id)
                  },
                  `${service.name} отключён`,
                )
              }
              onRemoveRow={() => act(`remove-${service.id}`, () => socialService.remove(userId, service.id), 'Удалено из профиля')}
              onSaveManual={(value) =>
                act(
                  `manual-${service.id}`,
                  async () => {
                    await socialService.saveManual(
                      userId,
                      service.id,
                      service.manual === 'telegram' ? { username: value } : { profileUrl: value },
                    )
                  },
                  'Сохранено',
                )
              }
              onToggleShow={(show) => row && act(`show-${service.id}`, () => socialService.setShowOnProfile(row.id, show))}
            />
          )
        })}
      </div>
    </div>
  )
}

function ServiceCard({
  service,
  identity,
  row,
  oauthEnabled,
  busy,
  canUnlink,
  onConnect,
  onSync,
  onDisconnect,
  onRemoveRow,
  onSaveManual,
  onToggleShow,
}: {
  service: ServiceConfig
  identity?: UserIdentity
  row?: SocialAccountRow
  oauthEnabled: boolean
  busy: string | null
  canUnlink: boolean
  onConnect: () => void
  onSync: () => void
  onDisconnect: () => void
  onRemoveRow: () => void
  onSaveManual: (value: string) => void
  onToggleShow: (show: boolean) => void
}) {
  const status = statusOf(service, identity, row)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualValue, setManualValue] = useState(row?.connection_type === 'manual' ? (service.manual === 'telegram' ? row.username ?? '' : row.profile_url ?? '') : '')
  const [manualError, setManualError] = useState<string | null>(null)
  const repos = ((row?.data as { repos?: GithubRepo[] } | null)?.repos ?? []).slice(0, 6)

  const saveManual = () => {
    const v = manualValue.trim()
    if (service.manual === 'telegram') {
      if (!/^@?[A-Za-z0-9_]{5,32}$/.test(v)) return setManualError('Username Telegram: 5–32 символа — латиница, цифры, _')
      onSaveManual(v.startsWith('@') ? v : `@${v}`)
    } else {
      if (service.urlPattern && !service.urlPattern.test(v)) return setManualError(`Ссылка должна быть вида ${service.urlPlaceholder}`)
      onSaveManual(v)
    }
    setManualError(null)
    setManualOpen(false)
  }

  const badge = {
    oauth: <Badge tone="success">Подключено · подтверждено</Badge>,
    manual: <Badge tone="warning">Указано вручную · не подтверждено</Badge>,
    'login-only': <Badge tone="primary">Используется для входа</Badge>,
    none: <Badge>Не подключено</Badge>,
  }[status]

  const isBusy = (k: string) => busy === `${k}-${service.id}`

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-bg">
          <BrandIcon brand={service.id} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{service.name}</h3>
            {badge}
            {identity && service.canLogin && status !== 'login-only' && (
              <Badge>
                <KeyRound className="size-3" /> Вход
              </Badge>
            )}
          </div>
          {row?.username || row?.profile_url ? (
            <p className="mt-1 truncate text-sm text-muted">
              {row.profile_url ? (
                <a href={row.profile_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:text-primary">
                  {row.username ? `@${row.username.replace(/^@/, '')}` : row.profile_url} <ExternalLink className="size-3" />
                </a>
              ) : (
                row.username
              )}
              {row.last_synced_at && <span className="text-subtle"> · обновлено {formatDate(row.last_synced_at)}</span>}
            </p>
          ) : identity ? (
            <p className="mt-1 text-sm text-muted">{(identity.identity_data?.email as string | undefined) ?? 'Аккаунт привязан'}</p>
          ) : null}
          <p className="mt-2 flex gap-1.5 text-[12.5px] text-subtle">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <b className="font-medium text-muted">Разрешения:</b> {service.permissions}
            </span>
          </p>
        </div>

        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          {oauthEnabled && !identity && (
            <Button size="sm" onClick={onConnect} loading={isBusy('connect')}>
              <Link2 className="size-4" /> Подключить
            </Button>
          )}
          {identity && service.showOnProfileDefault && (
            <Button size="sm" variant="outline" onClick={onSync} loading={isBusy('sync')}>
              <RefreshCw className="size-4" /> {status === 'oauth' ? 'Обновить' : 'Показать в профиле'}
            </Button>
          )}
          {service.manual && status !== 'oauth' && (
            <Button size="sm" variant="outline" onClick={() => setManualOpen((v) => !v)}>
              {status === 'manual' ? 'Изменить' : service.manual === 'telegram' ? 'Указать username' : 'Указать ссылку'}
            </Button>
          )}
          {identity && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onDisconnect}
              loading={isBusy('disconnect')}
              disabled={!canUnlink}
              title={!canUnlink ? 'Это единственный способ входа' : undefined}
            >
              <Unplug className="size-4" /> Отключить
            </Button>
          )}
          {!identity && row && (
            <Button size="sm" variant="ghost" onClick={onRemoveRow} loading={isBusy('remove')}>
              <Unplug className="size-4" /> Отключить
            </Button>
          )}
        </div>
      </div>

      {manualOpen && (
        <div className="mt-4 flex animate-fade-in flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder={service.manual === 'telegram' ? '@username' : service.urlPlaceholder}
              aria-invalid={!!manualError}
              aria-label={`${service.name}: ссылка`}
            />
            {manualError && <p className="mt-1 text-[12.5px] text-danger">{manualError}</p>}
          </div>
          <Button size="md" onClick={saveManual} loading={isBusy('manual')}>
            Сохранить
          </Button>
        </div>
      )}

      {row && (
        <div className="mt-4 border-t border-border pt-4">
          <Switch checked={row.show_on_profile} onChange={onToggleShow} label="Показывать в публичном профиле" />
        </div>
      )}

      {repos.length > 0 && (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2.5 text-[13px] font-medium">Публичные репозитории</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {repos.map((r) => (
              <li key={r.html_url}>
                <a href={r.html_url} target="_blank" rel="noreferrer noopener" className="block rounded-lg border border-border px-3 py-2.5 transition-colors hover:border-primary">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  {r.description && <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">{r.description}</p>}
                  <p className="mt-1 flex items-center gap-3 text-[11.5px] text-subtle">
                    {r.language && <span>{r.language}</span>}
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="size-3" /> {r.stargazers_count}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <GitFork className="size-3" /> {r.forks_count}
                    </span>
                  </p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
