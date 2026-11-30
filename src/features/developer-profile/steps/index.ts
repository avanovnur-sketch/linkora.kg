import type { ComponentType } from 'react'
import { AchievementsStep } from './AchievementsStep'
import { EducationStep } from './EducationStep'
import { ExperienceStep } from './ExperienceStep'
import { FinishStep } from './FinishStep'
import { LinksStep } from './LinksStep'
import { PersonalStep } from './PersonalStep'
import { PortfolioStep } from './PortfolioStep'
import { PreferencesStep } from './PreferencesStep'
import { SkillsStep } from './SkillsStep'
import { SpecializationStep } from './SpecializationStep'

export const STEP_COMPONENTS: ComponentType[] = [
  PersonalStep,
  SpecializationStep,
  SkillsStep,
  EducationStep,
  ExperienceStep,
  PortfolioStep,
  AchievementsStep,
  PreferencesStep,
  LinksStep,
  FinishStep,
]

export const TOTAL_STEPS = STEP_COMPONENTS.length
