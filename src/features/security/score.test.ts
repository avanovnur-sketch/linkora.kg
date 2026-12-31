import { describe, expect, it } from 'vitest'
import { describeDevice, securityScore } from './score'

describe('securityScore', () => {
  it('пустой аккаунт — низкий уровень', () => {
    const r = securityScore({ emailConfirmed: false, hasPassword: false, mfaEnabled: false, oauthLinked: false })
    expect(r.score).toBe(0)
    expect(r.level).toBe('low')
  })
  it('без 2FA высокий уровень недостижим', () => {
    const r = securityScore({ emailConfirmed: true, hasPassword: true, mfaEnabled: false, oauthLinked: true })
    expect(r.score).toBe(55)
    expect(r.level).toBe('medium')
  })
  it('всё включено — 100', () => {
    const r = securityScore({ emailConfirmed: true, hasPassword: true, mfaEnabled: true, oauthLinked: true })
    expect(r.score).toBe(100)
    expect(r.level).toBe('high')
    expect(r.checks.every((c) => c.done)).toBe(true)
  })
})

describe('describeDevice', () => {
  it('распознаёт браузер и систему', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe('Chrome, Windows')
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1')).toBe('Safari, iOS')
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge, Windows')
  })
  it('пустое значение', () => {
    expect(describeDevice(null)).toBe('Неизвестное устройство')
  })
})
