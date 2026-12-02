import type { ComponentType, ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Check, Hammer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge, Card } from '@/components/ui/display'

export type SectionAction = { label: string; to: string; variant?: 'primary' | 'outline' }

/**
 * Стартовая страница раздела, который строится на следующих этапах.
 * Честно показывает: что здесь будет и когда, — и даёт реальные действия, доступные уже сейчас.
 * Никаких демонстрационных данных.
 */
export function SectionLanding({
  icon: Icon,
  title,
  description,
  stage,
  planned,
  actions = [],
  children,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  description: string
  stage: string
  planned: string[]
  actions?: SectionAction[]
  children?: ReactNode
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Icon className="size-6" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>
            <Badge tone="warning">
              <Hammer className="size-3" /> В разработке · {stage}
            </Badge>
          </div>
          <p className="mt-1.5 max-w-2xl text-muted">{description}</p>
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold">Что появится в разделе</h2>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {planned.map((p) => (
            <li key={p} className="flex gap-2.5 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-success" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 border-t border-border pt-4 text-[13px] text-muted">
          Раздел пока не содержит данных: каталоги и сервисы запускаются по плану разработки платформы. Мы не показываем
          выдуманные примеры.
        </p>
      </Card>

      {children}

      {actions.length > 0 && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="text-sm">
            <span className="font-medium">Подготовьтесь заранее.</span>{' '}
            <span className="text-muted">Заполненный профиль сразу заработает, когда раздел откроется.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <Link key={a.to} to={a.to}>
                <Button variant={a.variant ?? 'primary'} size="sm">
                  {a.label} <ArrowRight className="size-4" />
                </Button>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
