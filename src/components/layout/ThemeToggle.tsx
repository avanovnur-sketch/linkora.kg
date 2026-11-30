import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePreference } from '@/features/theme/ThemeProvider'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'

const ORDER: ThemePreference[] = ['light', 'dark', 'system']
const ICONS = { light: Sun, dark: Moon, system: Monitor }

/** Компактная кнопка: циклически переключает тему */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n()
  const Icon = ICONS[theme]
  const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className={cn('grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg', className)}
      aria-label={`${t.theme.toggle}: ${t.theme[theme]}`}
      title={`${t.theme.toggle}: ${t.theme[theme]}`}
    >
      <Icon className="size-[18px]" />
    </button>
  )
}

/** Сегментированный выбор темы для страницы настроек */
export function ThemeSegmented({ value, onChange }: { value: ThemePreference; onChange: (t: ThemePreference) => void }) {
  const { t } = useI18n()
  return (
    <div className="inline-flex rounded-xl border border-border bg-surface-2 p-1" role="radiogroup">
      {ORDER.map((opt) => {
        const Icon = ICONS[opt]
        const active = value === opt
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-all',
              active ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            <Icon className="size-4" />
            {t.theme[opt]}
          </button>
        )
      })}
    </div>
  )
}
