import type { Brand } from '@/components/ui/BrandIcon'

/**
 * Внешние сервисы.
 * oauthProvider — имя провайдера в Supabase Auth (если сервис поддерживает OAuth).
 * canLogin — используется для входа в платформу (страницы входа/регистрации).
 * manual — можно указать профиль вручную (ссылка или username), без OAuth.
 */
export type ServiceConfig = {
  id: Brand
  name: string
  oauthProvider: 'google' | 'github' | 'gitlab' | 'figma' | 'linkedin_oidc' | null
  canLogin: boolean
  manual: 'url' | 'telegram' | null
  urlPattern?: RegExp
  urlPlaceholder?: string
  permissions: string
  showOnProfileDefault: boolean
}

export const SERVICES: ServiceConfig[] = [
  {
    id: 'google',
    name: 'Google',
    oauthProvider: 'google',
    canLogin: true,
    manual: null,
    permissions: 'Имя, email и аватар Google-аккаунта. Используется только для входа, в профиле не показывается.',
    showOnProfileDefault: false,
  },
  {
    id: 'github',
    name: 'GitHub',
    oauthProvider: 'github',
    canLogin: true,
    manual: 'url',
    urlPattern: /^https:\/\/(www\.)?github\.com\/[A-Za-z0-9-]{1,39}\/?$/,
    urlPlaceholder: 'https://github.com/username',
    permissions:
      'Публичное имя, аватар, ссылка на профиль и список публичных репозиториев (scope read:user). Доступа к приватным репозиториям нет.',
    showOnProfileDefault: true,
  },
  {
    id: 'gitlab',
    name: 'GitLab',
    oauthProvider: 'gitlab',
    canLogin: false,
    manual: 'url',
    urlPattern: /^https:\/\/(www\.)?gitlab\.com\/[A-Za-z0-9_.-]+\/?$/,
    urlPlaceholder: 'https://gitlab.com/username',
    permissions: 'Публичное имя, username и аватар (scope read_user).',
    showOnProfileDefault: true,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    oauthProvider: null,
    canLogin: false,
    manual: 'telegram',
    permissions: 'Только username для связи. Интеграция с ботом появится позже.',
    showOnProfileDefault: true,
  },
  {
    id: 'figma',
    name: 'Figma',
    oauthProvider: 'figma',
    canLogin: false,
    manual: 'url',
    urlPattern: /^https:\/\/(www\.)?figma\.com\/@[A-Za-z0-9_.-]+\/?$/,
    urlPlaceholder: 'https://www.figma.com/@username',
    permissions: 'Имя, email и аватар Figma-аккаунта (scope current_user:read).',
    showOnProfileDefault: true,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    oauthProvider: 'linkedin_oidc',
    canLogin: false,
    manual: 'url',
    urlPattern: /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?$/,
    urlPlaceholder: 'https://www.linkedin.com/in/username',
    permissions: 'Имя, email и фото профиля (OpenID Connect: openid, profile, email).',
    showOnProfileDefault: true,
  },
  {
    id: 'behance',
    name: 'Behance',
    oauthProvider: null,
    canLogin: false,
    manual: 'url',
    urlPattern: /^https:\/\/(www\.)?behance\.net\/[A-Za-z0-9_-]+\/?$/,
    urlPlaceholder: 'https://www.behance.net/username',
    permissions: 'Ссылка на профиль, указанная вами. Behance не предоставляет публичный OAuth.',
    showOnProfileDefault: true,
  },
  {
    id: 'dribbble',
    name: 'Dribbble',
    oauthProvider: null,
    canLogin: false,
    manual: 'url',
    urlPattern: /^https:\/\/(www\.)?dribbble\.com\/[A-Za-z0-9_-]+\/?$/,
    urlPlaceholder: 'https://dribbble.com/username',
    permissions: 'Ссылка на профиль, указанная вами. OAuth-интеграция появится позже.',
    showOnProfileDefault: true,
  },
]

export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s])) as Record<Brand, ServiceConfig>
