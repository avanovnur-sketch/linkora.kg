import { supabase } from '@/lib/supabase'
import type { CompanyProfileRow, DeveloperProfileRow, ProfileRow } from '@/types/database'

export type DeveloperCounts = {
  skills: number
  education: number
  experience: number
  portfolio: number
  certificates: number
  achievements: number
}

export async function loadDeveloperCounts(userId: string): Promise<DeveloperCounts> {
  const count = async (table: 'developer_skills' | 'education' | 'work_experience' | 'portfolio_projects' | 'certificates' | 'achievements') => {
    const { count: c } = await supabase.from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId)
    return c ?? 0
  }
  const [skills, education, experience, portfolio, certificates, achievements] = await Promise.all([
    count('developer_skills'),
    count('education'),
    count('work_experience'),
    count('portfolio_projects'),
    count('certificates'),
    count('achievements'),
  ])
  return { skills, education, experience, portfolio, certificates, achievements }
}

export type CompletenessItem = { key: string; label: string; done: boolean; weight: number; step?: number }

export function developerCompleteness(profile: ProfileRow, dev: DeveloperProfileRow, c: DeveloperCounts) {
  const links = Object.keys((dev.links ?? {}) as object).length
  const items: CompletenessItem[] = [
    { key: 'basics', label: 'Имя, username и страна', done: !!(profile.first_name && profile.last_name && profile.username && profile.country), weight: 12, step: 1 },
    { key: 'avatar', label: 'Аватар', done: !!profile.avatar_url, weight: 6, step: 1 },
    { key: 'headline', label: 'Профессиональный заголовок', done: !!dev.headline, weight: 8, step: 1 },
    { key: 'about', label: 'Описание о себе', done: !!(dev.short_bio || dev.about), weight: 8, step: 1 },
    { key: 'languages', label: 'Языки общения', done: dev.languages.length > 0, weight: 4, step: 1 },
    { key: 'specializations', label: 'Специализация', done: dev.specializations.length > 0, weight: 10, step: 2 },
    { key: 'skills', label: 'Навыки (от 3)', done: c.skills >= 3, weight: 12, step: 3 },
    { key: 'education', label: 'Образование', done: c.education > 0, weight: 8, step: 4 },
    { key: 'experience', label: 'Опыт работы или проекты', done: c.experience > 0, weight: 10, step: 5 },
    { key: 'portfolio', label: 'Проект в портфолио', done: c.portfolio > 0, weight: 10, step: 6 },
    { key: 'achievements', label: 'Сертификаты или достижения', done: c.certificates + c.achievements > 0, weight: 4, step: 7 },
    { key: 'preferences', label: 'Рабочие предпочтения', done: dev.work_statuses.length > 0, weight: 4, step: 8 },
    { key: 'links', label: 'Профессиональные ссылки', done: links > 0, weight: 4, step: 9 },
  ]
  const total = items.reduce((s, i) => s + i.weight, 0)
  const score = items.filter((i) => i.done).reduce((s, i) => s + i.weight, 0)
  return { percent: Math.round((score / total) * 100), items }
}

export function companyCompleteness(profile: ProfileRow, company: CompanyProfileRow) {
  const items: CompletenessItem[] = [
    { key: 'name', label: 'Название и тип деятельности', done: !!(company.name && company.activity_type), weight: 25 },
    { key: 'logo', label: 'Логотип или аватар', done: !!profile.avatar_url, weight: 10 },
    { key: 'description', label: 'Описание', done: !!company.short_description, weight: 20 },
    { key: 'location', label: 'Страна и город', done: !!(profile.country && profile.city), weight: 10 },
    { key: 'contacts', label: 'Контакты', done: !!(company.contact_email || company.phone || company.telegram), weight: 20 },
    { key: 'person', label: 'Контактное лицо', done: !!company.contact_person_name, weight: 10 },
    { key: 'size', label: 'Размер и сфера', done: !!(company.company_size && company.industry), weight: 5 },
  ]
  const total = items.reduce((s, i) => s + i.weight, 0)
  const score = items.filter((i) => i.done).reduce((s, i) => s + i.weight, 0)
  return { percent: Math.round((score / total) * 100), items }
}

export const MISSING_FIELD_LABELS: Record<string, { label: string; step?: number }> = {
  first_name: { label: 'Имя', step: 1 },
  last_name: { label: 'Фамилия', step: 1 },
  display_name: { label: 'Отображаемое имя', step: 1 },
  username: { label: 'Username', step: 1 },
  country: { label: 'Страна', step: 1 },
  headline: { label: 'Профессиональный заголовок', step: 1 },
  specializations: { label: 'Специализация', step: 2 },
  skills: { label: 'Хотя бы один навык', step: 3 },
  work_statuses: { label: 'Рабочие предпочтения (что вы ищете)', step: 8 },
  name: { label: 'Название компании или имя' },
  activity_type: { label: 'Тип деятельности' },
  account_type: { label: 'Тип аккаунта' },
}
