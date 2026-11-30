import { z } from 'zod'
import {
  ACHIEVEMENT_TYPES,
  CURRENCIES,
  EDUCATION_KINDS,
  EDUCATION_STATUSES,
  EXPERIENCE_TYPES,
  LINK_KEYS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  SKILL_LEVELS,
  SPECIALIZATIONS,
  WORK_FORMATS,
  WORK_STATUSES,
} from '@/constants/options'
import { optionalDate, optionalText, optionalUrl, requiredDate, requiredText, usernameSchema } from './common'

// Шаг 1 — Личная информация
export const personalSchema = z.object({
  first_name: requiredText(60, 'Введите имя'),
  last_name: requiredText(60, 'Введите фамилию'),
  display_name: requiredText(80, 'Введите отображаемое имя'),
  username: usernameSchema,
  country: requiredText(80, 'Выберите страну'),
  city: optionalText(80),
  timezone: optionalText(64),
  languages: z.array(z.string().min(1).max(40)).max(20, 'Не более 20 языков'),
  headline: requiredText(120, 'Укажите профессиональный заголовок'),
  short_bio: optionalText(300),
  about: optionalText(5000),
})
export type PersonalInput = z.input<typeof personalSchema>
export type PersonalOutput = z.output<typeof personalSchema>

// Шаг 2 — Специализация
export const specializationSchema = z
  .object({
    specializations: z.array(z.enum(SPECIALIZATIONS)).min(1, 'Выберите хотя бы одно направление'),
    other_specialization: optionalText(100),
  })
  .refine((d) => !d.specializations.includes('other') || !!d.other_specialization, {
    path: ['other_specialization'],
    message: 'Уточните направление',
  })
export type SpecializationInput = z.input<typeof specializationSchema>

// Шаг 3 — Навык
export const skillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите название')
    .max(50, 'Не более 50 символов')
    .regex(/^[\p{L}\p{N} .+#/_-]+$/u, 'Допустимы буквы, цифры и . + # / - _'),
  category: z.string(),
  level: z.enum(SKILL_LEVELS as [string, ...string[]]),
  years_experience: z
    .string()
    .refine((v) => v === '' || (/^\d{1,2}([.,]\d)?$/.test(v) && Number(v.replace(',', '.')) <= 50), 'От 0 до 50 лет')
    .transform((v) => (v === '' ? null : Number(v.replace(',', '.')))),
  wants_to_learn_more: z.boolean(),
})
export type SkillInput = z.input<typeof skillSchema>

// Шаг 4 — Образование
export const educationSchema = z
  .object({
    kind: z.enum(EDUCATION_KINDS as [string, ...string[]]),
    institution: requiredText(200, 'Укажите учебное заведение или курс'),
    specialization: optionalText(200),
    degree_level: optionalText(100),
    start_date: optionalDate,
    end_date: optionalDate,
    status: z.enum(EDUCATION_STATUSES as [string, ...string[]]),
    description: optionalText(2000),
    verification_url: optionalUrl,
  })
  .refine((d) => !d.start_date || !d.end_date || d.end_date >= d.start_date, {
    path: ['end_date'],
    message: 'Дата окончания раньше даты начала',
  })
export type EducationInput = z.input<typeof educationSchema>

// Шаг 5 — Опыт
export const experienceSchema = z
  .object({
    experience_type: z.enum(EXPERIENCE_TYPES as [string, ...string[]]),
    company: optionalText(200),
    position: requiredText(150, 'Укажите должность или роль'),
    description: optionalText(3000),
    technologies: z.array(z.string().min(1).max(50)).max(40),
    start_date: requiredDate,
    end_date: optionalDate,
    is_current: z.boolean(),
    achievements: optionalText(3000),
  })
  .refine((d) => d.is_current || !!d.end_date, { path: ['end_date'], message: 'Укажите дату окончания или отметьте «Работаю сейчас»' })
  .refine((d) => !d.end_date || d.end_date >= d.start_date, { path: ['end_date'], message: 'Дата окончания раньше даты начала' })
export type ExperienceInput = z.input<typeof experienceSchema>

// Шаг 6 — Портфолио
export const projectSchema = z.object({
  title: requiredText(150, 'Введите название проекта'),
  description: optionalText(5000),
  category: optionalText(80),
  video_url: optionalUrl,
  demo_url: optionalUrl,
  github_url: optionalUrl,
  figma_url: optionalUrl,
  technologies: z.array(z.string().min(1).max(50)).max(40),
  role: optionalText(120),
  contribution: optionalText(3000),
  created_on: optionalDate,
  status: z.enum(PROJECT_STATUSES as [string, ...string[]]),
  project_type: z.enum(PROJECT_TYPES as [string, ...string[]]),
  ready_for_sale: z.boolean(),
})
export type ProjectInput = z.input<typeof projectSchema>

// Шаг 7 — Сертификат / достижение
export const certificateSchema = z
  .object({
    title: requiredText(200, 'Введите название'),
    issuer: optionalText(200),
    issue_date: optionalDate,
    expiry_date: optionalDate,
    credential_id: optionalText(200),
    credential_url: optionalUrl,
  })
  .refine((d) => !d.issue_date || !d.expiry_date || d.expiry_date >= d.issue_date, {
    path: ['expiry_date'],
    message: 'Срок действия раньше даты выдачи',
  })
export type CertificateInput = z.input<typeof certificateSchema>

export const achievementSchema = z.object({
  achievement_type: z.enum(ACHIEVEMENT_TYPES as [string, ...string[]]),
  title: requiredText(200, 'Введите название'),
  description: optionalText(2000),
  achieved_on: optionalDate,
  url: optionalUrl,
})
export type AchievementInput = z.input<typeof achievementSchema>

// Шаг 8 — Предпочтения
const salary = z
  .string()
  .refine((v) => v === '' || (/^\d{1,9}$/.test(v) && Number(v) <= 100_000_000), 'Введите сумму числом')
  .transform((v) => (v === '' ? null : Number(v)))

export const preferencesSchema = z
  .object({
    work_statuses: z.array(z.enum(WORK_STATUSES)).min(1, 'Выберите хотя бы один вариант'),
    desired_position: optionalText(120),
    salary_min: salary,
    salary_max: salary,
    salary_currency: z.enum(CURRENCIES),
    work_formats: z.array(z.enum(WORK_FORMATS)),
    open_to_relocation: z.boolean(),
    available_from: optionalDate,
  })
  .refine((d) => d.salary_min == null || d.salary_max == null || d.salary_max >= d.salary_min, {
    path: ['salary_max'],
    message: 'Максимум меньше минимума',
  })
export type PreferencesInput = z.input<typeof preferencesSchema>

// Шаг 9 — Ссылки
const linkShape = Object.fromEntries(
  LINK_KEYS.map((k) => [
    k,
    k === 'telegram'
      ? z
          .string()
          .trim()
          .refine((v) => v === '' || /^@?[A-Za-z0-9_]{5,32}$/.test(v), 'Username Telegram: 5–32 символа')
      : z
          .string()
          .trim()
          .max(500)
          .refine((v) => v === '' || /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(v), 'Ссылка должна начинаться с https://'),
  ]),
) as unknown as Record<(typeof LINK_KEYS)[number], z.ZodType<string, string>>

export const linksSchema = z.object(linkShape)
export type LinksInput = z.input<typeof linksSchema>
