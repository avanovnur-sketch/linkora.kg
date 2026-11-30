import { Link } from 'react-router'
import { ArrowRight, BadgeCheck, Building2, Code2, FolderKanban, Lock } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'

const FEATURES = [
  { Icon: Code2, title: 'Профиль разработчика', text: 'Специализация, навыки с уровнем владения, образование, опыт и рабочие предпочтения.' },
  { Icon: FolderKanban, title: 'Портфолио', text: 'Проекты со скриншотами, ссылками на демо, GitHub и Figma, вашей ролью и вкладом.' },
  { Icon: Building2, title: 'Профиль компании', text: 'Для бизнеса, стартапов, магазинов, кафе и частных клиентов, которым нужны специалисты.' },
  { Icon: Lock, title: 'Тонкая приватность', text: 'Видимость профиля и каждого раздела. Ограничения работают на уровне базы данных.' },
  { Icon: BadgeCheck, title: 'Подтверждённые аккаунты', text: 'Подключение GitHub через OAuth с публичными репозиториями в профиле.' },
]

export default function HomePage() {
  const { session } = useAuth()
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session ? (
            <Link to={ROUTES.dashboard}>
              <Button size="sm">Личный кабинет</Button>
            </Link>
          ) : (
            <>
              <Link to={ROUTES.login} className="hidden sm:block">
                <Button size="sm" variant="ghost">
                  Войти
                </Button>
              </Link>
              <Link to={ROUTES.register}>
                <Button size="sm">Регистрация</Button>
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
          />
          <div className="relative mx-auto max-w-4xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
            <span className="inline-flex animate-fade-in items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[12.5px] text-muted">
              <span className="size-1.5 rounded-full bg-success" /> Этап 1 · профили и авторизация
            </span>
            <h1 className="mt-6 animate-slide-up text-[38px] font-extrabold leading-[1.05] sm:text-[60px]">
              Где IT-специалисты <br className="hidden sm:block" />
              <span className="text-primary">встречают бизнес</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl animate-slide-up text-[17px] text-muted [animation-delay:80ms]">
              Создайте профессиональный профиль разработчика или компании. Покажите навыки, опыт и проекты — тем, кому вы
              сами разрешите.
            </p>
            <div className="mt-8 flex animate-slide-up flex-col justify-center gap-3 [animation-delay:140ms] sm:flex-row">
              <Link to={session ? ROUTES.dashboard : ROUTES.register}>
                <Button size="lg" className="w-full sm:w-auto">
                  {session ? 'Перейти в кабинет' : 'Создать профиль'} <ArrowRight className="size-4" />
                </Button>
              </Link>
              {!session && (
                <Link to={ROUTES.login}>
                  <Button size="lg" variant="outline" className="w-full sm:w-auto">
                    У меня есть аккаунт
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, title, text }, i) => (
              <div
                key={title}
                className="animate-slide-up rounded-2xl border border-border bg-surface p-6 transition-shadow hover:shadow-lg"
                style={{ animationDelay: `${200 + i * 60}ms` }}
              >
                <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[13px] text-muted sm:px-6">
          <span>© {new Date().getFullYear()} DevPlatform</span>
          <div className="flex gap-4">
            <Link to={ROUTES.terms} className="hover:text-fg">
              Условия использования
            </Link>
            <Link to={ROUTES.privacyPolicy} className="hover:text-fg">
              Политика конфиденциальности
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
