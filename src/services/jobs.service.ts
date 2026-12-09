import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, JobRow } from '@/types/database'
import type { Candidate, JobDetail, JobFilters, JobSearchResult, MyApplication } from '@/types/jobs'

type JobInsert = Database['public']['Tables']['jobs']['Insert']
type JobUpdate = Database['public']['Tables']['jobs']['Update']

/** Поля вакансии, которые редактирует компания */
export type JobInput = Pick<
  JobInsert,
  | 'title'
  | 'description'
  | 'responsibilities'
  | 'requirements'
  | 'conditions'
  | 'specialization'
  | 'employment_type'
  | 'experience_level'
  | 'work_format'
  | 'country'
  | 'city'
  | 'salary_min'
  | 'salary_max'
  | 'salary_currency'
  | 'skills'
  | 'status'
>

export const JOBS_PAGE_SIZE = 20

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

const nonEmpty = <T>(list: T[]) => (list.length ? list : undefined)

export const jobsService = {
  // --- Каталог ---------------------------------------------------------------
  search(filters: Partial<JobFilters> & { favoritesOnly?: boolean; companyUsername?: string }, offset = 0, limit = JOBS_PAGE_SIZE) {
    const salary = filters.salaryFrom != null && filters.salaryFrom > 0 ? filters.salaryFrom : undefined
    return rpc<JobSearchResult>(
      supabase.rpc('search_jobs', {
        p_query: filters.query?.trim() || undefined,
        p_specializations: nonEmpty(filters.specializations ?? []),
        p_employment: nonEmpty(filters.employment ?? []),
        p_experience: nonEmpty(filters.experience ?? []),
        p_formats: nonEmpty(filters.formats ?? []),
        p_city: filters.city?.trim() || undefined,
        p_salary_from: salary,
        p_currency: salary ? filters.currency : undefined,
        p_skills: nonEmpty(filters.skills ?? []),
        p_company_username: filters.companyUsername,
        p_favorites_only: filters.favoritesOnly || undefined,
        p_sort: filters.sort ?? 'new',
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },

  async get(id: string): Promise<JobDetail | null> {
    return rpc<JobDetail | null>(supabase.rpc('get_job', { p_job_id: id }))
  },

  // --- Избранное -------------------------------------------------------------
  async setFavorite(userId: string, jobId: string, favorite: boolean) {
    if (favorite) {
      const { error } = await supabase.from('job_favorites').insert({ user_id: userId, job_id: jobId })
      // Уже в избранном — это не ошибка
      if (error && !/duplicate key/i.test(error.message)) throw new AppError(getErrorMessage(error))
    } else {
      unwrap(await supabase.from('job_favorites').delete().eq('user_id', userId).eq('job_id', jobId))
    }
  },

  // --- Отклики кандидата -----------------------------------------------------
  async apply(jobId: string, coverLetter: string, contact: string) {
    return rpc<string>(
      supabase.rpc('apply_to_job', {
        p_job_id: jobId,
        p_cover_letter: coverLetter.trim() || undefined,
        p_contact: contact.trim() || undefined,
      }),
    )
  },

  async withdraw(applicationId: string) {
    await rpc<null>(supabase.rpc('withdraw_application', { p_application_id: applicationId }))
  },

  async myApplications(): Promise<MyApplication[]> {
    return (await rpc<MyApplication[] | null>(supabase.rpc('get_my_applications'))) ?? []
  },

  // --- Вакансии компании ------------------------------------------------------
  async listMine(userId: string): Promise<JobRow[]> {
    const rows = unwrap(
      await supabase
        .from('jobs')
        .select(
          'id, company_id, title, description, responsibilities, requirements, conditions, specialization, employment_type, experience_level, work_format, country, city, salary_min, salary_max, salary_currency, skills, status, published_at, closed_at, applications_count, expires_at, bumped_at, featured_until, created_at, updated_at',
        )
        .eq('company_id', userId)
        .order('created_at', { ascending: false }),
    )
    return (rows ?? []) as JobRow[]
  },

  async getMine(id: string): Promise<JobRow | null> {
    const row = unwrap(
      await supabase
        .from('jobs')
        .select(
          'id, company_id, title, description, responsibilities, requirements, conditions, specialization, employment_type, experience_level, work_format, country, city, salary_min, salary_max, salary_currency, skills, status, published_at, closed_at, applications_count, expires_at, bumped_at, featured_until, created_at, updated_at',
        )
        .eq('id', id)
        .maybeSingle(),
    )
    return (row as JobRow | null) ?? null
  },

  async create(userId: string, input: JobInput): Promise<JobRow> {
    const row = unwrap(await supabase.from('jobs').insert({ ...input, company_id: userId }).select('id, status').single())
    return row as unknown as JobRow
  },

  async update(id: string, patch: JobUpdate) {
    unwrap(await supabase.from('jobs').update(patch).eq('id', id).select('id').single())
  },

  async setStatus(id: string, status: Enums<'job_status'>) {
    return jobsService.update(id, { status })
  },

  /** Продлить на 30 дней (когда до закрытия осталось 25 дней или меньше). Возвращает новый срок. */
  async extend(id: string) {
    return rpc<string>(supabase.rpc('extend_job', { p_job_id: id }))
  },

  /** Поднять наверх каталога — раз в сутки */
  async bump(id: string) {
    return rpc<string>(supabase.rpc('bump_job', { p_job_id: id }))
  },

  async remove(id: string) {
    const { data, error } = await supabase.from('jobs').delete().eq('id', id).select('id')
    if (error) throw new AppError(getErrorMessage(error))
    // RLS не даёт удалить вакансию с откликами — тогда ничего не удаляется
    if (!data?.length) throw new AppError('Вакансию с откликами нельзя удалить — её можно закрыть.')
  },

  // --- Кандидаты (для компании) -----------------------------------------------
  async candidates(): Promise<Candidate[]> {
    const rows = unwrap(
      await supabase
        .from('job_applications')
        .select('*, job:jobs!inner(id, title, status)')
        .order('created_at', { ascending: false }),
    )
    return (rows ?? []) as unknown as Candidate[]
  },

  async setApplicationStatus(
    applicationId: string,
    status: Enums<'application_status'>,
    extra: { message?: string; interviewAt?: string; interviewDetails?: string } = {},
  ) {
    await rpc<null>(
      supabase.rpc('set_application_status', {
        p_application_id: applicationId,
        p_status: status,
        p_message: extra.message?.trim() || undefined,
        p_interview_at: extra.interviewAt || undefined,
        p_interview_details: extra.interviewDetails?.trim() || undefined,
      }),
    )
  },
}
