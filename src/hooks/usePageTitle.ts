import { useEffect } from 'react'
import { useLocation } from 'react-router'

export const SITE_NAME = 'Linkora'
/** Заголовок главной и страниц без своего названия (совпадает с <title> в index.html) */
const DEFAULT_TITLE = `${SITE_NAME} — работа, проекты и обучение в IT`

export function setDocumentTitle(title?: string | null) {
  document.title = title ? `${title} — ${SITE_NAME}` : DEFAULT_TITLE
}

/**
 * Заголовок вкладки по данным страницы (название вакансии, курса, имя профиля).
 * Пока данных нет (undefined) — остаётся общий заголовок маршрута из router.tsx.
 * Срабатывает после заголовка маршрута, поэтому всегда его уточняет.
 */
export function usePageTitle(title: string | null | undefined) {
  // key меняется при каждом переходе — заголовок ставится заново поверх заголовка маршрута
  const { key } = useLocation()
  useEffect(() => {
    if (title) setDocumentTitle(title)
  }, [title, key])
}
