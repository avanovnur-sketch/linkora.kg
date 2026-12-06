import { useLayoutEffect } from 'react'
import { Outlet, useLocation, useMatches } from 'react-router'
import { setDocumentTitle } from '@/hooks/usePageTitle'

export type RouteHandle = { title?: string }

/**
 * Ставит заголовок вкладки из `handle.title` самого глубокого маршрута.
 * useLayoutEffect выполняется раньше обычных эффектов страниц,
 * поэтому usePageTitle на странице может его уточнить.
 */
export function RouteTitle() {
  const { key } = useLocation()
  const title = useMatches()
    .map((m) => (m.handle as RouteHandle | undefined)?.title)
    .filter(Boolean)
    .at(-1)
  useLayoutEffect(() => {
    setDocumentTitle(title)
  }, [title, key])
  return <Outlet />
}
