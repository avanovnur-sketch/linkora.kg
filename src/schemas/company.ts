import { z } from 'zod'
import { COMPANY_ACTIVITIES, COMPANY_SIZES } from '@/constants/options'
import { optionalText, optionalUrl, requiredText, telegramUsername, usernameSchema } from './common'

export const companySchema = z.object({
  name: requiredText(120, 'Введите название компании или ваше имя'),
  username: usernameSchema,
  activity_type: z.enum(COMPANY_ACTIVITIES as [string, ...string[]], { message: 'Выберите тип деятельности' }),
  short_description: optionalText(1000),
  country: requiredText(80, 'Выберите страну'),
  city: optionalText(80),
  website: optionalUrl,
  contact_email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Некорректный email')
    .transform((v) => (v === '' ? null : v)),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[0-9 ()-]{6,20}$/.test(v), 'Телефон: цифры, пробелы, скобки, дефис, от 6 до 20 символов')
    .transform((v) => (v === '' ? null : v)),
  telegram: telegramUsername,
  contact_person_name: optionalText(120),
  contact_person_position: optionalText(120),
  company_size: z
    .string()
    .refine((v) => v === '' || (COMPANY_SIZES as string[]).includes(v), 'Выберите размер')
    .transform((v) => (v === '' ? null : v)),
  industry: optionalText(120),
})
export type CompanyInput = z.input<typeof companySchema>
export type CompanyOutput = z.output<typeof companySchema>
