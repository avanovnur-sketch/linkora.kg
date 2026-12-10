import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpToLine, BadgeCheck, Briefcase, Check, MessageCircle, Pin, Search, Star, UsersRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Card, PageHeader, Spinner } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/AuthProvider'
import { formatKgs } from '@/features/billing/format'
import { getErrorMessage } from '@/lib/errors'
import { queryKeys } from '@/lib/queryKeys'
import { billingService } from '@/services/billing.service'

/** Только то, что уже работает на платформе */
const FREE = [
  { icon: Briefcase, title: 'Публикация вакансий', text: 'Вакансия висит 30 дней, продление — в один клик.' },
  { icon: ArrowUpToLine, title: 'Поднятие вакансии', text: 'Раз в сутки вакансию можно поднять наверх каталога.' },
  { icon: UsersRound, title: 'Отклики и кандидаты', text: 'Статусы откликов, приглашение на собеседование, ответ кандидату.' },
  { icon: Search, title: 'Поиск специалистов', text: 'Каталог специалистов с поиском и профилями.' },
  { icon: MessageCircle, title: 'Сообщения', text: 'Личная переписка с кандидатами и специалистами.' },
  { icon: BadgeCheck, title: 'Отметка «Подтверждённая компания»', text: 'Заявка из профиля компании, проверку делает администратор.' },
  { icon: Star, title: 'Отзывы о работодателе', text: 'Можно отвечать на отзывы публично.' },
]

export default function BusinessPage() {
  const { user, profile } = useAuth()
  const catalog = useQuery({ queryKey: queryKeys.billingCatalog(), queryFn: billingService.catalog })
  const isCompany = profile?.account_type === 'company'
  const products = catalog.data?.products ?? []
  const paidOn = !!catalog.data?.payments_enabled && products.length > 0

  const cta = isCompany ? (
    <Link to={ROUTES.jobsMy}>
      <Button>Мои вакансии</Button>
    </Link>
  ) : !user ? (
    <Link to={ROUTES.register}>
      <Button>Зарегистрировать компанию</Button>
    </Link>
  ) : null

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Для бизнеса"
        description="Всё основное для найма — бесплатно. Платно только дополнительное продвижение вакансий."
        action={cta}
      />

      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Бесплатно</h2>
        <Card className="p-5 sm:p-6">
          <ul className="grid gap-4 sm:grid-cols-2">
            {FREE.map((f) => (
              <li key={f.title} className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
                  <f.icon className="size-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{f.title}</span>
                  <span className="block text-[13px] text-muted">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-[17px] font-semibold">Платно</h2>
        {catalog.isPending ? (
          <div className="grid place-items-center py-10">
            <Spinner />
          </div>
        ) : catalog.isError ? (
          <Alert tone="danger">{getErrorMessage(catalog.error)}</Alert>
        ) : !paidOn ? (
          <Alert tone="info" title="Платные услуги пока не включены">
            Сейчас всё работает бесплатно. Когда появится закрепление вакансий, цены будут здесь.
          </Alert>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {products.map((p) => (
                <Card key={p.code} className="flex flex-col p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-primary">
                    <Pin className="size-4" />
                    <span className="text-[13px] font-medium">Закрепление</span>
                  </div>
                  <p className="mt-2 text-[16px] font-semibold">{p.title}</p>
                  <p className="mt-1 text-2xl font-bold">{formatKgs(p.price_kgs)}</p>
                  {p.description && <p className="mt-2 text-[13px] text-muted">{p.description}</p>}
                  <ul className="mt-3 space-y-1.5 text-[13px]">
                    <li className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> Первая в каталоге {p.duration_days} дней
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> Метка «Закреплено» в списке вакансий
                    </li>
                    <li className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> Повторная покупка продлевает срок
                    </li>
                  </ul>
                </Card>
              ))}
            </div>
            <p className="mt-4 text-[13px] text-muted">
              Как купить: в «Моих вакансиях» нажмите «Закрепить» у опубликованной вакансии, оплатите по реквизитам и сообщите об оплате.
              Закрепление включится после проверки платежа администратором. При сортировке по зарплате закреплённые вакансии не поднимаются.{' '}
              <Link to={`${ROUTES.terms}#paid`} className="text-primary hover:underline">
                Условия оплаты и возврата
              </Link>
            </p>
          </>
        )}
      </section>
    </div>
  )
}
