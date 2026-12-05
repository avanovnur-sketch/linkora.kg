import { z } from 'zod'
import { CURRENCIES } from '@/constants/options'
import { COURSE_DIRECTIONS, COURSE_LANGUAGES } from '@/constants/courses'
import { optionalText } from './common'

/** Целое число из текстового поля; пустое поле — null, если разрешено */
const intField = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s ]/g, ''))
    .refine((v) => /^\d{1,9}$/.test(v), message)
    .transform(Number)
    .refine((v) => v >= min && v <= max, message)

const optionalInt = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s ]/g, ''))
    .refine((v) => v === '' || /^\d{1,9}$/.test(v), message)
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((v) => v === null || (v >= min && v <= max), message)

export const courseSchema = z
  .object({
    title: z.string().trim().min(3, 'Не менее 3 символов').max(120, 'Не более 120 символов'),
    summary: z.string().trim().min(10, 'Не менее 10 символов').max(300, 'Не более 300 символов'),
    description: z
      .string()
      .trim()
      .min(30, 'Опишите курс подробнее — не менее 30 символов')
      .max(20000, 'Не более 20 000 символов'),
    direction: z.enum(COURSE_DIRECTIONS, { message: 'Выберите направление' }),
    level: z.enum(['beginner', 'intermediate', 'advanced']),
    format: z.enum(['online', 'offline', 'hybrid']),
    city: optionalText(80),
    schedule: optionalText(500),
    language: z.enum(COURSE_LANGUAGES),
    // По одному пункту на строку
    what_you_learn: z
      .string()
      .max(3000, 'Слишком длинный список')
      .transform((v) =>
        v
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.string().max(200, 'Каждый пункт — не длиннее 200 символов')).max(12, 'Не более 12 пунктов')),
    requirements: optionalText(2000),
    duration_hours: optionalInt(0, 2000, 'От 0 до 2000 часов'),
    price: intField(0, 100_000_000, 'Введите цену цифрами; 0 — бесплатно'),
    currency: z.enum(CURRENCIES),
  })
  .superRefine((v, ctx) => {
    if (v.format !== 'online' && !v.city) {
      ctx.addIssue({ code: 'custom', path: ['city'], message: 'Укажите город для очного курса' })
    }
  })

export type CourseFormInput = z.input<typeof courseSchema>
export type CourseFormOutput = z.output<typeof courseSchema>
