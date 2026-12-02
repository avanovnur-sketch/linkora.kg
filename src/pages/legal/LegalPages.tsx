import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Alert } from '@/components/ui/display'
import { ROUTES } from '@/constants/routes'

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 sm:px-6">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        <Alert tone="warning" className="mt-5">
          Черновик документа. Перед запуском платформы текст необходимо согласовать с юристом.
        </Alert>
        <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-fg">
          {children}
        </div>
        <Link to={ROUTES.register} className="mt-10 inline-block text-sm font-medium text-primary hover:underline">
          ← Вернуться к регистрации
        </Link>
      </main>
    </div>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Условия использования">
      <section>
        <h2>1. Общие положения</h2>
        <p>
          Платформа Linkora (linkora.kg) позволяет IT-специалистам, компаниям и частным клиентам создавать профессиональные профили.
          Регистрируясь, вы подтверждаете, что указываете достоверные сведения и имеете право их публиковать.
        </p>
      </section>
      <section>
        <h2>2. Аккаунт</h2>
        <p>
          Вы отвечаете за сохранность доступа к аккаунту. Один человек или организация может использовать один аккаунт.
          Права администратора назначаются только администрацией платформы.
        </p>
      </section>
      <section>
        <h2>3. Контент пользователя</h2>
        <p>
          Вы сохраняете права на загруженные материалы (портфолио, изображения, тексты) и предоставляете платформе право
          отображать их согласно вашим настройкам приватности. Запрещено размещать чужие работы без разрешения, вредоносный и
          незаконный контент.
        </p>
      </section>
      <section>
        <h2>4. Удаление аккаунта</h2>
        <p>Вы можете удалить аккаунт в настройках. Профиль, анкета и загруженные файлы удаляются безвозвратно.</p>
      </section>
    </LegalLayout>
  )
}

export function PrivacyPolicyPage() {
  return (
    <LegalLayout title="Политика конфиденциальности">
      <section>
        <h2>1. Какие данные мы собираем</h2>
        <p>
          Email и имя при регистрации; сведения, которые вы добавляете в профиль; при входе через Google или GitHub — имя,
          email, аватар и публичный идентификатор аккаунта. Для GitHub, если вы подключите его к профилю, — список публичных
          репозиториев.
        </p>
      </section>
      <section>
        <h2>2. Как данные используются</h2>
        <p>
          Для работы аккаунта, отображения профиля в соответствии с вашими настройками видимости и обеспечения безопасности.
          Мы не продаём персональные данные.
        </p>
      </section>
      <section>
        <h2>3. Управление видимостью</h2>
        <p>
          Вы выбираете, кому виден профиль (всем, зарегистрированным пользователям, подтверждённым компаниям или только вам) и
          отдельные разделы. Ограничения применяются на уровне базы данных.
        </p>
      </section>
      <section>
        <h2>4. Хранение и удаление</h2>
        <p>
          Данные хранятся в Supabase (PostgreSQL и Storage). Удаление аккаунта удаляет профиль и связанные данные.
        </p>
      </section>
    </LegalLayout>
  )
}
