import { useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  Ban,
  Briefcase,
  Building2,
  Check,
  Code2,
  EyeOff,
  Flag,
  GraduationCap,
  Layers,
  LayoutGrid,
  Lock,
  MessagesSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UserRound,
  UsersRound,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { AnimatedWaves } from '@/components/ui/AnimatedWaves'
import { Button } from '@/components/ui/Button'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { SegmentTabs } from '@/features/community/SegmentTabs'
import { HeroPreview } from '@/features/home/HeroPreview'
import { Reveal } from '@/features/home/Reveal'
import { cn } from '@/lib/cn'
import { getHomePathFor } from '@/utils/navigation'

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Факты о продукте — без выдуманной статистики */
const FACTS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: LayoutGrid, title: '6 разделов', text: 'Работа, проекты, услуги, курсы, сообщество и чаты' },
  { icon: UserRound, title: 'Один профиль', text: 'Навыки, портфолио и отзывы — во всех разделах' },
  { icon: Zap, title: 'Реальное время', text: 'Сообщения и уведомления приходят сразу' },
  { icon: Lock, title: 'Приватность', text: 'Вы решаете, кто видит каждый раздел профиля' },
]

const DIRECTIONS: Array<{ to: string; icon: LucideIcon; title: string; text: string; tags: string[]; tone: string }> = [
  {
    to: ROUTES.jobs,
    icon: Briefcase,
    title: 'Работа',
    text: 'Вакансии, стажировки и удалённая работа. Отклики и их статусы — прямо в кабинете.',
    tags: ['Отклики', 'Кандидаты', 'Статусы'],
    tone: 'from-[#4f6bff] to-[#7d8dff]',
  },
  {
    to: ROUTES.projects,
    icon: Layers,
    title: 'Готовые проекты',
    text: 'Сайты, приложения и шаблоны от разработчиков — с демо, лицензией и условиями передачи.',
    tags: ['Демо', 'Лицензия', 'Переписка'],
    tone: 'from-[#8b3dff] to-[#b48bff]',
  },
  {
    to: ROUTES.services,
    icon: Store,
    title: 'Услуги и товары',
    text: 'Разработка, дизайн и цифровые товары. Корзина, заказы с этапами, доработки и отзывы.',
    tags: ['Корзина', 'Заказы', 'Отзывы'],
    tone: 'from-[#0ea5e9] to-[#45c4f5]',
  },
  {
    to: ROUTES.courses,
    icon: GraduationCap,
    title: 'Курсы',
    text: 'Уроки, тесты и задания с проверкой преподавателем. Сертификат, который можно проверить по номеру.',
    tags: ['Тесты', 'Задания', 'Сертификаты'],
    tone: 'from-[#10b981] to-[#3ccf8e]',
  },
  {
    to: ROUTES.community,
    icon: UsersRound,
    title: 'Сообщество',
    text: 'Лента, вопросы и ответы, опросы, IT-события и группы по интересам.',
    tags: ['Группы', 'Вопросы', 'События'],
    tone: 'from-[#f59e0b] to-[#fbbf24]',
  },
  {
    to: ROUTES.messages,
    icon: MessagesSquare,
    title: 'Мессенджер',
    text: 'Личные и групповые чаты: файлы, голосовые, реакции и статусы прочтения.',
    tags: ['Группы', 'Файлы', 'Голосовые'],
    tone: 'from-[#ec4899] to-[#f472b6]',
  },
]

const STEPS = [
  { title: 'Создайте аккаунт', text: 'По почте или через Google. Выберите тип: специалист или компания.' },
  { title: 'Заполните профиль', text: 'Навыки, опыт и портфолио — или описание компании. Видимость настраивается.' },
  { title: 'Действуйте', text: 'Откликайтесь, продавайте, нанимайте, учитесь и общайтесь — в одном месте.' },
]

type AudienceId = 'developers' | 'companies' | 'students'

