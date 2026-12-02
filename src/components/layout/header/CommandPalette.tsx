import { useMemo, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { CornerDownLeft, LogIn, Moon, Search, UserPlus } from 'lucide-react'
import { Kbd } from '@/components/ui/Tooltip'
import { flattenLinks, type NavSection } from '@/config/navigation'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { useTheme } from '@/features/theme/ThemeProvider'
import { useNavigation } from '@/hooks/useNavigation'
import { cn } from '@/lib/cn'

type Result = {
  id: string
  group: string
  label: string
  hint?: string
  icon: NavSection['icon']
  run: () => void
}

const normalize = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim()

/**
 * Глобальный поиск (Ctrl/⌘ + K).
 * Этап 1: поиск по разделам и страницам платформы с учётом ролей.
 * Поиск по вакансиям, проектам, курсам и специалистам подключается на этапах этих модулей.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return createPortal(<PaletteDialog onClose={onClose} />, document.body)
}

function PaletteDialog({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const { session } = useAuth()
  const { resolved, setTheme } = useTheme()
  const { platform, personal } = useNavigation()

  const all = useMemo<Result[]>(() => {
    const go = (to: string) => () => {
      onClose()
      navigate(to)
    }
    const sections = [...platform, ...personal]
    const res: Result[] = sections.map((s) => ({ id: `s-${s.id}`, group: 'Разделы', label: s.label, icon: s.icon, run: go(s.to) }))
    for (const { section, item } of flattenLinks(sections)) {
      if (item.to === section.to) continue
      res.push({ id: `i-${section.id}-${item.id}`, group: 'Страницы', label: item.label, hint: section.label, icon: item.icon, run: go(item.to!) })
    }
    if (!session) {
      res.push({ id: 'a-login', group: 'Действия', label: 'Войти', icon: LogIn, run: go(ROUTES.login) })
      res.push({ id: 'a-register', group: 'Действия', label: 'Создать аккаунт', icon: UserPlus, run: go(ROUTES.register) })
    }
    res.push({
      id: 'a-theme',
      group: 'Действия',
      label: resolved === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему',
      icon: Moon,
      run: () => {
        setTheme(resolved === 'dark' ? 'light' : 'dark')
        onClose()
      },
    })
    return res
  }, [platform, personal, session, resolved, setTheme, navigate, onClose])

  const results = useMemo(() => {
    const q = normalize(query)
    if (!q) return all
    return all.filter((r) => normalize(`${r.label} ${r.hint ?? ''}`).includes(q))
  }, [all, query])

  const current = Math.min(active, Math.max(0, results.length - 1))

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((current + 1) % Math.max(1, results.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((current - 1 + results.length) % Math.max(1, results.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      results[current]?.run()
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  let lastGroup = ''

  return (
    <div className="fixed inset-0 z-modal flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Поиск по Linkora" className="relative w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-border bg-surface shadow-modal">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-5 shrink-0 text-subtle" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Поиск разделов и страниц…"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[current] ? `palette-${results[current].id}` : undefined}
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul id="palette-results" role="listbox" className="scrollbar-thin max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-muted">
              Ничего не найдено. Поиск по вакансиям, проектам и курсам появится вместе с этими разделами.
            </li>
          )}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null
            lastGroup = r.group
            const Icon = r.icon
            return (
              <li key={r.id} role="presentation">
                {header && <p className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">{header}</p>}
                <button
                  id={`palette-${r.id}`}
                  role="option"
                  aria-selected={i === current}
                  type="button"
                  onMouseMove={() => setActive(i)}
                  onClick={r.run}
                  className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm', i === current ? 'bg-primary-soft text-primary' : 'text-fg')}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="flex-1 truncate">{r.label}</span>
                  {r.hint && <span className="truncate text-[12px] text-subtle">{r.hint}</span>}
                  {i === current && <CornerDownLeft className="size-4 shrink-0" />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
