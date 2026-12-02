import type { BaseSyntheticEvent } from 'react'

/** Определяет, какая кнопка отправила форму (Сохранить / Сохранить и далее) */
export function submitterWantsNext(e?: BaseSyntheticEvent): boolean {
  const native = e?.nativeEvent as SubmitEvent | undefined
  const btn = native?.submitter as HTMLElement | null | undefined
  return btn?.dataset.next === 'true'
}