const AUDIENCE: Record<AudienceId, { icon: LucideIcon; label: string; title: string; points: string[]; cta: { to: string; label: string } }> = {
  developers: {
    icon: Code2,
    label: 'Специалистам',
    title: 'Для разработчиков и дизайнеров',
    points: [
      'Профиль с навыками, опытом и портфолио',
      'Отклики на вакансии и отслеживание статусов',
      'Продажа готовых проектов, услуг и цифровых товаров',
      'Свои курсы: уроки, тесты и проверка заданий',
      'Подключение GitHub и других аккаунтов',
    ],
    cta: { to: ROUTES.jobs, label: 'Смотреть вакансии' },
  },
  companies: {
    icon: Building2,
    label: 'Компаниям',
    title: 'Для компаний и бизнеса',
    points: [
      'Профиль компании — от IT-стартапа до кафе и магазина',
      'Вакансии и работа с кандидатами по статусам',
      'Заказ услуг разработки и дизайна',
      'Покупка готовых сайтов и приложений',
      'Переписка с исполнителями в одном мессенджере',
    ],
    cta: { to: ROUTES.services, label: 'Найти исполнителя' },
  },
  students: {
    icon: GraduationCap,
    label: 'Студентам',
    title: 'Для студентов и начинающих',
    points: [
      'Курсы с нуля: уроки, тесты и задания',
      'Карьерные карты: что учить для выбранной профессии',
      'Сертификаты с публичной проверкой по номеру',
      'Вопросы и ответы в сообществе',
      'Первые заказы и стажировки',
    ],
    cta: { to: ROUTES.courses, label: 'Выбрать курс' },
  },
}

const SAFETY: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: EyeOff, title: 'Видимость по разделам', text: 'Контакты, опыт и портфолио — всем, зарегистрированным, проверенным компаниям или только вам.' },
  { icon: Ban, title: 'Чёрный список', text: 'Заблокированный пользователь не сможет писать вам и не увидит ваши публикации.' },
  { icon: Flag, title: 'Жалобы', text: 'Пожаловаться можно на публикацию, комментарий, группу, сообщение или профиль.' },
  { icon: ShieldCheck, title: 'Защита на сервере', text: 'Права доступа проверяются в базе данных, а не только в интерфейсе.' },
]

