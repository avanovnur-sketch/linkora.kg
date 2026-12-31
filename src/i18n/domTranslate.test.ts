import { beforeAll, describe, expect, it } from 'vitest'
import { loadLocalePack, translateString } from './domTranslate'

describe('перевод интерфейса (en)', () => {
  beforeAll(async () => {
    await loadLocalePack('en')
  })

  it('переводит точную фразу из словаря', () => {
    expect(translateString('Вакансии')).toBe('Jobs')
  })

  it('сохраняет пробелы по краям фрагмента', () => {
    expect(translateString(' Вакансии ')).toBe(' Jobs ')
  })

  it('переводит шаблон с подставленным числом', () => {
    expect(translateString('2 МБ')).toBe('2 MB')
  })

  it('переводит подставленное значение по словарю', () => {
    expect(translateString('Найдено 2 специалиста')).toBe('Found 2 specialists')
  })

  it('не трогает текст без кириллицы', () => {
    expect(translateString('React, TypeScript')).toBeNull()
  })

  it('не трогает русский текст пользователя, которого нет в словаре', () => {
    expect(translateString('Привет, как дела с проектом?')).toBeNull()
  })
})

describe('перевод интерфейса (ky)', () => {
  beforeAll(async () => {
    await loadLocalePack('ky')
  })

  it('переводит на кыргызский', () => {
    expect(translateString('Вакансии')).toBe('Вакансиялар')
  })
})
