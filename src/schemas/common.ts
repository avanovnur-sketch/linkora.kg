import { z } from 'zod'

/** Необязательный текст: пустая строка превращается в null */
export const optionalText = (max: number, msg?: string) =>
  z
    .string()
    .trim()
    .max(max, msg ?? `Не более ${max} символов`)
    .transform((v) => (v === '' ? null : v))

export const requiredText = (max: number, msg = 'Обязательное поле') =>
  z.string().trim().min(1, msg).max(max, `Не более ${max} символов`)

export const optionalUrl = z
  .string()
  .trim()
  .max(500, 'Слишком длинная ссылка')
  .refine((v) => v === '' || /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(v), 'Введите ссылку, начинающуюся с https://')
  .transform((v) => (v === '' ? null : v))

/** Дата из <input type="date"> (YYYY-MM-DD) или пусто */
export const optionalDate = z
  .string()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Некорректная дата')
  .transform((v) => (v === '' ? null : v))

export const requiredDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату')

export const telegramUsername = z
  .string()
  .trim()
  .refine((v) => v === '' || /^@?[A-Za-z0-9_]{5,32}$/.test(v), 'Username Telegram: 5–32 символа, латиница, цифры и _')
  .transform((v) => (v === '' ? null : v.startsWith('@') ? v : `@${v}`))

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, 'Username: 3–30 символов — латинские буквы, цифры и _')
