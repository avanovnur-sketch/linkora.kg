# Linkora

Linkora (linkora.kg) — платформа для работы, проектов, обучения и общения.

Регистрация, авторизация (email, Google, GitHub), подтверждение email, восстановление пароля, выбор типа аккаунта,
анкета разработчика (10 шагов), профиль компании / клиента, личные кабинеты, подключённые аккаунты, настройки
приватности и публичные профили.

**Стек:** React 19 + Vite + TypeScript, Tailwind CSS 4, React Router, React Hook Form + Zod, Lucide, Supabase
(Auth, PostgreSQL, Storage).

## Запуск

```bash
npm install
cp .env.example .env.local   # заполните VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:5173
npm run build                # проверка типов + production-сборка
```

В `.env.local` — только публичный (publishable / anon) ключ. Секретный `service_role` ключ во фронтенде запрещён —
`src/lib/env.ts` не даст приложению запуститься с ним.

## Структура

```
src/
  components/
    layout/        GlobalLayout, Footer, Logo, AuthLayout, OnboardingLayout
      header/      GlobalHeader, AccountMenu, NotificationsButton, CommandPalette (Ctrl+K)
      navigation/  MainSidebar, SectionSidebar, NavItemLink, MobileNavigation
    feedback/      ErrorBoundary, RouteErrorPage, ConfirmDialog
    routing/       guards: RequireAuth, GuestOnly, RequireOnboarded, OnboardingOnly, RequireRole
    ui/            кнопки, поля, карточки, Skeleton, ErrorState, Popover/DropdownMenu, Tooltip, Modal, Toast
  config/navigation/   по файлу на раздел (*.navigation.ts) + index.ts (фильтр по ролям, поиск раздела по пути)
  features/       auth, theme, developer-profile, company-profile, connected-accounts, privacy
  pages/          главная, auth, onboarding, dashboard, sections (разделы будущих этапов), public, legal
  routes/         lazyPages — страницы, загружаемые по требованию
  services/       вся работа с Supabase
  lib/            supabase, queryClient, queryKeys, logger, errors
  hooks/ schemas/ constants/ types/ utils/ i18n/
supabase/migrations/   SQL-миграции
```

### Навигация

* Разделы описываются конфигами в `src/config/navigation/*.navigation.ts`: пункты, группы, вложенность, роли,
  счётчики и функции будущих этапов (`soon` — показываются с меткой «Скоро», без ссылки).
* `MainSidebar` — переключение разделов (сворачивается, состояние сохраняется), `SectionSidebar` — меню текущего
  раздела (скрывается), на телефоне — нижняя панель, выдвижное меню и вкладки раздела.
* Скрытие пунктов по ролям — только удобство интерфейса. Доступ к данным проверяет сервер (RLS и RPC).
* Новый раздел: создать `xxx.navigation.ts`, добавить его в `PLATFORM_SECTIONS` или `PERSONAL_SECTIONS` и
  зарегистрировать маршрут в `src/router.tsx`.

### Проверки

```bash
npm run check   # типы + линтер + сборка
```

## База данных (supabase/migrations)

| Файл | Что делает |
|---|---|
| `…01_types_and_tables.sql` | enum-типы и 14 таблиц с CHECK-ограничениями, индексами, FK на `auth.users` |
| `…02_functions_and_triggers.sql` | `updated_at`, автосоздание профиля при регистрации, защита служебных полей, серверная валидация |
| `…03_rls_policies.sql` | RLS на всех таблицах: доступ к строкам — только владельцу |
| `…04_rpc.sql` | `choose_account_type`, `complete_onboarding`, `get_public_profile`, `get_or_create_skill`, `is_username_available`, `delete_my_account` |
| `…05_storage.sql` | бакеты `avatars`, `portfolio`, `certificates` с лимитами размера/типа и политиками по папке пользователя |
| `…06_seed_skills.sql` | справочник популярных навыков |

### Безопасность и приватность

