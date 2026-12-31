# Эксплуатация Linkora: доступность, бэкапы, ошибки, тесты

## Проверка доступности и защита от паузы базы

Workflow `.github/workflows/uptime.yml` раз в 6 часов открывает сайт и делает запрос к базе.
Запрос к базе не даёт бесплатному Supabase поставить проект на паузу из-за недели простоя.
Если сайт или база не отвечают, в репозитории появляется issue с меткой `uptime`, GitHub присылает письмо владельцу.

Пауза из-за лимита «2 активных проекта на бесплатном тарифе» так не лечится: следите, чтобы Linkora была одной из двух.

Настройка: Settings → Secrets and variables → Actions → вкладка **Variables** → New repository variable:

| Имя | Значение |
| --- | --- |
| `SITE_URL` | `https://linkora-kg.vercel.app` |
| `SUPABASE_URL` | URL проекта Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | публичный ключ `sb_publishable_…` (тот же, что в Vercel) |

## Ежедневная резервная копия

Workflow `.github/workflows/backup.yml` каждую ночь снимает копию схем `public`, `auth`, `storage`,
шифрует её паролем (AES-256) и хранит 14 дней в Actions → «Резервная копия» → Artifacts.
Репозиторий публичный, поэтому незашифрованная копия туда не попадает.

Настройка: Settings → Secrets and variables → Actions → вкладка **Secrets**:

| Имя | Значение |
| --- | --- |
| `SUPABASE_DB_URL` | Supabase → Connect → **Session pooler** → строка подключения с паролем базы |
| `BACKUP_PASSPHRASE` | длинный случайный пароль. Сохраните его в менеджере паролей: без него копию не открыть |

Восстановить: скачать артефакт, `gpg --decrypt linkora-ДАТА.sql.gz.gpg | gunzip > linkora.sql`,
затем выполнить `linkora.sql` на новом пустом проекте Supabase.

## Ошибки на сайте (Sentry)

1. Зарегистрироваться на sentry.io (бесплатный тариф), создать проект типа React.
2. Скопировать DSN и добавить в Vercel → Settings → Environment Variables: `VITE_SENTRY_DSN`.
3. Пересобрать сайт.

Без `VITE_SENTRY_DSN` код Sentry даже не попадает в сборку. В Sentry не уходят email, IP, cookies и данные форм.

## Тесты

| Команда | Что проверяет |
| --- | --- |
| `npm test` | модульные тесты (Vitest): перевод, защита от open redirect |
| `npm run test:e2e` | сквозные тесты (Playwright) на компьютере и телефоне: главная, вход, 404, переключение языка, закрытый кабинет |
| `npm run check` | типы, линтер, модульные тесты и сборка |

Перед первым `test:e2e` установите браузер: `npx playwright install chromium`.
GitHub Actions запускает оба набора на каждый push в `main`.

Тесты прав доступа к базе (RLS) появятся на этапе 2: им нужна тестовая база, а не рабочая.
