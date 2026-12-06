import {
  Award,
  Bell,
  Briefcase,
  GraduationCap,
  Layers,
  MessagesSquare,
  Search,
  ShoppingBag,
  Store,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/cn'

const RAIL: LucideIcon[] = [Briefcase, Layers, Store, GraduationCap, UsersRound, MessagesSquare]

const TILES: Array<{ icon: LucideIcon; label: string; tone: string }> = [
  { icon: Bell, label: 'Уведомления', tone: 'text-[#8b9bff] bg-[#8b9bff]/12' },
  { icon: MessagesSquare, label: 'Сообщения', tone: 'text-[#45c4f5] bg-[#45c4f5]/12' },
  { icon: ShoppingBag, label: 'Заказы', tone: 'text-[#b48bff] bg-[#b48bff]/12' },
]

// Форма графика — только декоративная кривая, без чисел и подписей осей
const LINE = 'M0 78 C 28 74, 42 52, 70 56 S 118 76, 146 60 S 196 22, 226 30 S 272 18, 300 8'
const AREA = `${LINE} L300 100 L0 100 Z`
const BARS = [38, 62, 46, 80, 54, 92, 70]

/** Полоска-заглушка вместо текста: превью показывает устройство интерфейса, а не выдуманные данные */
function Bar({ className }: { className?: string }) {
  return <span className={cn('block h-2 rounded-full bg-white/10', className)} />
}

/**
 * Превью личного кабинета для первого экрана: разделы, плитки, график, лента.
 * Чисел и имён нет намеренно — только структура настоящего интерфейса.
 */
export function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]" aria-hidden>
      {/* Свечение за окном */}
      <div className="absolute -inset-8 animate-glow rounded-[40px] bg-[radial-gradient(closest-side,rgb(79_107_255/0.55),rgb(139_61_255/0.25)_55%,transparent)] blur-2xl" />

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101018]/90 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] backdrop-blur">
        {/* Верхняя панель окна */}
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
          <span className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
          </span>
          <span className="mx-auto flex h-6 w-1/2 items-center gap-1.5 rounded-md bg-white/[0.05] px-2.5 text-[10.5px] text-white/40">
            <Search className="size-3" /> linkora.kg/dashboard
          </span>
        </div>

        <div className="grid grid-cols-[44px_1fr]">
          {/* Панель разделов */}
          <div className="flex flex-col items-center gap-2 border-r border-white/[0.07] py-3">
            {RAIL.map((Icon, i) => (
              <span
                key={i}
                className={cn(
                  'grid size-7 place-items-center rounded-lg',
                  i === 0 ? 'bg-primary/20 text-primary' : 'text-white/35',
                )}
              >
                <Icon className="size-3.5" />
              </span>
            ))}
          </div>

          <div className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-white/90">Обзор</span>
              <Bar className="w-16" />
            </div>

            {/* Плитки */}
            <div className="grid grid-cols-3 gap-2">
              {TILES.map(({ icon: Icon, label, tone }) => (
                <div key={label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
                  <span className={cn('grid size-6 place-items-center rounded-md', tone)}>
                    <Icon className="size-3.5" />
                  </span>
                  <Bar className="mt-2.5 h-3 w-8 bg-white/20" />
                  <span className="mt-1.5 block truncate text-[9.5px] text-white/45">{label}</span>
                </div>
              ))}
            </div>

            {/* График и столбцы */}
            <div className="grid grid-cols-[1.6fr_1fr] gap-2">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
                <span className="text-[9.5px] text-white/45">Активность</span>
                <svg viewBox="0 0 300 100" className="mt-1 h-20 w-full" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="hp-area" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#6f81ff" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#6f81ff" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hp-line" x1="0" x2="1">
                      <stop offset="0%" stopColor="#7d8dff" />
                      <stop offset="60%" stopColor="#a77bff" />
                      <stop offset="100%" stopColor="#45c4f5" />
                    </linearGradient>
                  </defs>
                  <path d={AREA} fill="url(#hp-area)" className="animate-fade-in [animation-delay:1.2s]" />
                  <path
                    d={LINE}
                    fill="none"
                    stroke="url(#hp-line)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    className="animate-draw"
                  />
                </svg>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
                <span className="text-[9.5px] text-white/45">Обучение</span>
                <div className="mt-2 flex h-20 items-end gap-1">
                  {BARS.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}%`, animationDelay: `${300 + i * 90}ms` }}
                      className={cn(
                        'flex-1 origin-bottom animate-grow rounded-sm',
                        i === 5 ? 'bg-gradient-to-t from-[#6f81ff] to-[#a77bff]' : 'bg-white/12',
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Лента событий */}
            <div className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <span className="size-6 shrink-0 rounded-full bg-gradient-to-br from-white/20 to-white/5" />
                  <span className="flex-1 space-y-1.5">
                    <Bar className={cn('h-1.5', ['w-3/4', 'w-1/2', 'w-2/3'][i])} />
                    <Bar className="h-1.5 w-1/3 bg-white/[0.06]" />
                  </span>
                  {i === 0 && <span className="size-1.5 rounded-full bg-primary" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Парящие карточки — названия настоящих возможностей платформы */}
      <div className="absolute -left-3 top-[38%] hidden animate-float items-center gap-2 rounded-xl border border-white/10 bg-[#161622]/95 px-3 py-2 shadow-xl backdrop-blur sm:flex lg:-left-10">
        <span className="grid size-7 place-items-center rounded-lg bg-primary/20 text-primary">
          <Bell className="size-3.5" />
        </span>
        <span className="text-[11.5px] leading-tight">
          <span className="block font-semibold text-white/90">Уведомления</span>
          <span className="text-white/50">в реальном времени</span>
        </span>
      </div>
      <div className="absolute -bottom-4 -right-2 hidden animate-float items-center gap-2 rounded-xl border border-white/10 bg-[#161622]/95 px-3 py-2 shadow-xl backdrop-blur [animation-delay:-3s] sm:flex lg:-right-6">
        <span className="grid size-7 place-items-center rounded-lg bg-[#3ccf8e]/15 text-[#3ccf8e]">
          <Award className="size-3.5" />
        </span>
        <span className="text-[11.5px] leading-tight">
          <span className="block font-semibold text-white/90">Сертификаты</span>
          <span className="text-white/50">с проверкой по номеру</span>
        </span>
      </div>
    </div>
  )
}
