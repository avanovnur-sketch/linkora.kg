import { z } from 'zod'

const email = z
  .string()
  .trim()
  .min(1, 'Введите email')
  .max(254, 'Слишком длинный email')
  .pipe(z.email('Введите корректный email'))

// Те же правила, что включены в Supabase (Auth → Password Requirements):
// строчная и заглавная латинская буква, цифра и спецсимвол из набора Supabase.
// Кириллицу Supabase за букву не считает, поэтому проверяем только a–z / A–Z.
const LOWER = /[a-z]/
const UPPER = /[A-Z]/
const DIGIT = /[0-9]/
const SPECIAL = /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/

export const passwordRules = [
  { key: 'length', test: (p: string) => p.length >= 8 },
  { key: 'lower', test: (p: string) => LOWER.test(p) },
  { key: 'upper', test: (p: string) => UPPER.test(p) },
  { key: 'digit', test: (p: string) => DIGIT.test(p) },
  { key: 'special', test: (p: string) => SPECIAL.test(p) },
] as const

export const passwordSchema = z
  .string()
  .min(8, 'Пароль должен содержать не менее 8 символов')
  .max(72, 'Пароль не должен превышать 72 символа')
  .refine((p) => LOWER.test(p), 'Добавьте строчную латинскую букву (a–z)')
  .refine((p) => UPPER.test(p), 'Добавьте заглавную латинскую букву (A–Z)')
  .refine((p) => DIGIT.test(p), 'Добавьте цифру')
  .refine((p) => SPECIAL.test(p), 'Добавьте спецсимвол, например ! @ # $ % & * ?')

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Введите ${label}`)
    .max(60, 'Не более 60 символов')
    .regex(/^[\p{L}\p{M}' -]+$/u, 'Только буквы, пробел, дефис и апостроф')

export const registerSchema = z
  .object({
    firstName: name('имя'),
    lastName: name('фамилию'),
    email,
    password: passwordSchema,
    passwordConfirm: z.string().min(1, 'Повторите пароль'),
    acceptTerms: z.boolean().refine((v) => v, 'Необходимо принять условия использования и политику конфиденциальности'),
  })
  .refine((d) => d.password === d.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Пароли не совпадают',
  })
export type RegisterValues = z.infer<typeof registerSchema>

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Введите пароль'),
})
export type LoginValues = z.infer<typeof loginSchema>

export const forgotPasswordSchema = z.object({ email })
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    passwordConfirm: z.string().min(1, 'Повторите пароль'),
  })
  .refine((d) => d.password === d.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Пароли не совпадают',
  })
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export const changeEmailSchema = z.object({ email })
export type ChangeEmailValues = z.infer<typeof changeEmailSchema>
