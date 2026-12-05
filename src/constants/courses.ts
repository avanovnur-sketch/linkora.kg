import type { Tone } from './jobs'
import type { LessonKind } from '@/types/database'
import type { CourseFormat, CourseLevel, EnrollmentStatus, MyCourseStatus, Submission } from '@/types/courses'

export const COURSE_DIRECTIONS = [
  'frontend', 'backend', 'fullstack', 'mobile', 'uiux', 'qa', 'devops', 'data', 'gamedev', 'security', 'other',
] as const
export type CourseDirection = (typeof COURSE_DIRECTIONS)[number]

export const COURSE_DIRECTION_LABELS: Record<CourseDirection, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Fullstack',
  mobile: 'Мобильная разработка',
  uiux: 'UI/UX-дизайн',
  qa: 'Тестирование (QA)',
  devops: 'DevOps',
  data: 'Данные и ML',
  gamedev: 'GameDev',
  security: 'Кибербезопасность',
  other: 'Другое',
}

export const courseDirectionLabel = (d: string) => COURSE_DIRECTION_LABELS[d as CourseDirection] ?? d

export const COURSE_LEVELS: CourseLevel[] = ['beginner', 'intermediate', 'advanced']
export const COURSE_LEVEL_LABELS: Record<CourseLevel, string> = {
  beginner: 'С нуля',
  intermediate: 'Средний уровень',
  advanced: 'Продвинутый',
}

export const COURSE_FORMATS: CourseFormat[] = ['online', 'offline', 'hybrid']
export const COURSE_FORMAT_LABELS: Record<CourseFormat, string> = {
  online: 'Онлайн',
  offline: 'Офлайн',
  hybrid: 'Онлайн + офлайн',
}

export const COURSE_LANGUAGES = ['ru', 'ky', 'en', 'kk', 'uz'] as const
export const COURSE_LANGUAGE_LABELS: Record<string, string> = {
  ru: 'Русский',
  ky: 'Кыргызский',
  en: 'Английский',
  kk: 'Казахский',
  uz: 'Узбекский',
}

export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  text: 'Текст',
  video: 'Видео',
  quiz: 'Тест',
  assignment: 'Задание',
}

export const COURSE_STATUS_LABELS = {
  draft: 'Черновик',
  published: 'Опубликован',
  sold: 'Опубликован',
  archived: 'Снят с публикации',
} as const

export const ENROLLMENT_STATUS_LABELS: Record<MyCourseStatus, string> = {
  pending: 'Заявка на рассмотрении',
  active: 'Учусь',
  rejected: 'Заявка отклонена',
  completed: 'Курс пройден',
}

export const ENROLLMENT_STATUS_TONES: Record<MyCourseStatus | EnrollmentStatus, Tone> = {
  pending: 'warning',
  active: 'primary',
  rejected: 'danger',
  completed: 'success',
}

export const SUBMISSION_STATUS_LABELS: Record<Submission['status'], string> = {
  submitted: 'На проверке',
  accepted: 'Принято',
  needs_work: 'Нужно доработать',
}

export const SUBMISSION_STATUS_TONES: Record<Submission['status'], Tone> = {
  submitted: 'warning',
  accepted: 'success',
  needs_work: 'danger',
}

/** Порог прохождения теста, % — совпадает с проверкой на сервере */
export const QUIZ_PASS_PERCENT = 70

// ---------------------------------------------------------------------------
// Карьерные карты: путь от выбора профессии до первой работы
// ---------------------------------------------------------------------------
export type CareerStep = { title: string; description: string; skills: string[] }

export type CareerPath = {
  id: string
  title: string
  direction: CourseDirection
  summary: string
  forWhom: string
  tasks: string[]
  steps: CareerStep[]
  firstJob: string[]
}

