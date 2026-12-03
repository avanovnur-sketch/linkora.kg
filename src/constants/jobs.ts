import type { Enums } from '@/types/database'

export const EMPLOYMENT_TYPES: Enums<'employment_type'>[] = ['full_time', 'part_time', 'contract', 'internship', 'freelance']
export const EXPERIENCE_LEVELS: Enums<'experience_level'>[] = ['no_experience', 'junior', 'middle', 'senior', 'lead']

export const EMPLOYMENT_LABELS: Record<Enums<'employment_type'>, string> = {
  full_time: 'Полная занятость',
  part_time: 'Частичная занятость',
  contract: 'Проектная работа',
  internship: 'Стажировка',
  freelance: 'Фриланс',
}

export const EXPERIENCE_LABELS: Record<Enums<'experience_level'>, string> = {
  no_experience: 'Без опыта',
  junior: 'Junior',
  middle: 'Middle',
  senior: 'Senior',
  lead: 'Lead',
}

export const JOB_STATUS_LABELS: Record<Enums<'job_status'>, string> = {
  draft: 'Черновик',
  published: 'Опубликована',
  closed: 'Закрыта',
}

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger'

export const JOB_STATUS_TONES: Record<Enums<'job_status'>, Tone> = {
  draft: 'neutral',
  published: 'success',
  closed: 'warning',
}

export const APPLICATION_STATUSES: Enums<'application_status'>[] = [
  'new', 'viewed', 'interview', 'offer', 'hired', 'rejected', 'withdrawn',
]

/** Статусы, которые компания ставит вручную */
export const EMPLOYER_STATUSES: Enums<'application_status'>[] = ['viewed', 'interview', 'offer', 'hired', 'rejected']

export const APPLICATION_STATUS_LABELS: Record<Enums<'application_status'>, string> = {
  new: 'Новый',
  viewed: 'Просмотрен',
  interview: 'Собеседование',
  offer: 'Предложение',
  hired: 'Принят',
  rejected: 'Отказ',
  withdrawn: 'Отозван',
}

/** Как статус выглядит для самого кандидата */
export const APPLICATION_STATUS_FOR_APPLICANT: Record<Enums<'application_status'>, string> = {
  new: 'Отправлен',
  viewed: 'Просмотрен компанией',
  interview: 'Приглашение на собеседование',
  offer: 'Вам сделали предложение',
  hired: 'Вас приняли',
  rejected: 'Отказ',
  withdrawn: 'Вы отозвали отклик',
}

export const APPLICATION_STATUS_TONES: Record<Enums<'application_status'>, Tone> = {
  new: 'primary',
  viewed: 'neutral',
  interview: 'warning',
  offer: 'success',
  hired: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
}
