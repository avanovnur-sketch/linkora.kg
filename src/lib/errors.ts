/**
 * Превращает ошибки Supabase / сети в понятные русские сообщения.
 */
type MaybeError = { message?: string; code?: string; status?: number; name?: string } | null | undefined

const AUTH_MESSAGES: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'Неверный email или пароль.'],
  [/email not confirmed/i, 'Email ещё не подтверждён. Проверьте почту и перейдите по ссылке из письма.'],
  [/user already registered|already been registered/i, 'Пользователь с таким email уже зарегистрирован.'],
  [
    /password should (be at least|contain)|weak.?password|known to be weak/i,
    'Пароль слишком простой. Нужно минимум 8 символов: строчная и заглавная латинская буква, цифра и спецсимвол (например, !).',
  ],
  [/new password should be different/i, 'Новый пароль должен отличаться от текущего.'],
  [/rate limit|too many requests|security purposes/i, 'Слишком много попыток. Подождите немного и попробуйте снова.'],
  [/provider is not enabled|unsupported provider/i, 'Этот способ входа ещё не включён администратором платформы.'],
  [/manual linking is disabled/i, 'Привязка аккаунтов отключена в настройках Supabase (Manual linking).'],
  [/identity is already linked|already linked to another user/i, 'Этот аккаунт уже привязан к другому пользователю.'],
  [/single identity|at least 2 identities/i, 'Нельзя отключить единственный способ входа.'],
  [/token has expired|otp_expired|invalid.*(link|token)/i, 'Ссылка устарела или недействительна. Запросите новую.'],
  [/signups not allowed/i, 'Регистрация временно отключена.'],
  [/failed to fetch|network/i, 'Нет соединения с сервером. Проверьте интернет и попробуйте ещё раз.'],
  [/payload too large|exceeded the maximum allowed size/i, 'Файл слишком большой.'],
  [/mime type .* is not supported|invalid_mime_type/i, 'Недопустимый тип файла.'],
  [/duplicate key value.*username/i, 'Этот username уже занят.'],
  [/duplicate key value/i, 'Такая запись уже существует.'],
  [/violates check constraint/i, 'Данные не прошли проверку на сервере. Проверьте правильность заполнения.'],
  [/row-level security|permission denied/i, 'Недостаточно прав для этого действия.'],
]

export function getErrorMessage(error: unknown, fallback = 'Что-то пошло не так. Попробуйте ещё раз.'): string {
  if (!error) return fallback
  const e = error as MaybeError
  const message = typeof error === 'string' ? error : e?.message
  if (!message) return fallback
  for (const [re, text] of AUTH_MESSAGES) {
    if (re.test(message)) return text
  }
  // Сообщения из наших SQL-функций уже на русском
  if (/[а-яё]/i.test(message)) return message
  return fallback
}

export class AppError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AppError'
  }
}

/** Бросает понятную ошибку, если Supabase вернул error */
export function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw new AppError(getErrorMessage(result.error))
  return result.data
}
