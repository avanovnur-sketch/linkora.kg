import { createContext, useContext } from 'react'
import type { DeveloperProfileRow, ProfileRow } from '@/types/database'

export type WizardMode = 'onboarding' | 'edit'

export type StepContext = {
  mode: WizardMode
  step: number
  totalSteps: number
  userId: string
  profile: ProfileRow
  dev: DeveloperProfileRow
  /** Перечитать developer_profiles и profiles */
  reload: () => Promise<void>
  /** Отметить шаг пройденным; andNext — перейти к следующему */
  complete: (andNext: boolean) => Promise<void>
  goTo: (step: number) => void
}

export const DevWizardContext = createContext<StepContext | null>(null)

export function useStep() {
  const ctx = useContext(DevWizardContext)
  if (!ctx) throw new Error('useStep вне DevWizardContext')
  return ctx
}
