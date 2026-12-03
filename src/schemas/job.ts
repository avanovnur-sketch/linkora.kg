import { z } from 'zod'
import { optionalText } from './common'

/** Сумма из текстового поля: пусто — null, иначе целое неотрицательное число */
const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s ]/g, ''))
  .refine((v) => v === '' || /^\d{1,9}$/.test(v), 'Введите сумму цифрами')
  .transform((v) => (v === '' ? null : Number(v)))
  .refine((v) => v === null || v <= 100_000_000, 'Слишком большая сумма')

export const jobSchema = z
  .object({
    title: z.string().trim().min(3, 'Не менее 3 символов').max(120, 'Не более 120 символов'),
    specialization: z.string().transform((v) => (v === '' ? null : v)),
    employment_type: z.enum(['full_time', 'part_time', 'contract', 'internship', 'freelance']),
    experience_level: z.enum(['no_experience', 'junior', 'middle', 'senior', 'lead']),
    work_format: z.enum(['remote', 'office', 'hybrid']),
    country: optionalText(80),
    city: optionalText(80),
    salary_min: money,
    salary_max: money,
    salary_currency: z.enum(['USD', 'EUR', 'KGS', 'KZT', 'RUB', 'UZS']),
    skills: z.array(z.string()).max(30, 'Не более 30 навыков'),
    description: z
      .string()
      .trim()
      .min(30, 'Опишите вакансию подробнее — не менее 30 символов')
      .max(10000, 'Не более 10 000 символов'),
    responsibilities: optionalText(5000),
    requirements: optionalText(5000),
    conditions: optionalText(5000),
  })
  .refine((d) => d.salary_min == null || d.salary_max == null || d.salary_max >= d.salary_min, {
    path: ['salary_max'],
    message: 'Зарплата «до» должна быть не меньше, чем «от»',
  })
  .refine((d) => d.work_format === 'remote' || !!d.city, {
    path: ['city'],
    message: 'Укажите город для работы в офисе или гибрид',
  })

export type JobFormInput = z.input<typeof jobSchema>
export type JobFormOutput = z.output<typeof jobSchema>

export const applySchema = z.object({
  cover_letter: z.string().trim().max(5000, 'Не более 5000 символов'),
  contact: z.string().trim().max(200, 'Не более 200 символов'),
})
export type ApplyValues = z.infer<typeof applySchema>
