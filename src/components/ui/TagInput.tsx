import { useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { controlBase } from './inputs'

/** Ввод списка тегов: Enter или запятая — добавить, Backspace — удалить последний */
export function TagInput({
  value,
  onChange,
  placeholder,
  max = 40,
  maxLength = 50,
  suggestions = [],
  id,
}: {
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
  max?: number
  maxLength?: number
  suggestions?: readonly string[]
  id?: string
}) {
  const [draft, setDraft] = useState('')

  const add = (raw: string) => {
    const tag = raw.trim().replace(/\s+/g, ' ').slice(0, maxLength)
    if (!tag) return
    if (value.some((v) => v.toLowerCase() === tag.toLowerCase())) return setDraft('')
    if (value.length >= max) return
    onChange([...value, tag])
    setDraft('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  const filtered = draft
    ? suggestions
        .filter((s) => s.toLowerCase().includes(draft.toLowerCase()) && !value.includes(s))
        .slice(0, 6)
    : []

  return (
    <div className="relative">
      <div className={cn(controlBase, 'flex min-h-10 flex-wrap items-center gap-1.5 px-2 py-1.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-ring')}>
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-surface-2 py-0.5 pl-2.5 pr-1 text-[13px]">
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((v) => v !== tag))}
              className="rounded p-0.5 text-subtle hover:bg-border hover:text-fg"
              aria-label={`Удалить ${tag}`}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => add(draft)}
          placeholder={value.length ? '' : placeholder}
          maxLength={maxLength}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-subtle"
        />
      </div>
      {filtered.length > 0 && (
        <div className="absolute z-20 mt-1 w-full animate-scale-in overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
          {filtered.map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                add(s)
              }}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-surface-2"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
