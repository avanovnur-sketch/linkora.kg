import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { CourseLessonRow, CourseModuleRow, CourseRow, Database, Enums, Json } from '@/types/database'
import type {
  Certificate,
  CompletionResult,
  CourseDetail,
  CourseFilters,
  CourseSearchResult,
  CourseStudents,
  LearningItem,
  LessonView,
  QuizResult,
  TeachingCourse,
} from '@/types/courses'

type CourseInsert = Database['public']['Tables']['courses']['Insert']
type CourseUpdate = Database['public']['Tables']['courses']['Update']
type LessonInsert = Database['public']['Tables']['course_lessons']['Insert']

/** Поля курса, которые редактирует автор */
export type CourseInput = Omit<CourseInsert, 'id' | 'author_id' | 'published_at' | 'search' | 'created_at' | 'updated_at'>
/** Поля урока, которые редактирует автор */
export type LessonInput = Omit<LessonInsert, 'id' | 'course_id' | 'created_at' | 'updated_at'>

export const COURSES_PAGE_SIZE = 24

const COURSE_COLUMNS =
  'id, author_id, title, summary, description, direction, level, format, city, schedule, language, cover_url, what_you_learn, requirements, duration_hours, price, currency, status, published_at, created_at, updated_at'
const LESSON_COLUMNS =
  'id, course_id, module_id, position, title, kind, content, video_url, duration_minutes, is_preview, quiz, created_at, updated_at'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

export type Curriculum = { modules: CourseModuleRow[]; lessons: CourseLessonRow[] }

