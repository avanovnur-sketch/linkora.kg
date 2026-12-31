export type SecurityFacts = {
  emailConfirmed: boolean
  hasPassword: boolean
  mfaEnabled: boolean
  /** Подключён вход через Google или GitHub */
  oauthLinked: boolean
}

export type SecurityCheck = { id: keyof SecurityFacts; label: string; done: boolean; points: number }

const CHECKS: { id: keyof SecurityFacts; label: string; points: number }[] = [
  { id: 'emailConfirmed', label: 'Email подтверждён', points: 25 },
  { id: 'hasPassword', label: 'Задан пароль', points: 20 },
  { id: 'mfaEnabled', label: 'Включена двухфакторная защита', points: 45 },
  { id: 'oauthLinked', label: 'Подключён запасной способ входа', points: 10 },
]

/** Оценка защищённости аккаунта от 0 до 100 и список того, что ещё можно сделать */
export function securityScore(facts: SecurityFacts): { score: number; checks: SecurityCheck[]; level: 'low' | 'medium' | 'high' } {
  const checks = CHECKS.map((c) => ({ ...c, done: facts[c.id] }))
  const score = checks.reduce((sum, c) => sum + (c.done ? c.points : 0), 0)
  const level = score >= 90 ? 'high' : score >= 45 ? 'medium' : 'low'
  return { score, checks, level }
}

/** Короткое название устройства из User-Agent: «Chrome, Windows» */
export function describeDevice(ua: string | null | undefined): string {
  if (!ua) return 'Неизвестное устройство'
  const browser =
    /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /YaBrowser/.test(ua) ? 'Яндекс Браузер'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari'
    : null
  const os =
    /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux'
    : null
  const parts = [browser, os].filter(Boolean)
  return parts.length ? parts.join(', ') : 'Другое устройство'
}
