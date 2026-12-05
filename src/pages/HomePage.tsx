import { Link } from 'react-router'
import {
  ArrowRight,
  Briefcase,
  Building2,
  Code2,
  GraduationCap,
  Layers,
  MessagesSquare,
  Search,
  Store,
  UsersRound,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { getHomePathFor } from '@/utils/navigation'

const DIRECTIONS = [
  { to: ROUTES.jobs, Icon: Briefcase, title: 'Работа', text: 'Вакансии, стажировки и удалённая работа. Отклики и управление кандидатами.', stage: 'Работает' },
  { to: ROUTES.projects, Icon: Layers, title: 'Проекты', text: 'Готовые сайты, приложения и шаблоны от разработчиков — с демо и условиями передачи.', stage: 'Работает' },
  { to: ROUTES.services, Icon: Store, title: 'Услуги', text: 'Маркетплейс цифровых товаров и услуг разработки и дизайна.', stage: 'Работает' },
  { to: ROUTES.courses, Icon: GraduationCap, title: 'Курсы', text: 'Обучение с нуля: уроки, тесты, задания с проверкой, сертификаты и карьерные карты.', stage: 'Работает' },
  { to: ROUTES.community, Icon: UsersRound, title: 'Сообщество', text: 'Лента публикаций, вопросы и ответы, опросы, IT-события, хакатоны и подписки.', stage: 'Работает' },
  { to: ROUTES.messages, Icon: MessagesSquare, title: 'Мессенджер', text: 'Личные и групповые чаты: файлы, голосовые, реакции и статусы прочтения.', stage: 'Работает' },
] as const

const AUDIENCE = [
  { Icon: Code2, title: 'Разработчикам и дизайнерам', text: 'Профиль с навыками, опытом и портфолио, подключение GitHub, настройка приватности.' },
  { Icon: Building2, title: 'Компаниям и бизнесу', text: 'Профиль компании для поиска специалистов: от IT-стартапа до кафе и магазина.' },
  { Icon: GraduationCap, title: 'Студентам', text: 'Путь от первых уроков до первой работы и собственных проектов.' },
] as const

export default function HomePage() {
  const { session, profile } = useAuth()
  const ctaTo = session ? getHomePathFor(profile) : ROUTES.register

  return (
    <div className="space-y-16 pb-6">
      <section className="relative -mx-4 -mt-6 overflow-hidden px-4 pb-4 pt-10 sm:-mx-6 sm:-mt-8 sm:px-6 sm:pt-16 lg:-mx-10 lg:px-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
        />
        <div className="relative mx-auto max-w-3xl text-center">
          <h1 className="animate-slide-up text-[34px] font-extrabold leading-[1.08] sm:text-5xl lg:text-[52px]">
            Работа, проекты и обучение — <span className="text-primary">на одной платформе</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl animate-slide-up text-[17px] text-muted [animation-delay:80ms]">
            Linkora объединяет разработчиков, компании, предпринимателей и студентов: от первого урока до первого заказа
            и собственного продукта.
          </p>
          <div className="mt-8 flex animate-slide-up flex-col justify-center gap-3 [animation-delay:140ms] sm:flex-row">
            <Link to={ctaTo}>
              <Button size="lg" className="w-full sm:w-auto">
                {session ? (profile?.onboarding_completed ? 'Личный кабинет' : 'Продолжить профиль') : 'Создать профиль'}
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            {!session && (
              <Link to={ROUTES.login}>
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Войти
                </Button>
              </Link>
            )}
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 text-[13px] text-subtle">
            <Search className="size-3.5" /> Нажмите Ctrl + K, чтобы быстро найти раздел
          </p>
        </div>
      </section>

      <section aria-labelledby="directions">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="directions" className="text-2xl font-bold">Направления платформы</h2>
            <p className="mt-1 text-sm text-muted">Разделы запускаются по плану. Профили и авторизация работают уже сейчас.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DIRECTIONS.map(({ to, Icon, title, text, stage }, i) => (
            <Link
              key={to}
              to={to}
              className="group animate-slide-up rounded-2xl border border-border bg-surface p-6 transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-popover"
              style={{ animationDelay: `${120 + i * 50}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                <Badge tone={stage === 'Работает' ? 'success' : 'neutral'}>{stage}</Badge>
              </div>
              <h3 className="mt-4 flex items-center gap-1.5 text-lg font-bold">
                {title}
                <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="audience" className="rounded-3xl border border-border bg-surface p-6 sm:p-10">
        <h2 id="audience" className="text-2xl font-bold">Для кого Linkora</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {AUDIENCE.map(({ Icon, title, text }) => (
            <div key={title}>
              <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-primary">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
