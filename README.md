# Linkora

Linkora (linkora.kg) — платформа для работы, проектов, обучения и общения IT-специалистов и компаний.
Рабочая версия: https://linkora-kg.vercel.app

**Стек:** React 19 + Vite + TypeScript, Tailwind CSS 4, React Router, TanStack Query, React Hook Form + Zod, Lucide,
Supabase (Auth, PostgreSQL, Storage, Realtime). Хостинг — Vercel (деплой ветки `main`).

## Что умеет

| Раздел | Возможности |
|---|---|
| Аккаунты | Email, Google, GitHub; подтверждение почты, восстановление пароля; специалист или компания; приватность профиля и разделов; удаление аккаунта |
| Профили | Анкета специалиста (10 шагов), портфолио, резюме в PDF, профиль компании, публичный профиль, обложка и статистика, просмотры профиля, подтверждение навыков, рекомендации, отзывы о работодателе |
| Вакансии | Каталог с фильтрами и поиском, избранное, отклики и статусы, кандидаты, приглашение на собеседование, срок 30 дней, продление, поднятие, подписки на поиск, процент совпадения навыков |
| Проекты и услуги | Продажа готовых проектов (переписка с покупателем), услуги и товары: корзина, заказы, сдача работы, отзывы |
| Курсы | Курсы, уроки, тесты, домашние задания с проверкой, сертификаты с проверкой по номеру, карьерные карты |
| Общение | Личные и групповые чаты, файлы, реакции, чёрный список; сообщество: публикации, вопросы, события, группы, закладки |
| Уведомления | В реальном времени, по всем событиям выше |
| Админка | Обзор, жалобы, отзывы о работодателях, пользователи и роли, проверка компаний, оплаты, журнал действий |
| Доход | Платное закрепление вакансий с ручной проверкой оплаты; страница «Для бизнеса» |
| Прочее | Справка, условия использования, политика конфиденциальности (черновики), тёмная и светлая тема, телефон |

Подробный статус и что осталось — в [`docs/READINESS-2026-12-08.md`](docs/READINESS-2026-12-08.md).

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
  features/       логика и компоненты по разделам (auth, jobs, billing, admin, messenger, community, …)
  pages/          страницы по разделам (jobs, projects, services, courses, community, admin, business, help, legal, …)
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

То же самое запускается на GitHub при каждом push и pull request (`.github/workflows/check.yml`).

## База данных (supabase/migrations)

| Файл | Что делает |
|---|---|
| `…01_types_and_tables.sql` | enum-типы и 14 таблиц с CHECK-ограничениями, индексами, FK на `auth.users` |
| `…02_functions_and_triggers.sql` | `updated_at`, автосоздание профиля при регистрации, защита служебных полей, серверная валидация |
| `…03_rls_policies.sql` | RLS на всех таблицах: доступ к строкам — только владельцу |
| `…04_rpc.sql` | `choose_account_type`, `complete_onboarding`, `get_public_profile`, `get_or_create_skill`, `is_username_available`, `delete_my_account` |
| `…05_storage.sql` | бакеты `avatars`, `portfolio`, `certificates` с лимитами размера/типа и политиками по папке пользователя |
| `…06_seed_skills.sql` | справочник популярных навыков |
| `20261203…jobs` … `20261208…community_groups` | вакансии, проекты, услуги, курсы, мессенджер, сообщество и группы |
| `20261209…` … `20261214…` | обложка и статистика профиля, уведомления, индексы, поиск людей, подписки и срок вакансий, подтверждения, рекомендации, отзывы |
| `20261215000001_admin_panel.sql` | админ-панель, журнал действий, проверка компаний |
| `20261216000001_billing.sql` | платное закрепление вакансий, заявки на оплату |

Миграции применяются по порядку. Каждая проверялась сценарием в транзакции с откатом и проверками безопасности Supabase.
Таблицы закрыты RLS; всё, что меняет чужие или служебные данные, — через функции `security definer` с проверкой прав.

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
   пользователей подключите свой SMTP (Resend, Postmark, Mailgun и т.п.). Сейчас подключён Gmail (пароль приложения
   Google, до 500 писем в день); после покупки домена лучше перейти на Brevo или Resend с адресом на своём домене.
5. **Emails → Templates**: русские шаблоны писем лежат в `docs/email-templates/` (подтверждение регистрации, сброс
   пароля, смена email). Тема письма указана в начале каждого файла; HTML копируется в поле *Message body*.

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

## Включить оплату

Платёжной системы нет: компания платит по реквизитам, администратор проверяет поступление.
Админка → «Оплаты»: впишите реквизиты, задайте цену услуге, включите её. До этого кнопка «Закрепить» скрыта.
Для автоматической оплаты (MBank, O!Деньги, Freedom Pay) нужен договор с платёжной системой.

## Передача проекта

Владельцу нужно передать: репозиторий GitHub, проект Vercel, проект Supabase (или перенести миграции в новый проект),
домен. Ключи не хранятся в репозитории: публичные — в переменных Vercel и `.env.local`, секретные — только в
Supabase. После передачи назначьте нового администратора (SQL выше) и снимите роль со старого в админке.

## Пока не сделано

Свой домен (и почта на нём), отдельный проект Supabase, ИИ-помощник, реклама, кыргызский язык, автотесты.
Юридические тексты — черновики, их нужно согласовать с юристом.
