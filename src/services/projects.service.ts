import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, ProjectListingRow } from '@/types/database'
import type { InquirySummary, InquiryThread, ProjectDetail, ProjectFilters, ProjectSearchResult } from '@/types/projects'

type ListingInsert = Database['public']['Tables']['project_listings']['Insert']
type ListingUpdate = Database['public']['Tables']['project_listings']['Update']

/** Поля проекта, которые редактирует продавец */
export type ListingInput = Omit<ListingInsert, 'id' | 'seller_id' | 'published_at' | 'search' | 'created_at' | 'updated_at'>

export const PROJECTS_PAGE_SIZE = 24

const LISTING_COLUMNS =
  'id, seller_id, portfolio_project_id, title, summary, description, category, technologies, screenshots, demo_url, video_url, price, currency, price_negotiable, license, includes_source, includes_design, includes_docs, includes_deploy, support_days, transfer_terms, status, published_at, created_at, updated_at'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

const nonEmpty = <T>(list: T[]) => (list.length ? list : undefined)

export const projectsService = {
  // --- Каталог ---------------------------------------------------------------
  search(
    filters: Partial<ProjectFilters> & { favoritesOnly?: boolean; sellerUsername?: string },
    offset = 0,
    limit = PROJECTS_PAGE_SIZE,
  ) {
    const priceMax = filters.priceMax != null && filters.priceMax >= 0 ? filters.priceMax : undefined
    return rpc<ProjectSearchResult>(
      supabase.rpc('search_projects', {
        p_query: filters.query?.trim() || undefined,
        p_categories: nonEmpty(filters.categories ?? []),
        p_technologies: nonEmpty(filters.technologies ?? []),
        p_licenses: nonEmpty(filters.licenses ?? []),
        p_price_max: priceMax,
        p_currency: priceMax != null ? filters.currency : undefined,
        p_seller_username: filters.sellerUsername,
        p_favorites_only: filters.favoritesOnly || undefined,
        p_sort: filters.sort ?? 'new',
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },

  get(id: string) {
    return rpc<ProjectDetail | null>(supabase.rpc('get_project', { p_listing_id: id }))
  },

  async setFavorite(userId: string, listingId: string, favorite: boolean) {
    if (favorite) {
      const { error } = await supabase.from('project_favorites').insert({ user_id: userId, listing_id: listingId })
      if (error && !/duplicate key/i.test(error.message)) throw new AppError(getErrorMessage(error))
    } else {
      unwrap(await supabase.from('project_favorites').delete().eq('user_id', userId).eq('listing_id', listingId))
    }
  },

  // --- Проекты продавца --------------------------------------------------------
  async listMine(userId: string): Promise<ProjectListingRow[]> {
    const rows = unwrap(
      await supabase.from('project_listings').select(LISTING_COLUMNS).eq('seller_id', userId).order('created_at', { ascending: false }),
    )
    return (rows ?? []) as ProjectListingRow[]
  },

  async getMine(id: string): Promise<ProjectListingRow | null> {
    const row = unwrap(await supabase.from('project_listings').select(LISTING_COLUMNS).eq('id', id).maybeSingle())
    return (row as ProjectListingRow | null) ?? null
  },

  async create(userId: string, input: ListingInput): Promise<{ id: string }> {
    const row = unwrap(await supabase.from('project_listings').insert({ ...input, seller_id: userId }).select('id').single())
    return row as { id: string }
  },

  async update(id: string, patch: ListingUpdate) {
    unwrap(await supabase.from('project_listings').update(patch).eq('id', id).select('id').single())
  },

  setStatus(id: string, status: Enums<'listing_status'>) {
    return projectsService.update(id, { status })
  },

  async remove(id: string) {
    const { data, error } = await supabase.from('project_listings').delete().eq('id', id).select('id')
    if (error) throw new AppError(getErrorMessage(error))
    if (!data?.length) throw new AppError('По проекту уже есть переписка — его можно снять с продажи, но не удалить.')
  },

  // --- Переписка -----------------------------------------------------------------
  contactSeller(listingId: string, body: string, offerPrice: number | null) {
    return rpc<string>(
      supabase.rpc('contact_seller', { p_listing_id: listingId, p_body: body.trim(), p_offer_price: offerPrice ?? undefined }),
    )
  },

  async sendMessage(inquiryId: string, body: string, offerPrice: number | null) {
    await rpc<string>(
      supabase.rpc('send_inquiry_message', { p_inquiry_id: inquiryId, p_body: body.trim(), p_offer_price: offerPrice ?? undefined }),
    )
  },

  async myInquiries(): Promise<InquirySummary[]> {
    return (await rpc<InquirySummary[] | null>(supabase.rpc('get_my_inquiries'))) ?? []
  },

  openInquiry(id: string) {
    return rpc<InquiryThread | null>(supabase.rpc('open_inquiry', { p_inquiry_id: id }))
  },
}
