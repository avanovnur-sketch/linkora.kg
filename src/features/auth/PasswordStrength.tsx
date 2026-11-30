import { Check, Circle } from 'lucide-react'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/cn'
import { passwordRules } from '@/schemas/auth'

export function PasswordStrength({ password }: { password: string }) {
  const { t } = useI18n()
  const passed = passwordRules.map((r) => ({ key: r.key, ok: r.test(password) }))
  const score = passed.filter((p) => p.ok).length
  const level = !password ? 0 : score <= 2 ? 1 : score === 3 ? 2 : score === 4 ? 3 : 4
  const labels = ['', t.auth.passwordStrength.weak, t.auth.passwordStrength.medium, t.auth.passwordStrength.good, t.auth.passwordStrength.strong]
  const colors = ['bg-border', 'bg-danger', 'bg-warning', 'bg-primary', 'bg-success']

  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={cn('h-1 rounded-full transition-colors duration-300', i <= level ? colors[level] : 'bg-border')} />
          ))}
        </div>
        {level > 0 && <span className="w-20 text-right text-[12px] text-muted">{labels[level]}</span>}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {passed.map(({ key, ok }) => (
          <li key={key} className={cn('flex items-center gap-1.5 text-[12px] transition-colors', ok ? 'text-success' : 'text-subtle')}>
            {ok ? <Check className="size-3.5" /> : <Circle className="size-3" />}
            {t.auth.passwordStrength.rules[key]}
          </li>
        ))}
      </ul>
    </div>
  )
}
