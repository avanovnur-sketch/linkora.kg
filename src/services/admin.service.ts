import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type {
  AdminAction,
  AdminCompanyReview,
  AdminOverview,
  AdminReport,
  AdminUser,
  AdminVerification,
  MyVerification,
  Paged,
  ReportStatus,
  VerificationStatus,
} from '@/types/admin'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

export const ADMIN_PAGE = 30

/**
 * Админ-панель. Права проверяются в функциях базы:
 * модератор — обзор, жалобы, отзывы; администратор — всё.
 */
export const adminService = {
  overview: () => rpc<AdminOverview>(supabase.rpc('admin_overview')),

  reports: (status: ReportStatus, offset = 0) =>
    rpc<Paged<AdminReport>>(supabase.rpc('admin_list_reports', { p_status: status, p_limit: ADMIN_PAGE, p_offset: offset })),

  /** Возвращает, сколько жалоб на то же содержимое закрыто */
  resolveReport: (id: string, status: 'resolved' | 'dismissed', hide = false) =>
    rpc<number>(supabase.rpc('admin_resolve_report', { p_id: id, p_status: status, p_hide: hide })),

  restoreContent: async (type: string, id: string) => {
    await rpc<null>(supabase.rpc('admin_restore_content', { p_type: type, p_id: id }))
  },

  users: (search: string, type: 'developer' | 'company' | 'none' | null, offset = 0) =>
    rpc<Paged<AdminUser>>(
      supabase.rpc('admin_list_users', {
        p_search: search.trim() || undefined,
        p_type: type ?? undefined,
        p_limit: ADMIN_PAGE,
        p_offset: offset,
      }),
    ),

  setRole: async (userId: string, role: 'moderator' | 'admin', on: boolean) => {
    await rpc<null>(supabase.rpc('admin_set_role', { p_user_id: userId, p_role: role, p_on: on }))
  },

  verifications: (status: VerificationStatus, offset = 0) =>
    rpc<Paged<AdminVerification>>(supabase.rpc('admin_list_verifications', { p_status: status, p_limit: ADMIN_PAGE, p_offset: offset })),

  decideVerification: async (id: string, approve: boolean, note: string) => {
    await rpc<null>(supabase.rpc('admin_decide_verification', { p_id: id, p_approve: approve, p_note: note.trim() || undefined }))
  },

  setCompanyVerified: async (companyId: string, on: boolean) => {
    await rpc<null>(supabase.rpc('admin_set_company_verified', { p_company_id: companyId, p_on: on }))
  },

  companyReviews: (status: 'published' | 'hidden' | null, offset = 0) =>
    rpc<Paged<AdminCompanyReview>>(
      supabase.rpc('admin_list_company_reviews', { p_status: status ?? undefined, p_limit: ADMIN_PAGE, p_offset: offset }),
    ),

  moderateReview: async (id: string, status: 'published' | 'hidden') => {
    await rpc<null>(supabase.rpc('moderate_company_review', { p_id: id, p_status: status }))
  },

  actions: (offset = 0) => rpc<Paged<AdminAction>>(supabase.rpc('admin_list_actions', { p_limit: ADMIN_PAGE, p_offset: offset })),

  // --- Сторона компании --------------------------------------------------------
  myVerification: () => rpc<MyVerification>(supabase.rpc('get_my_verification_request')),

  requestVerification: (message: string, links: string[]) =>
    rpc<string>(
      supabase.rpc('request_company_verification', {
        p_message: message.trim(),
        p_links: links.map((l) => l.trim()).filter(Boolean),
      }),
    ),
}
