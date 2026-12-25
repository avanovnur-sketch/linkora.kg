import { Check, Languages } from 'lucide-react'
import { DropdownMenu } from '@/components/ui/Popover'
import { LOCALES, useI18n } from '@/i18n'
import { cn } from '@/lib/cn'

/** Кнопка выбора языка интерфейса: кыргызский, русский, английский */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n()
  const current = LOCALES.find((l) => l.value === locale) ?? LOCALES[1]
  return (
    <DropdownMenu
      label="Язык интерфейса"
      items={LOCALES.map((l) => ({
        label: <span data-no-translate>{l.label}</span>,
        icon: <Check className={cn(l.value === locale ? 'opacity-100' : 'opacity-0')} />,
        onSelect: () => setLocale(l.value),
      }))}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label="Язык интерфейса"
          title="Язык интерфейса"
          className={cn(
            'inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg',
            className,
          )}
        >
          <Languages className="size-[18px]" />
          <span data-no-translate>{current.short}</span>
        </button>
      )}
    />
  )
}