/** Курсы: каталог, запись, прохождение, проверка работ, сертификаты */
export const coursesService = {
  // --- Каталог и курс ---------------------------------------------------------
  search(filters: Partial<CourseFilters> & { authorUsername?: string }, offset = 0, limit = COURSES_PAGE_SIZE) {
    return rpc<CourseSearchResult>(
      supabase.rpc('search_courses', {
        p_query: filters.query?.trim() || undefined,
        p_directions: filters.directions?.length ? filters.directions : undefined,
        p_levels: filters.levels?.length ? filters.levels : undefined,
        p_formats: filters.formats?.length ? filters.formats : undefined,
        p_free_only: filters.freeOnly || undefined,
        p_author_username: filters.authorUsername,
        p_sort: filters.sort ?? 'new',
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },

  get(id: string) {
    return rpc<CourseDetail | null>(supabase.rpc('get_course', { p_course_id: id }))
  },

  // --- Запись -------------------------------------------------------------------
  enroll(courseId: string, message?: string) {
    return rpc<'active' | 'pending'>(
      supabase.rpc('enroll_course', { p_course_id: courseId, p_message: message?.trim() || undefined }),
    )
  },

  async cancelEnrollment(courseId: string) {
    await rpc(supabase.rpc('cancel_enrollment', { p_course_id: courseId }))
  },

  async decideEnrollment(enrollmentId: string, approve: boolean, note?: string) {
    await rpc(
      supabase.rpc('decide_enrollment', { p_enrollment_id: enrollmentId, p_approve: approve, p_note: note?.trim() || undefined }),
    )
  },

  // --- Прохождение ----------------------------------------------------------------
  lesson(id: string) {
    return rpc<LessonView | null>(supabase.rpc('get_lesson', { p_lesson_id: id }))
  },

  completeLesson(id: string) {
    return rpc<CompletionResult>(supabase.rpc('complete_lesson', { p_lesson_id: id }))
  },

  submitQuiz(id: string, answers: number[][]) {
    return rpc<QuizResult>(supabase.rpc('submit_quiz', { p_lesson_id: id, p_answers: answers as Json }))
  },

  async submitAssignment(id: string, body: string, link: string) {
    await rpc(
      supabase.rpc('submit_assignment', {
        p_lesson_id: id,
        p_body: body.trim() || undefined,
        p_link: link.trim() || undefined,
      }),
    )
  },

  async reviewSubmission(id: string, accept: boolean, feedback?: string) {
    await rpc(
      supabase.rpc('review_submission', { p_submission_id: id, p_accept: accept, p_feedback: feedback?.trim() || undefined }),
    )
  },

  // --- Кабинеты --------------------------------------------------------------------
  async myLearning(): Promise<LearningItem[]> {
    return (await rpc<LearningItem[] | null>(supabase.rpc('get_my_learning'))) ?? []
  },

  async teaching(): Promise<TeachingCourse[]> {
    return (await rpc<TeachingCourse[] | null>(supabase.rpc('get_teaching_courses'))) ?? []
  },

  students(courseId: string) {
    return rpc<CourseStudents | null>(supabase.rpc('get_course_students', { p_course_id: courseId }))
  },

  certificate(number: string) {
    return rpc<Certificate | null>(supabase.rpc('get_certificate', { p_number: number }))
  },

  // --- Редактор курса (автор) -----------------------------------------------------------
  async getMine(id: string): Promise<CourseRow | null> {
    const row = unwrap(await supabase.from('courses').select(COURSE_COLUMNS).eq('id', id).maybeSingle())
    return (row as CourseRow | null) ?? null
  },

  async create(userId: string, input: CourseInput): Promise<{ id: string }> {
    const row = unwrap(await supabase.from('courses').insert({ ...input, author_id: userId }).select('id').single())
    return row as { id: string }
  },

  async update(id: string, patch: CourseUpdate) {
    unwrap(await supabase.from('courses').update(patch).eq('id', id).select('id').single())
  },

  setStatus(id: string, status: Enums<'listing_status'>) {
    return coursesService.update(id, { status })
  },

  async remove(id: string) {
    const { data, error } = await supabase.from('courses').delete().eq('id', id).select('id')
    if (error) throw new AppError(getErrorMessage(error))
    if (!data?.length) throw new AppError('На курсе уже есть студенты — его можно снять с публикации, но не удалить.')
  },

  async curriculum(courseId: string): Promise<Curriculum> {
    const [modules, lessons] = await Promise.all([
      supabase.from('course_modules').select('id, course_id, position, title, created_at').eq('course_id', courseId).order('position').order('created_at'),
      supabase.from('course_lessons').select(LESSON_COLUMNS).eq('course_id', courseId).order('position').order('created_at'),
    ])
    return {
      modules: (unwrap(modules) ?? []) as CourseModuleRow[],
      lessons: (unwrap(lessons) ?? []) as CourseLessonRow[],
    }
  },

  async addModule(courseId: string, title: string, position: number) {
    unwrap(await supabase.from('course_modules').insert({ course_id: courseId, title: title.trim(), position }).select('id').single())
  },

  async renameModule(id: string, title: string) {
    unwrap(await supabase.from('course_modules').update({ title: title.trim() }).eq('id', id).select('id').single())
  },

  async removeModule(id: string) {
    unwrap(await supabase.from('course_modules').delete().eq('id', id))
  },

  /** Сохраняет порядок: позиция = индекс в массиве */
  async reorderModules(ids: string[]) {
    for (const [position, id] of ids.entries()) {
      unwrap(await supabase.from('course_modules').update({ position }).eq('id', id))
    }
  },

  async reorderLessons(ids: string[]) {
    for (const [position, id] of ids.entries()) {
      unwrap(await supabase.from('course_lessons').update({ position }).eq('id', id))
    }
  },

  async saveLesson(courseId: string, id: string | null, input: LessonInput) {
    if (id) unwrap(await supabase.from('course_lessons').update(input).eq('id', id).select('id').single())
    else unwrap(await supabase.from('course_lessons').insert({ ...input, course_id: courseId }).select('id').single())
  },

  async removeLesson(id: string) {
    unwrap(await supabase.from('course_lessons').delete().eq('id', id))
  },
}
