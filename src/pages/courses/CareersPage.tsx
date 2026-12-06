import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, Briefcase, CircleCheck, GraduationCap, Route, Target } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, PageHeader } from '@/components/ui/display'
import { CAREER_PATHS, careerPath } from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Карьерные карты: выбор профессии */
export default function CareersPage() {
  return (
    <>
      <Link to={ROUTES.courses} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Курсы
      </Link>
      <PageHeader
        title="Карьерные карты"
        description="Выберите профессию — и увидите путь от первых шагов до первой работы: что изучать, в каком порядке и какие курсы помогут."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {CAREER_PATHS.map((p) => (
          <Card key={p.id} className="group relative flex flex-col p-5 transition-colors hover:border-primary/40">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
              <Route className="size-5" />
            </span>
            <h2 className="mt-3 text-[16px] font-semibold">
              <Link to={ROUTES.career(p.id)} className="after:absolute after:inset-0 group-hover:text-primary">
                {p.title}
              </Link>
            </h2>
            <p className="mt-1 flex-1 text-[13.5px] text-muted">{p.summary}</p>
            <p className="mt-4 flex items-center gap-1 text-[13px] font-medium text-primary">
              {p.steps.length} шагов <ArrowRight className="size-3.5" />
            </p>
          </Card>
        ))}
      </div>
    </>
  )
}

/** Карьерная карта одной профессии */
export function CareerPathPage() {
  const { id = '' } = useParams()
  const p = careerPath(id)
  usePageTitle(p?.title)

  if (!p) {
    return (
      <EmptyState
        icon={<Route className="size-5" />}
        title="Карта не найдена"
        action={
          <Link to={ROUTES.careers}>
            <Button variant="outline" size="sm">
              Все профессии
            </Button>
          </Link>
        }
      />
    )
  }

  const coursesLink = `${ROUTES.courses}?direction=${p.direction}`

  return (
    <div className="space-y-6">
      <Link to={ROUTES.careers} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Все профессии
      </Link>

      <Card className="p-5 sm:p-7">
        <p className="text-[13px] font-medium uppercase tracking-wide text-subtle">Карьерная карта</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-[28px]">{p.title}</h1>
        <p className="mt-2 max-w-3xl text-[15px] text-muted">{p.summary}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-2 px-4 py-3">
            <p className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wide text-subtle">
              <Target className="size-3.5" /> Кому подойдёт
            </p>
            <p className="mt-1 text-sm">{p.forWhom}</p>
          </div>
          <div className="rounded-xl bg-surface-2 px-4 py-3">
            <p className="text-[12px] font-medium uppercase tracking-wide text-subtle">Чем занимается</p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {p.tasks.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <section>
        <h2 className="mb-3 text-[15px] font-semibold">Путь шаг за шагом</h2>
        <ol className="relative space-y-4 border-l-2 border-primary/20 pl-6 sm:pl-8">
          {p.steps.map((s, i) => (
            <li key={s.title} className="relative">
              <span className="absolute -left-[37px] top-4 grid size-7 place-items-center rounded-full bg-primary text-[13px] font-semibold text-primary-fg sm:-left-[45px]">
                {i + 1}
              </span>
              <Card className="p-4 sm:p-5">
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.description}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {s.skills.map((k) => (
                    <li key={k} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px]">
                      {k}
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          ))}
          <li className="relative">
            <span className="absolute -left-[37px] top-4 grid size-7 place-items-center rounded-full bg-success text-white sm:-left-[45px]">
              <CircleCheck className="size-4" />
            </span>
            <Card className="p-4 sm:p-5">
              <h3 className="font-semibold">Первая работа</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {p.firstJob.map((j) => (
                  <li key={j}>• {j}</li>
                ))}
              </ul>
            </Card>
          </li>
        </ol>
      </section>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="font-semibold">Готовы начать?</p>
          <p className="text-sm text-muted">Курсы по направлению, вакансии и стажировки — на Linkora.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={coursesLink}>
            <Button>
              <GraduationCap className="size-4" /> Курсы по направлению
            </Button>
          </Link>
          <Link to={ROUTES.jobs}>
            <Button variant="outline">
              <Briefcase className="size-4" /> Вакансии
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}
