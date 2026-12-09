import type { Enums, JobApplicationRow, JobRow } from './database'

/** Карточка компании в вакансиях (RPC company_card) */
export type JobCompany = {
  id: string
  name: string
  username: string | null
  avatar_url: string | null
  is_verified: boolean
  activity_type: Enums<'company_activity'> | null
}

/** Карточка вакансии в списках (RPC job_card) */
export type JobCard = {
  id: string
  title: string
  specialization: string | null
  employment_type: Enums<'employment_type'>
  experience_level: Enums<'experience_level'>
  work_format: JobRow['work_format']
  country: string | null
  city: string | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string
  skills: string[]
  status: Enums<'job_status'>
  published_at: string | null
  closed_at: string | null
  /** Оплачено закрепление: вакансия первой в каталоге */
  is_featured: boolean
  company: JobCompany
  is_favorite: boolean
  my_application_status: Enums<'application_status'> | null
}

/** Вакансия целиком (RPC get_job) */
export type JobDetail = JobCard & {
  description: string
  responsibilities: string | null
  requirements: string | null
  conditions: string | null
  applications_count: number | null
  company_about: {
    short_description: string | null
    website: string | null
    company_size: Enums<'company_size'> | null
  }
  is_owner: boolean
  can_apply: boolean
  my_application: {
    id: string
    status: Enums<'application_status'>
    created_at: string
    status_changed_at: string
    employer_message: string | null
    interview_at: string | null
    interview_details: string | null
  } | null
}

export type JobSearchResult = { total: number; items: JobCard[] }

/** Отклик кандидата (RPC get_my_applications) */
export type MyApplication = {
  id: string
  status: Enums<'application_status'>
  cover_letter: string | null
  contact: string | null
  employer_message: string | null
  interview_at: string | null
  interview_details: string | null
  status_changed_at: string
  created_at: string
  job: JobCard
}

/** Отклик в кабинете компании */
export type Candidate = JobApplicationRow & { job: Pick<JobRow, 'id' | 'title' | 'status'> }

export type JobFilters = {
  query: string
  specializations: string[]
  employment: Enums<'employment_type'>[]
  experience: Enums<'experience_level'>[]
  formats: string[]
  city: string
  salaryFrom: number | null
  currency: string
  skills: string[]
  sort: 'new' | 'salary'
}

export const EMPTY_JOB_FILTERS: JobFilters = {
  query: '',
  specializations: [],
  employment: [],
  experience: [],
  formats: [],
  city: '',
  salaryFrom: null,
  currency: 'KGS',
  skills: [],
  sort: 'new',
}