* Прямой доступ к таблицам профиля есть **только у владельца** (RLS). Чужие профили читаются исключительно через
  `get_public_profile(username)` — функция сама проверяет уровень видимости профиля и **каждого раздела** и не
  включает скрытые данные в ответ. Скрытое физически не уходит в браузер.
* Роль `admin` нельзя назначить себе: в `user_roles` нет политик записи для пользователей, а `choose_account_type`
  принимает только `developer | company`. Флаг `is_verified` компании меняет только администратор (триггер).
* `account_type` и `onboarding_completed` защищены триггером — меняются только через RPC, которые проверяют
  обязательные поля на сервере.
* Статус «подтверждено» у подключённого аккаунта ставит сервер — по наличию реальной OAuth-идентичности в
  `auth.identities`.
* Файлы: тип и размер проверяются бакетом Storage, на клиенте дополнительно сверяется сигнатура файла.

### Назначить администратора (вручную, в SQL Editor)

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'admin@example.com';
```

## Настройка Supabase Auth (Dashboard → Authentication)

Проект: `https://supabase.com/dashboard/project/ydowndndoanbgtadkvrv`

1. **URL Configuration**
   * *Site URL*: адрес продакшена, например `https://linkora.kg` (для разработки — `http://localhost:5173`).
   * *Redirect URLs* — добавьте:
     * `http://localhost:5173/auth/callback`
     * `http://localhost:5173/**`
     * `https://<ваш-домен>/auth/callback`
     * `https://<ваш-домен>/**`
2. **Sign In / Providers → Email**: включены *Enable Email provider* и *Confirm email*.
   В *Password requirements* выберите «lowercase, uppercase and digits», минимум 8 символов.
   В *Attack Protection* включите *Leaked password protection* (доступно на платных тарифах).
3. **Sign In / Providers → Allow manual linking** — включите. Без этого не работает «Подключить» в разделе
   «Подключённые аккаунты» (привязка GitHub/Google/GitLab/Figma/LinkedIn к существующему аккаунту).
4. **Emails → SMTP**: встроенный почтовый сервис Supabase ограничен несколькими письмами в час — для реальных
   пользователей подключите свой SMTP (Resend, Postmark, Mailgun и т.п.).

### Google OAuth

1. [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → OAuth consent screen — заполните
   (тип External, scopes `email`, `profile`, `openid`).
2. Credentials → Create credentials → OAuth client ID → *Web application*.
   * Authorized JavaScript origins: `http://localhost:5173`, `https://<ваш-домен>`
   * Authorized redirect URIs: `https://ydowndndoanbgtadkvrv.supabase.co/auth/v1/callback`
3. Скопируйте Client ID и Client Secret в Supabase → Authentication → Sign In / Providers → **Google** → Enable.

### GitHub OAuth

1. GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**.
   * Homepage URL: `https://<ваш-домен>` (или `http://localhost:5173`)
   * Authorization callback URL: `https://ydowndndoanbgtadkvrv.supabase.co/auth/v1/callback`
2. Сгенерируйте Client Secret, внесите Client ID / Secret в Supabase → Providers → **GitHub** → Enable.

### GitLab, Figma, LinkedIn (по желанию)

Аналогично: создайте OAuth-приложение у сервиса с callback
`https://ydowndndoanbgtadkvrv.supabase.co/auth/v1/callback` и включите провайдер в Supabase
(LinkedIn — провайдер **LinkedIn (OIDC)**). Пока провайдер не включён, кнопка «Подключить» честно покажет ошибку,
а профиль можно указать ссылкой — со статусом «не подтверждено». Behance и Dribbble — только ссылкой,
Telegram — только username (интеграция с ботом — на следующих этапах).

## i18n

Все словари — в `src/i18n/locales`. Чтобы добавить кыргызский или английский, создайте `ky.ts` / `en.ts` того же
типа `Dictionary` и зарегистрируйте в `src/i18n/index.tsx`.

## Что намеренно не реализовано (следующие этапы)

Маркетплейс, продажа проектов (есть только отметка «Готов к продаже»), заказы, вакансии, поиск исполнителей,
платежи, сделки, чаты, рейтинги, команды, AI-помощник.