export const CAREER_PATHS: CareerPath[] = [
  {
    id: 'frontend',
    title: 'Frontend-разработчик',
    direction: 'frontend',
    summary: 'Делает то, что пользователь видит и с чем работает в браузере: интерфейсы сайтов и веб-приложений.',
    forWhom: 'Тем, кому нравится сразу видеть результат своей работы и важны детали интерфейса.',
    tasks: ['Вёрстка страниц по макету', 'Интерактивные интерфейсы на React', 'Работа с API бэкенда', 'Скорость и доступность сайта'],
    steps: [
      { title: 'Основы веба', description: 'Как устроен интернет, браузер и HTTP. Семантическая вёрстка и стили.', skills: ['HTML', 'CSS', 'Flexbox и Grid', 'Адаптивная вёрстка'] },
      { title: 'JavaScript', description: 'Язык, на котором работает интерактивность в браузере.', skills: ['Синтаксис и типы', 'DOM и события', 'Асинхронность и fetch', 'Модули'] },
      { title: 'Инструменты', description: 'То, чем пользуется каждый разработчик в команде.', skills: ['Git и GitHub', 'npm', 'Vite', 'DevTools'] },
      { title: 'Фреймворк', description: 'Современные интерфейсы собирают из компонентов.', skills: ['React', 'Состояние и хуки', 'Маршрутизация', 'Формы'] },
      { title: 'TypeScript и качество', description: 'Типы, тесты и аккуратный код, который легко поддерживать.', skills: ['TypeScript', 'Линтеры', 'Тесты компонентов', 'Доступность (a11y)'] },
      { title: 'Портфолио', description: '2–3 законченных проекта с кодом на GitHub и живой ссылкой.', skills: ['Лендинг по макету', 'SPA с API', 'Деплой на Vercel или Netlify'] },
    ],
    firstJob: ['Стажировка или Junior Frontend', 'Заказы на вёрстку и лендинги', 'Участие в open source'],
  },
  {
    id: 'backend',
    title: 'Backend-разработчик',
    direction: 'backend',
    summary: 'Пишет серверную часть: бизнес-логику, API, работу с базами данных и интеграции.',
    forWhom: 'Тем, кому интересны логика, данные и то, как системы работают «под капотом».',
    tasks: ['Проектирование API', 'Работа с базами данных', 'Авторизация и безопасность', 'Интеграции с внешними сервисами'],
    steps: [
      { title: 'Язык программирования', description: 'Выберите один язык и изучите его глубоко.', skills: ['Python, Go, Node.js, Java или PHP', 'ООП', 'Структуры данных'] },
      { title: 'Базы данных', description: 'Почти любое приложение хранит данные.', skills: ['SQL', 'PostgreSQL', 'Индексы', 'Транзакции'] },
      { title: 'Веб и API', description: 'Как клиент и сервер обмениваются данными.', skills: ['HTTP', 'REST', 'Фреймворк языка', 'Валидация данных'] },
      { title: 'Безопасность', description: 'Защита данных пользователей — обязанность бэкенда.', skills: ['Аутентификация', 'Права доступа', 'OWASP Top 10', 'Хранение секретов'] },
      { title: 'Инфраструктура', description: 'Чтобы код работал не только у вас на компьютере.', skills: ['Git', 'Linux', 'Docker', 'CI/CD'] },
      { title: 'Портфолио', description: 'API с документацией, тестами и развёрнутой базой.', skills: ['REST API с авторизацией', 'Telegram-бот', 'Тесты'] },
    ],
    firstJob: ['Стажировка или Junior Backend', 'Боты и интеграции на заказ', 'Поддержка внутренних систем'],
  },
  {
    id: 'fullstack',
    title: 'Fullstack-разработчик',
    direction: 'fullstack',
    summary: 'Делает продукт целиком — от интерфейса до сервера и базы данных.',
    forWhom: 'Тем, кто хочет самостоятельно запускать проекты и понимать всю систему.',
    tasks: ['Интерфейс и серверная часть', 'Проектирование базы данных', 'Деплой и поддержка', 'MVP для стартапов'],
    steps: [
      { title: 'Frontend-основа', description: 'Вёрстка и JavaScript — фундамент веб-разработки.', skills: ['HTML и CSS', 'JavaScript', 'React'] },
      { title: 'Backend-основа', description: 'Сервер на том же языке упрощает старт.', skills: ['Node.js', 'REST API', 'SQL и PostgreSQL'] },
      { title: 'Связка', description: 'Как фронтенд и бэкенд работают вместе.', skills: ['Авторизация', 'Загрузка файлов', 'TypeScript на обеих сторонах'] },
      { title: 'Платформы', description: 'Готовые сервисы ускоряют запуск продукта.', skills: ['Supabase или Firebase', 'Vercel', 'Docker'] },
      { title: 'Портфолио', description: 'Законченный продукт, которым можно пользоваться.', skills: ['Сервис с регистрацией', 'Админ-панель', 'Оплата или интеграции'] },
    ],
    firstJob: ['Junior Fullstack в стартапе', 'Сайты и сервисы под ключ', 'Свой проект'],
  },
  {
    id: 'mobile',
    title: 'Мобильный разработчик',
    direction: 'mobile',
    summary: 'Создаёт приложения для смартфонов на iOS и Android.',
    forWhom: 'Тем, кто хочет делать продукты, которые всегда у пользователя в кармане.',
    tasks: ['Экраны и навигация приложения', 'Работа с API и офлайн-данными', 'Уведомления', 'Публикация в сторах'],
    steps: [
      { title: 'Выбор платформы', description: 'Нативная разработка или кроссплатформенная.', skills: ['Kotlin (Android)', 'Swift (iOS)', 'Flutter или React Native'] },
      { title: 'Основы языка', description: 'Синтаксис, типы и ООП выбранного языка.', skills: ['Dart, Kotlin или Swift', 'Асинхронность'] },
      { title: 'Интерфейсы', description: 'Компоненты, вёрстка экранов и навигация.', skills: ['Вёрстка экранов', 'Навигация', 'Состояние'] },
      { title: 'Данные', description: 'Сеть, локальное хранение и синхронизация.', skills: ['REST API', 'Локальная база', 'Push-уведомления'] },
      { title: 'Портфолио', description: 'Приложение в Google Play или App Store — сильный аргумент.', skills: ['Публикация приложения', 'Исходники на GitHub'] },
    ],
    firstJob: ['Junior Mobile Developer', 'Приложения для малого бизнеса', 'Стажировка'],
  },
  {
    id: 'uiux',
    title: 'UI/UX-дизайнер',
    direction: 'uiux',
    summary: 'Проектирует, как продукт выглядит и насколько им удобно пользоваться.',
    forWhom: 'Тем, кто любит визуал, понимает людей и хочет решать их задачи через интерфейс.',
    tasks: ['Исследование пользователей', 'Прототипы и макеты', 'Дизайн-системы', 'Передача макетов в разработку'],
    steps: [
      { title: 'Основы дизайна', description: 'Композиция, типографика, цвет и сетки.', skills: ['Композиция', 'Типографика', 'Цвет', 'Сетки'] },
      { title: 'Figma', description: 'Главный инструмент продуктового дизайнера.', skills: ['Auto Layout', 'Компоненты', 'Прототипирование'] },
      { title: 'UX', description: 'Как сделать интерфейс понятным и удобным.', skills: ['Интервью', 'Сценарии', 'Информационная архитектура', 'Юзабилити-тесты'] },
      { title: 'Дизайн-системы', description: 'Единые правила для всего продукта.', skills: ['Токены', 'Библиотеки компонентов', 'Доступность'] },
      { title: 'Портфолио', description: 'Кейсы с описанием задачи, процесса и результата.', skills: ['2–3 кейса на Behance или Dribbble', 'Редизайн реального продукта'] },
    ],
    firstJob: ['Junior UI/UX Designer', 'Дизайн сайтов и приложений на заказ', 'Стажировка в студии'],
  },
  {
    id: 'qa',
    title: 'QA-инженер (тестировщик)',
    direction: 'qa',
    summary: 'Проверяет качество продукта: находит ошибки до того, как их увидят пользователи.',
    forWhom: 'Внимательным к деталям людям — хороший вход в IT без глубокого программирования на старте.',
    tasks: ['Тест-кейсы и чек-листы', 'Ручное тестирование', 'Баг-репорты', 'Автотесты'],
    steps: [
      { title: 'Теория тестирования', description: 'Виды и уровни тестирования, жизненный цикл бага.', skills: ['Техники тест-дизайна', 'Тест-кейсы', 'Баг-репорты'] },
      { title: 'Веб и API', description: 'Что проверять и как смотреть «под капот».', skills: ['DevTools', 'HTTP', 'Postman', 'SQL-запросы'] },
      { title: 'Инструменты команды', description: 'Как устроена работа в продуктовой команде.', skills: ['Jira', 'Git', 'Agile и Scrum'] },
      { title: 'Автоматизация', description: 'Следующий шаг роста и зарплаты.', skills: ['Python или JavaScript', 'Playwright или Selenium', 'CI'] },
      { title: 'Портфолио', description: 'Покажите, как вы тестируете.', skills: ['Тест-документация к реальному сайту', 'Набор автотестов на GitHub'] },
    ],
    firstJob: ['Junior QA Engineer', 'Тестирование на краудплатформах', 'Стажировка'],
  },
  {
    id: 'devops',
    title: 'DevOps-инженер',
    direction: 'devops',
    summary: 'Настраивает инфраструктуру, автоматизирует сборку и выкладку, следит за стабильностью сервисов.',
    forWhom: 'Тем, кому интересны серверы, сети и автоматизация. Часто приходят из разработки или администрирования.',
    tasks: ['CI/CD', 'Контейнеры и оркестрация', 'Облака', 'Мониторинг и алерты'],
    steps: [
      { title: 'Linux и сети', description: 'Фундамент любой инфраструктуры.', skills: ['Linux', 'Bash', 'Сети и DNS', 'SSH'] },
      { title: 'Программирование', description: 'Автоматизация требует кода.', skills: ['Python или Go', 'Git'] },
      { title: 'Контейнеры', description: 'Стандарт доставки приложений.', skills: ['Docker', 'Docker Compose', 'Kubernetes'] },
      { title: 'CI/CD и облака', description: 'Автоматическая сборка и выкладка.', skills: ['GitHub Actions или GitLab CI', 'AWS, GCP или Yandex Cloud', 'Terraform'] },
      { title: 'Наблюдаемость', description: 'Узнавать о проблемах раньше пользователей.', skills: ['Prometheus', 'Grafana', 'Логи'] },
    ],
    firstJob: ['Junior DevOps', 'Системный администратор с ростом в DevOps', 'Настройка серверов на заказ'],
  },
  {
    id: 'data',
    title: 'Аналитик данных / ML',
    direction: 'data',
    summary: 'Находит в данных ответы для бизнеса и строит модели машинного обучения.',
    forWhom: 'Тем, кто любит математику, логику и поиск закономерностей.',
    tasks: ['Сбор и очистка данных', 'Дашборды и отчёты', 'A/B-тесты', 'Модели машинного обучения'],
    steps: [
      { title: 'Математика', description: 'Статистика и теория вероятностей — основа анализа.', skills: ['Статистика', 'Теория вероятностей', 'Линейная алгебра'] },
      { title: 'SQL и Excel', description: 'Главные инструменты аналитика.', skills: ['SQL', 'Сводные таблицы', 'Excel / Google Sheets'] },
      { title: 'Python', description: 'Обработка и визуализация данных.', skills: ['Python', 'pandas', 'Jupyter', 'Визуализация'] },
      { title: 'BI', description: 'Отчёты и дашборды для команды.', skills: ['Power BI, Tableau или DataLens', 'Метрики продукта'] },
      { title: 'Машинное обучение', description: 'Для тех, кто идёт в Data Science и ML.', skills: ['scikit-learn', 'Классические модели', 'Основы нейросетей'] },
    ],
    firstJob: ['Junior Data Analyst', 'Аналитика для малого бизнеса', 'Стажировка'],
  },
]

export const careerPath = (id: string) => CAREER_PATHS.find((p) => p.id === id) ?? null
