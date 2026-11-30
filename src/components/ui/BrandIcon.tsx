import { cn } from '@/lib/cn'

export type Brand =
  | 'google'
  | 'github'
  | 'gitlab'
  | 'telegram'
  | 'figma'
  | 'linkedin'
  | 'behance'
  | 'dribbble'

/** Логотипы внешних сервисов (lucide не содержит брендовых иконок) */
export function BrandIcon({ brand, className }: { brand: Brand; className?: string }) {
  const cls = cn('size-5 shrink-0', className)
  switch (brand) {
    case 'google':
      return (
        <svg viewBox="0 0 48 48" className={cls} aria-hidden>
          <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
        </svg>
      )
    case 'github':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden fill="currentColor">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
        </svg>
      )
    case 'gitlab':
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden>
          <path fill="#E24329" d="M12 21.5 8.3 10.1h7.4z" />
          <path fill="#FC6D26" d="M12 21.5 8.3 10.1H3.1z" />
          <path fill="#FCA326" d="m3.1 10.1-1.1 3.5c-.1.3 0 .7.3.9L12 21.5z" />
          <path fill="#E24329" d="M3.1 10.1h5.2L6.1 3.2c-.1-.4-.6-.4-.7 0z" />
          <path fill="#FC6D26" d="m12 21.5 3.7-11.4h5.2z" />
          <path fill="#FCA326" d="m20.9 10.1 1.1 3.5c.1.3 0 .7-.3.9L12 21.5z" />
          <path fill="#E24329" d="M20.9 10.1h-5.2l2.2-6.9c.1-.4.6-.4.7 0z" />
        </svg>
      )
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden>
          <circle cx="12" cy="12" r="12" fill="#26A5E4" />
          <path
            fill="#fff"
            d="m5.5 11.8 11.4-4.4c.5-.2 1 .1.8.9l-1.9 9.1c-.1.6-.5.8-1.1.5l-2.9-2.2-1.4 1.4c-.2.2-.3.3-.6.3l.2-3 5.4-4.9c.2-.2 0-.3-.3-.1l-6.7 4.2-2.9-.9c-.6-.2-.6-.6.1-.9z"
          />
        </svg>
      )
    case 'figma':
      return (
        <svg viewBox="0 0 38 57" className={cls} aria-hidden>
          <path fill="#1ABCFE" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" />
          <path fill="#0ACF83" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" />
          <path fill="#FF7262" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" />
          <path fill="#F24E1E" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" />
          <path fill="#A259FF" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden>
          <rect width="24" height="24" rx="4" fill="#0A66C2" />
          <circle cx="7" cy="7" r="1.6" fill="#fff" />
          <rect x="5.6" y="9.5" width="2.8" height="9" fill="#fff" />
          <path
            fill="#fff"
            d="M10.6 9.5h2.7v1.3c.5-.8 1.5-1.5 3-1.5 2.6 0 3.2 1.7 3.2 3.9v5.3h-2.8v-4.7c0-1.1-.2-2.1-1.4-2.1-1.3 0-1.8.9-1.8 2.1v4.7h-2.9z"
          />
        </svg>
      )
    case 'behance':
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden>
          <rect width="24" height="24" rx="4" fill="#1769FF" />
          <path
            fill="#fff"
            d="M4.5 7.5h4.1c1.6 0 2.7.8 2.7 2.1 0 .9-.5 1.5-1.2 1.8 1 .3 1.6 1 1.6 2.1 0 1.6-1.3 2.5-3 2.5H4.5zm1.9 3.3h1.9c.7 0 1.1-.3 1.1-.9s-.4-.9-1.1-.9H6.4zm0 3.6h2.1c.8 0 1.2-.4 1.2-1s-.4-1-1.2-1H6.4zM15.9 9.9c2 0 3.1 1.4 3 3.6h-4.5c.1.9.7 1.4 1.5 1.4.6 0 1-.2 1.2-.7h1.7c-.3 1.3-1.4 2.1-2.9 2.1-1.9 0-3.2-1.3-3.2-3.2s1.3-3.2 3.2-3.2zm-1.5 2.5h2.8c-.1-.8-.6-1.2-1.3-1.2s-1.3.4-1.5 1.2zM14 8h3.8v.9H14z"
          />
        </svg>
      )
    case 'dribbble':
      return (
        <svg viewBox="0 0 24 24" className={cls} aria-hidden>
          <circle cx="12" cy="12" r="11" fill="#EA4C89" />
          <g fill="none" stroke="#fff" strokeWidth="1.4">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M6.2 5.8c3.6 4 6.6 9 7.9 14.4" />
            <path d="M3.6 10.4c4.6.3 9.6-.5 13.6-3.6" />
            <path d="M8.2 19.5c2.2-3.7 6.2-6 11.9-5.4" />
          </g>
        </svg>
      )
  }
}
