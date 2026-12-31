import { describe, expect, it } from 'vitest'
import { ROUTES, safeInternalPath } from './routes'

describe('safeInternalPath — защита от open redirect', () => {
  it('пропускает внутренний путь', () => {
    expect(safeInternalPath('/jobs?x=1')).toBe('/jobs?x=1')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', ''])(
    'отбрасывает %s',
    (path) => {
      expect(safeInternalPath(path)).toBe(ROUTES.dashboard)
    },
  )

  it('отбрасывает null и берёт запасной путь', () => {
    expect(safeInternalPath(null, '/login')).toBe('/login')
  })
})

describe('ROUTES — экранирование параметров', () => {
  it('кодирует опасные символы в id', () => {
    expect(ROUTES.jobDetail('a/../b?c')).toBe('/jobs/a%2F..%2Fb%3Fc')
  })
})