export default function HomePage() {
  const { session, profile } = useAuth()
  const [audience, setAudience] = useState<AudienceId>('developers')
  const ctaTo = session ? getHomePathFor(profile) : ROUTES.register
  const ctaLabel = session ? (profile?.onboarding_completed ? 'Личный кабинет' : 'Продолжить профиль') : 'Создать профиль'
  const a = AUDIENCE[audience]

  return (
    <div className="space-y-20 pb-6 sm:space-y-28">
      {/* ── Первый экран: всегда тёмный, как витрина продукта ── */}
      <section className="dark relative -mx-4 -mt-6 overflow-hidden bg-bg text-fg sm:mx-0 sm:mt-0 sm:rounded-[28px] sm:border sm:border-white/[0.08]">
        <AnimatedWaves variant="hero" className="absolute inset-0 opacity-70" />
        <div aria-hidden className="bg-grid absolute inset-0" />
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_20%_40%,rgb(12_12_15/0.85),transparent_70%)]"
        />

        <div className="relative grid items-center gap-14 px-5 pb-12 pt-12 sm:px-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:px-14 lg:pb-14 lg:pt-20">
          <div>
            <span className="inline-flex animate-slide-up items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[12px] font-medium text-primary">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              Новое: группы и уведомления
            </span>
            <h1 className="mt-5 animate-slide-up text-[38px] font-extrabold leading-[1.04] [animation-delay:60ms] sm:text-5xl lg:text-[56px]">
              Работа, проекты и обучение <span className="text-gradient">в одном аккаунте</span>
            </h1>
            <p className="mt-5 max-w-xl animate-slide-up text-[16.5px] leading-relaxed text-muted [animation-delay:120ms]">
              Linkora объединяет разработчиков, компании и студентов: от первого урока до первого заказа и собственного
              продукта.
            </p>
            <div className="mt-8 flex animate-slide-up flex-col gap-3 [animation-delay:180ms] sm:flex-row">
              <Link to={ctaTo}>
                <Button size="lg" className="w-full shadow-[0_8px_30px_-6px_rgb(111_129_255/0.6)] sm:w-auto">
                  {ctaLabel}
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link to={ROUTES.jobs}>
                <Button size="lg" variant="outline" className="w-full border-white/15 bg-white/[0.04] hover:bg-white/[0.08] sm:w-auto">
                  <Briefcase className="size-4" />
                  Смотреть вакансии
                </Button>
              </Link>
            </div>
            {/* Подсказка о горячей клавише — только там, где есть клавиатура и мышь */}
            <p className="mt-6 hidden items-center gap-1.5 text-[13px] text-subtle pointer-fine:inline-flex">
              <Search className="size-3.5" /> Нажмите {IS_MAC ? '⌘' : 'Ctrl'} + K, чтобы быстро найти раздел
            </p>
          </div>

          <div className="animate-scale-in [animation-delay:200ms]">
            <HeroPreview />
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-px border-t border-white/[0.07] bg-white/[0.07] lg:grid-cols-4">
          {FACTS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-bg/90 px-5 py-5 sm:px-8 sm:py-6">
              <Icon className="size-[18px] text-primary" />
              <p className="mt-3 font-display text-[17px] font-bold">{title}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Разделы платформы ── */}
      <section aria-labelledby="directions">
        <Reveal>
          <SectionHeading
            id="directions"
            eyebrow="Платформа"
            title="Шесть разделов — один профиль"
            text="Всё, что нужно специалисту и бизнесу, работает вместе: отзывы из заказов видны в профиле, а чаты — в каждом разделе."
          />
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DIRECTIONS.map((d, i) => (
            <Reveal key={d.to} delay={(i % 3) * 80}>
              <Link
                to={d.to}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-popover"
              >
                {/* Мягкая подсветка при наведении */}
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute -right-16 -top-16 size-44 rounded-full bg-gradient-to-br opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-25',
                    d.tone,
                  )}
                />
                <span className={cn('grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg', d.tone)}>
                  <d.icon className="size-[22px]" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{d.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{d.text}</p>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {d.tags.map((t) => (
                    <span key={t} className="rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] font-medium text-muted">
                      {t}
                    </span>
                  ))}
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-primary">
                  Открыть раздел
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>

        {/* Поиск людей — сквозной каталог поверх профилей */}
        <Reveal>
          <div className="mt-4 flex flex-col gap-5 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#4f6bff] to-[#8b3dff] text-white shadow-lg">
              <Search className="size-[22px]" />
            </span>
            <div className="flex-1">
              <h3 className="text-lg font-bold">Специалисты и компании</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Каталог профилей с фильтрами по навыкам, специализации, городу и сфере. Скрытые настройками приватности данные в поиск не попадают.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={ROUTES.people}>
                <Button size="sm">
                  <UserRound className="size-4" /> Специалисты
                </Button>
              </Link>
              <Link to={ROUTES.peopleCompanies}>
                <Button size="sm" variant="outline">
                  <Building2 className="size-4" /> Компании
                </Button>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Как это работает ── */}
      <section aria-labelledby="how">
        <Reveal>
          <SectionHeading id="how" eyebrow="Начало" title="Три шага до первого результата" />
        </Reveal>
        <ol className="relative mt-10 grid gap-4 md:grid-cols-3">
          {/* Соединительная линия между шагами */}
          <span
            aria-hidden
            className="absolute left-[16%] right-[16%] top-9 hidden h-px bg-gradient-to-r from-transparent via-border-strong to-transparent md:block"
          />
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Reveal delay={i * 120} className="h-full">
                <div className="relative h-full rounded-2xl border border-border bg-surface p-6 text-center">
                  <span className="relative mx-auto grid size-12 place-items-center rounded-full border border-primary/30 bg-primary-soft font-display text-lg font-extrabold text-primary">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Для кого ── */}
      <section aria-labelledby="audience">
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-border bg-surface">
            {/* minmax(0,…): колонка не растягивается под ширину вкладок ролей на телефоне */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div className="min-w-0 border-b border-border p-6 sm:p-10 lg:border-b-0 lg:border-r">
                <SectionHeading id="audience" eyebrow="Для кого" title="Linkora подстраивается под вашу роль" align="left" />
                <SegmentTabs
                  className="mt-6 w-fit flex-wrap"
                  label="Выберите роль"
                  value={audience}
                  onChange={setAudience}
                  tabs={(Object.keys(AUDIENCE) as AudienceId[]).map((id) => ({ id, label: AUDIENCE[id].label }))}
                />
                <div className="mt-8 hidden lg:block">
                  <Link to={a.cta.to}>
                    <Button variant="outline">
                      {a.cta.label} <ArrowRight className="size-4" />
                    </Button>
                  </Link>
                </div>
              </div>
              <div key={audience} className="animate-fade-in p-6 sm:p-10">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
                    <a.icon className="size-5" />
                  </span>
                  <h3 className="text-xl font-bold">{a.title}</h3>
                </div>
                <ul className="mt-6 space-y-3.5">
                  {a.points.map((p, i) => (
                    <li key={p} className="flex animate-slide-up items-start gap-3 text-[15px]" style={{ animationDelay: `${i * 50}ms` }}>
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                      {p}
                    </li>
                  ))}
                </ul>
                <Link to={a.cta.to} className="mt-8 inline-block lg:hidden">
                  <Button variant="outline">
                    {a.cta.label} <ArrowRight className="size-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Безопасность ── */}
      <section aria-labelledby="safety">
        <Reveal>
          <SectionHeading
            id="safety"
            eyebrow="Безопасность"
            title="Ваши данные — под вашим контролем"
            text="Приватность настраивается по разделам профиля, а права доступа проверяются на сервере."
          />
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SAFETY.map((s, i) => (
            <Reveal key={s.title} delay={i * 70} className="h-full">
              <div className="h-full rounded-2xl border border-border bg-surface p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-primary">
                  <s.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Финальный призыв ── */}
      <Reveal>
        <section className="dark relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-bg px-6 py-14 text-center text-fg sm:px-12 sm:py-20">
          <AnimatedWaves variant="cover" className="absolute inset-0 opacity-60" />
          <div aria-hidden className="bg-grid absolute inset-0" />
          <div className="relative mx-auto max-w-2xl">
            <Sparkles className="mx-auto size-7 text-primary" />
            <h2 className="mt-4 text-3xl font-extrabold sm:text-[40px] sm:leading-tight">
              Начните с профиля — <span className="text-gradient">остальное откроется</span>
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-muted">
              Один аккаунт для работы, заказов, обучения и общения. Регистрация занимает пару минут.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to={ctaTo}>
                <Button size="lg" className="w-full sm:w-auto">
                  {ctaLabel} <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link to={ROUTES.courses}>
                <Button size="lg" variant="outline" className="w-full border-white/15 bg-white/[0.04] hover:bg-white/[0.08] sm:w-auto">
                  Каталог курсов
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  )
}

function SectionHeading({
  id,
  eyebrow,
  title,
  text,
  align = 'center',
}: {
  id: string
  eyebrow: string
  title: string
  text?: string
  align?: 'center' | 'left'
}) {
  return (
    <div className={cn(align === 'center' && 'mx-auto max-w-2xl text-center')}>
      <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-[28px] font-extrabold leading-tight sm:text-4xl">
        {title}
      </h2>
      {text && <p className="mt-3 text-[15.5px] leading-relaxed text-muted">{text}</p>}
    </div>
  )
}
