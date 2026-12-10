import { Link } from 'react-router'
import { BRAND } from '@/constants/brand'
import { ROUTES } from '@/constants/routes'

const YEAR = new Date().getFullYear()

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="flex flex-col gap-3 px-4 py-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <p>
          © {YEAR} {BRAND.name} · {BRAND.domain}
        </p>
        <nav aria-label="Документы" className="flex flex-wrap gap-x-5 gap-y-1">
          <Link to={ROUTES.business} className="hover:text-fg">
            Для бизнеса
          </Link>
          <Link to={ROUTES.help} className="hover:text-fg">
            Справка
          </Link>
          <Link to={ROUTES.terms} className="hover:text-fg">
            Условия использования
          </Link>
          <Link to={ROUTES.privacyPolicy} className="hover:text-fg">
            Политика конфиденциальности
          </Link>
        </nav>
      </div>
    </footer>
  )
}
