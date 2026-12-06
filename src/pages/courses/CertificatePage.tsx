import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Award, BadgeCheck, Check, Copy, Printer, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState } from '@/components/ui/display'
import { ErrorState } from '@/components/ui/ErrorState'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { COURSE_LEVEL_LABELS, courseDirectionLabel } from '@/constants/courses'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { formatHours, formatLessons } from '@/features/courses/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { coursesService } from '@/services/courses.service'
import { formatDate } from '@/utils/format'

const NUMBER = /^LK-[0-9A-F]{12}$/i

/** Публичная страница сертификата: её можно отправить работодателю для проверки */
export default function CertificatePage() {
  const { number = '' } = useParams()
  const valid = NUMBER.test(number)
  const query = useQuery({
    queryKey: queryKeys.certificate(number.toUpperCase()),
    queryFn: () => coursesService.certificate(number),
    enabled: valid,
  })
  usePageTitle(query.data && `Сертификат · ${query.data.course.title}`)
  const [copied, setCopied] = useState(false)

  if (!valid || query.data === null) {
    return (
      <EmptyState
        icon={<Award className="size-5" />}
        title="Сертификат не найден"
        description="Проверьте номер: он выглядит как LK-XXXXXXXXXXXX."
        action={
          <Link to={ROUTES.courses}>
            <Button variant="outline" size="sm">
              Каталог курсов
            </Button>
          </Link>
        }
      />
    )
  }
  if (query.isPending) return <SkeletonCard />
  if (query.isError) return <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />

  const c = query.data
  const hours = formatHours(c.course.duration_hours)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* буфер обмена недоступен — пользователь скопирует ссылку из адресной строки */
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <p className="flex items-center gap-1.5 text-sm text-success">
          <ShieldCheck className="size-4" /> Подлинный сертификат Linkora
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? 'Скопировано' : 'Скопировать ссылку'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" /> Печать
          </Button>
        </div>
      </div>

      <Card className="relative overflow-hidden p-8 text-center sm:p-12">
        <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-primary/20" aria-hidden />
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Award className="size-7" />
        </span>
        <p className="mt-5 text-[13px] font-semibold uppercase tracking-[0.18em] text-subtle">Сертификат о прохождении курса</p>
        <p className="mt-6 text-sm text-muted">Настоящим подтверждается, что</p>
        <p className="mt-1 text-2xl font-bold sm:text-3xl">{c.student.name}</p>
        <p className="mt-4 text-sm text-muted">успешно прошёл(а) курс</p>
        <p className="mt-1 text-xl font-semibold sm:text-2xl">
          <Link to={ROUTES.courseDetail(c.course.id)} className="hover:text-primary">
            «{c.course.title}»
          </Link>
        </p>
        <p className="mt-3 text-sm text-muted">
          {courseDirectionLabel(c.course.direction)} · {COURSE_LEVEL_LABELS[c.course.level]} · {formatLessons(c.course.lessons_count)}
          {hours && ` · ${hours}`}
        </p>

        <div className="mx-auto mt-8 grid max-w-xl gap-6 border-t border-border pt-6 text-left sm:grid-cols-3">
          <div>
            <p className="text-[12px] uppercase tracking-wide text-subtle">Преподаватель</p>
            <p className="mt-1 flex items-center gap-1 font-medium">
              {c.author.name}
              {c.author.is_verified && <BadgeCheck className="size-4 text-primary" aria-label="Подтверждён" />}
            </p>
          </div>
          <div>
            <p className="text-[12px] uppercase tracking-wide text-subtle">Дата выдачи</p>
            <p className="mt-1 font-medium">{formatDate(c.issued_at)}</p>
          </div>
          <div>
            <p className="text-[12px] uppercase tracking-wide text-subtle">Номер</p>
            <p className="mt-1 font-mono font-medium">{c.number}</p>
          </div>
        </div>
      </Card>

      {c.student.username && (
        <p className="text-center text-sm text-muted print:hidden">
          <Link to={ROUTES.publicProfile(c.student.username)} className="text-primary hover:underline">
            Профиль выпускника
          </Link>
        </p>
      )}
    </div>
  )
}
