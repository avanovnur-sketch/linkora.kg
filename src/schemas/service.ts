import { z } from 'zod'
import { CURRENCIES } from '@/constants/options'
import { SERVICE_CATEGORIES } from '@/constants/services'
import { optionalText } from './common'

/** Целое число из текстового поля в заданных пределах */
const intField = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s ]/g, ''))
    .refine((v) => /^\d{1,9}$/.test(v), message)
    .transform(Number)
    .refine((v) => v >= min && v <= max, message)

export const offerSchema = z.object({
  kind: z.enum(['service', 'product']),
  title: z.string().trim().min(3, 'Не менее 3 символов').max(120, 'Не более 120 символов'),
  summary: z.string().trim().min(10, 'Не менее 10 символов').max(300, 'Не более 300 символов'),
  category: z.enum(SERVICE_CATEGORIES, { message: 'Выберите категорию' }),
  description: z
    .string()
    .trim()
    .min(30, 'Опишите подробнее — не менее 30 символов')
    .max(10000, 'Не более 10 000 символов'),
  tags: z.array(z.string()).max(20, 'Не более 20 меток'),
  price: intField(0, 100_000_000, 'Введите цену цифрами, до 100 000 000'),
  currency: z.enum(CURRENCIES),
  price_type: z.enum(['fixed', 'from', 'hourly']),
  delivery_days: intField(0, 365, 'От 0 до 365 дней'),
  revisions: intField(0, 20, 'От 0 до 20'),
  requirements_hint: optionalText(1000),
})

export type OfferFormInput = z.input<typeof offerSchema>
export type OfferFormOutput = z.output<typeof offerSchema>
