import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Home, RefreshCw } from 'lucide-react'
import { Logo } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { logger } from '@/lib/logger'

/** Страница ошибки маршрута: 404, сбой загрузки чанка, непредвиденное исключение */
export function RouteErrorPage() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  // Сбой загрузки lazy-чанка после нового деплоя — лечится перезагрузкой
  const chunkError = error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(error.message)

  if (!notFound) logger.error('Ошибка маршрута', { error })
  usePageTitle(notFound ? 'Страница не найдена' : 'Ошибка')

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-5 py-4 sm:px-8">
        <Logo />
      </header>
      <main className="grid flex-1 place-items-center px-5 pb-20">
        <div className="max-w-md text-center">
          <p className="font-display text-6xl font-extrabold text-primary">{notFound ? '404' : 'Упс'}</p>
          <h1 className="mt-4 text-2xl font-bold">
            {notFound ? 'Страница не найдена' : chunkError ? 'Вышла новая версия Linkora' : 'Что-то пошло не так'}
          </h1>
          <p className="mt-2 text-muted">
            {notFound
              ? 'Возможно, ссылка устарела или была введена с ошибкой.'
              : chunkError
                ? 'Перезагрузите страницу, чтобы получить обновление.'
                : 'Мы уже записали ошибку. Попробуйте перезагрузить страницу или вернуться на главную.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {!notFound && (
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="size-4" /> Перезагрузить
              </Button>
            )}
            <Link to={ROUTES.home}>
              <Button variant={notFound ? 'primary' : 'outline'}>
                <Home className="size-4" /> На главную
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
