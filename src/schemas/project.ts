import { z } from 'zod'
import { PROJECT_LISTING_CATEGORIES } from '@/constants/projects'
import { optionalText, optionalUrl } from './common'

/** Сумма из текстового поля: пусто — null, иначе целое неотрицательное число */
const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s ]/g, ''))
  .refine((v) => v === '' || /^\d{1,9}$/.test(v), 'Введите сумму цифрами')
  .transform((v) => (v === '' ? null : Number(v)))
  .refine((v) => v === null || v <= 100_000_000, 'Слишком большая сумма')

export const listingSchema = z
  .object({
    title: z.string().trim().min(3, 'Не менее 3 символов').max(120, 'Не более 120 символов'),
    summary: z.string().trim().min(10, 'Не менее 10 символов').max(300, 'Не более 300 символов'),
    category: z.enum(PROJECT_LISTING_CATEGORIES, { message: 'Выберите категорию' }),
    description: z
      .string()
      .trim()
      .min(30, 'Опишите проект подробнее — не менее 30 символов')
      .max(10000, 'Не более 10 000 символов'),
    technologies: z.array(z.string()).max(30, 'Не более 30 технологий'),
    demo_url: optionalUrl,
    video_url: optionalUrl,
    price: money,
    currency: z.enum(['USD', 'EUR', 'KGS', 'KZT', 'RUB', 'UZS']),
    price_negotiable: z.boolean(),
    license: z.enum(['personal', 'commercial', 'extended', 'exclusive', 'open_source']),
    includes_source: z.boolean(),
    includes_design: z.boolean(),
    includes_docs: z.boolean(),
    includes_deploy: z.boolean(),
    support_days: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{1,3}$/.test(v), 'Введите число дней')
      .transform((v) => (v === '' ? 0 : Number(v)))
      .refine((v) => v <= 365, 'Не более 365 дней'),
    transfer_terms: optionalText(3000),
  })
  .refine((d) => d.license === 'open_source' || d.price !== null || d.price_negotiable, {
    path: ['price'],
    message: 'Укажите цену или отметьте «Цена договорная»',
  })

export type ListingFormInput = z.input<typeof listingSchema>
export type ListingFormOutput = z.output<typeof listingSchema>

export const contactSchema = z.object({
  body: z.string().trim().min(1, 'Напишите сообщение').max(2000, 'Не более 2000 символов'),
  offer: money,
})
export type ContactInput = z.input<typeof contactSchema>
export type ContactOutput = z.output<typeof contactSchema>
