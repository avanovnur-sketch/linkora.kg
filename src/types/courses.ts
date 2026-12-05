import type { Enums, LessonKind } from './database'
import type { UserCard } from './projects'

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'
export type CourseFormat = 'online' | 'offline' | 'hybrid'
export type EnrollmentStatus = 'pending' | 'active' | 'rejected'
export type MyCourseStatus = EnrollmentStatus | 'completed'

export type CourseProgress = { done: number; total: number; percent: number }

/** Карточка курса в каталоге (RPC course_card) */
export type CourseCard = {
  id: string
  title: string
  summary: string
  direction: string
  level: CourseLevel
  format: CourseFormat
  city: string | null
  language: string
  cover: string | null
  price: number
  currency: string
  duration_hours: number | null
  status: Enums<'listing_status'>
  published_at: string | null
  lessons_count: number
  students_count: number
  author: UserCard
  my_status: MyCourseStatus | null
}

export type OutlineLesson = {
  id: string
  title: string
  kind: LessonKind
  is_preview: boolean
  duration_minutes: number | null
  completed: boolean
}

export type OutlineModule = { id: string; title: string; position: number; lessons: OutlineLesson[] }

export type CourseEnrollment = {
  id: string
  status: EnrollmentStatus
  message: string | null
  teacher_note: string | null
  created_at: string
  completed_at: string | null
  certificate_number: string | null
  last_lesson_id: string | null
  progress: CourseProgress
}

/** Курс целиком (RPC get_course) */
export type CourseDetail = CourseCard & {
  description: string
  what_you_learn: string[]
  requirements: string | null
  schedule: string | null
  is_owner: boolean
  enrollment: CourseEnrollment | null
  can_enroll: boolean
  pending_count: number | null
  modules: OutlineModule[]
}

export type CourseSearchResult = { total: number; items: CourseCard[] }

/** Вопрос теста для студента — без правильных ответов */
export type PlayerQuestion = { q: string; options: string[]; multiple: boolean }

export type Submission = {
  id: string
  status: 'submitted' | 'accepted' | 'needs_work'
  body: string | null
  link: string | null
  feedback: string | null
  reviewed_at: string | null
  updated_at: string
}

/** Урок в плеере (RPC get_lesson). Если locked — содержимого нет. */
export type LessonView = {
  id: string
  title: string
  kind: LessonKind
  module_id: string
  is_preview: boolean
  duration_minutes: number | null
  prev_id: string | null
  next_id: string | null
  locked: boolean
  course: {
    id: string
    title: string
    status: Enums<'listing_status'>
    price: number
    currency: string
    is_owner: boolean
  }
  enrollment: { status: EnrollmentStatus; completed_at: string | null; certificate_number: string | null } | null
  progress: CourseProgress | null
  outline: OutlineModule[]
  content?: string | null
  video_url?: string | null
  quiz?: PlayerQuestion[] | null
  my_progress?: { completed_at: string | null; quiz_score: number | null; attempts: number } | null
  submission?: Submission | null
}

export type CompletionResult = {
  course_completed: boolean
  certificate_number: string | null
  progress: CourseProgress
}

export type QuizResult = CompletionResult & {
  score: number
  passed: boolean
  correct: number
  total: number
  results: boolean[]
}

/** Курс в кабинете студента (RPC get_my_learning) */
export type LearningItem = {
  enrollment_id: string
  status: EnrollmentStatus
  teacher_note: string | null
  created_at: string
  decided_at: string | null
  completed_at: string | null
  certificate_number: string | null
  last_lesson_id: string | null
  next_lesson_id: string | null
  progress: CourseProgress
  course: CourseCard
}

/** Курс в кабинете преподавателя (RPC get_teaching_courses) */
export type TeachingCourse = CourseCard & {
  updated_at: string
  modules_count: number
  pending_count: number
  completed_count: number
  submissions_count: number
}

export type StudentEnrollment = {
  id: string
  status: EnrollmentStatus
  message: string | null
  teacher_note: string | null
  created_at: string
  decided_at: string | null
  completed_at: string | null
  certificate_number: string | null
  progress: CourseProgress
  student: UserCard
}

export type StudentSubmission = Submission & {
  created_at: string
  lesson: { id: string; title: string }
  student: UserCard
}

/** Студенты и работы курса (RPC get_course_students) */
export type CourseStudents = {
  course: { id: string; title: string; status: Enums<'listing_status'>; price: number; currency: string }
  enrollments: StudentEnrollment[]
  submissions: StudentSubmission[]
}

/** Сертификат (RPC get_certificate) */
export type Certificate = {
  number: string
  issued_at: string
  student: Omit<UserCard, 'headline'>
  course: {
    id: string
    title: string
    direction: string
    level: CourseLevel
    duration_hours: number | null
    lessons_count: number
  }
  author: UserCard
}

export type CourseFilters = {
  query: string
  directions: string[]
  levels: CourseLevel[]
  formats: CourseFormat[]
  freeOnly: boolean
  sort: 'new' | 'popular' | 'price_asc'
}

export const EMPTY_COURSE_FILTERS: CourseFilters = {
  query: '',
  directions: [],
  levels: [],
  formats: [],
  freeOnly: false,
  sort: 'new',
}
