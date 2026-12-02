import { Link } from 'react-router'
import { Home, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div className="max-w-md">
        <p className="font-display text-6xl font-extrabold text-primary">404</p>
        <h1 className="mt-4 text-2xl font-bold">Страница не найдена</h1>
        <p className="mt-2 text-muted">Возможно, ссылка устарела или была введена с ошибкой.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/">
            <Button>
              <Home className="size-4" /> На главную
            </Button>
          </Link>
        </div>
        <p className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-subtle">
          <Search className="size-3.5" /> Ctrl + K — поиск по разделам
        </p>
      </div>
    </div>
  )
}
