import type { Enums } from '@/types/database'

export const SPECIALIZATIONS = [
  'frontend', 'backend', 'fullstack', 'uiux', 'mobile', 'devops', 'qa',
  'data_science', 'ml', 'ai', 'cybersecurity', 'database', 'other',
] as const
export type Specialization = (typeof SPECIALIZATIONS)[number]

export const WORK_STATUSES = [
  'first_it_job', 'job_search', 'internship', 'remote_job', 'freelance_orders',
  'offer_services', 'sell_projects', 'team_search', 'open_to_offers', 'not_looking',
] as const
export type WorkStatus = (typeof WORK_STATUSES)[number]

export const WORK_FORMATS = ['remote', 'office', 'hybrid'] as const
export type WorkFormat = (typeof WORK_FORMATS)[number]

export const CURRENCIES = ['USD', 'EUR', 'KGS', 'KZT', 'RUB', 'UZS'] as const

export const SKILL_LEVELS: Enums<'skill_level'>[] = ['beginner', 'intermediate', 'advanced', 'expert']
export const SKILL_CATEGORIES = ['frontend', 'backend', 'database', 'mobile', 'devops', 'design', 'data', 'tools', 'other'] as const

export const EDUCATION_KINDS: Enums<'education_kind'>[] = ['higher', 'college', 'school', 'online_course', 'it_school', 'other']
export const EDUCATION_STATUSES: Enums<'education_status'>[] = ['studying', 'completed', 'paused', 'dropped']
export const EXPERIENCE_TYPES: Enums<'experience_type'>[] = ['commercial', 'freelance', 'internship', 'educational', 'personal', 'open_source']
export const PROJECT_STATUSES: Enums<'project_status'>[] = ['idea', 'in_progress', 'completed', 'maintained', 'archived']
export const PROJECT_TYPES: Enums<'project_type'>[] = ['personal', 'educational', 'commercial', 'team', 'open_source']
export const ACHIEVEMENT_TYPES: Enums<'achievement_type'>[] = ['diploma', 'hackathon', 'competition', 'award', 'open_source', 'professional', 'other']

export const COMPANY_ACTIVITIES: Enums<'company_activity'>[] = [
  'it_company', 'startup', 'cafe_restaurant', 'shop', 'online_shop', 'education',
  'medicine', 'manufacturing', 'entrepreneurship', 'private_client', 'other',
]
export const COMPANY_SIZES: Enums<'company_size'>[] = ['solo', 's2_10', 's11_50', 's51_200', 's201_1000', 's1000_plus']

export const VISIBILITY_LEVELS: Enums<'visibility_level'>[] = ['public', 'registered', 'verified_companies', 'private']

export const VISIBILITY_FIELDS_DEVELOPER = [
  'about', 'location', 'salary', 'work_preferences', 'skills', 'education',
  'experience', 'portfolio', 'certificates', 'achievements', 'links', 'social_accounts',
] as const
export const VISIBILITY_FIELDS_COMPANY = ['about', 'location', 'contacts', 'social_accounts'] as const
export type VisibilityField =
  | (typeof VISIBILITY_FIELDS_DEVELOPER)[number]
  | (typeof VISIBILITY_FIELDS_COMPANY)[number]

/** Значения по умолчанию совпадают с серверными (get_public_profile) */
export const DEFAULT_FIELD_LEVELS: Partial<Record<VisibilityField, Enums<'visibility_level'>>> = {
  salary: 'private',
  contacts: 'registered',
}

export const LINK_KEYS = [
  'github', 'gitlab', 'linkedin', 'figma', 'behance', 'dribbble', 'stackoverflow',
  'codepen', 'huggingface', 'kaggle', 'youtube', 'website', 'telegram',
] as const
export type LinkKey = (typeof LINK_KEYS)[number]

export const LINK_PLACEHOLDERS: Record<LinkKey, string> = {
  github: 'https://github.com/username',
  gitlab: 'https://gitlab.com/username',
  linkedin: 'https://www.linkedin.com/in/username',
  figma: 'https://www.figma.com/@username',
  behance: 'https://www.behance.net/username',
  dribbble: 'https://dribbble.com/username',
  stackoverflow: 'https://stackoverflow.com/users/123/username',
  codepen: 'https://codepen.io/username',
  huggingface: 'https://huggingface.co/username',
  kaggle: 'https://www.kaggle.com/username',
  youtube: 'https://www.youtube.com/@channel',
  website: 'https://example.com',
  telegram: '@username',
}

export const COUNTRIES = [
  'Кыргызстан', 'Казахстан', 'Узбекистан', 'Таджикистан', 'Туркменистан', 'Россия', 'Беларусь',
  'Украина', 'Армения', 'Азербайджан', 'Грузия', 'Молдова', 'Турция', 'Германия', 'Польша',
  'Чехия', 'Великобритания', 'Нидерланды', 'Франция', 'Испания', 'Италия', 'Финляндия',
  'Литва', 'Латвия', 'Эстония', 'США', 'Канада', 'ОАЭ', 'Южная Корея', 'Япония', 'Китай',
  'Сингапур', 'Индия', 'Израиль', 'Сербия', 'Черногория', 'Кипр', 'Таиланд', 'Вьетнам', 'Другая',
] as const

export const LANGUAGES = [
  'Кыргызский', 'Русский', 'Английский', 'Казахский', 'Узбекский', 'Таджикский', 'Турецкий',
  'Немецкий', 'Французский', 'Испанский', 'Китайский', 'Корейский', 'Японский', 'Арабский',
  'Итальянский', 'Польский', 'Украинский',
] as const

export function getTimezones(): string[] {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
    const list = intl.supportedValuesOf?.('timeZone')
    if (list?.length) return list
  } catch {
    /* старые браузеры */
  }
  return ['Asia/Bishkek', 'Asia/Almaty', 'Asia/Tashkent', 'Europe/Moscow', 'Europe/Berlin', 'UTC']
}

export const PROJECT_CATEGORIES = [
  'Веб-сайт', 'Веб-приложение', 'Мобильное приложение', 'Интернет-магазин', 'Лендинг',
  'Дизайн / UI-kit', 'API / Backend', 'Бот', 'Игра', 'Data / ML', 'Библиотека', 'Другое',
] as const
