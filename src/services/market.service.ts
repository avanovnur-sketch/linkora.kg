import { AppError, getErrorMessage, unwrap } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Database, Enums, ServiceOfferRow } from '@/types/database'
import type {
  CartItem,
  OrderAction,
  OrderDetail,
  OrderSummary,
  ServiceDetail,
  ServiceFilters,
  ServiceSearchResult,
  ServiceSeller,
} from '@/types/services'

type OfferInsert = Database['public']['Tables']['service_offers']['Insert']
type OfferUpdate = Database['public']['Tables']['service_offers']['Update']

/** Поля услуги, которые редактирует продавец */
export type OfferInput = Omit<OfferInsert, 'id' | 'seller_id' | 'published_at' | 'search' | 'created_at' | 'updated_at'>

export const SERVICES_PAGE_SIZE = 24

const OFFER_COLUMNS =
  'id, seller_id, kind, title, summary, description, category, tags, images, price, currency, price_type, delivery_days, revisions, requirements_hint, status, published_at, created_at, updated_at'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

/** Услуги и цифровые товары: каталог, корзина, заказы, отзывы */
export const marketService = {
  // --- Каталог ---------------------------------------------------------------
  search(
    filters: Partial<ServiceFilters> & { favoritesOnly?: boolean; sellerUsername?: string },
    offset = 0,
    limit = SERVICES_PAGE_SIZE,
  ) {
    const priceMax = filters.priceMax != null && filters.priceMax >= 0 ? filters.priceMax : undefined
    return rpc<ServiceSearchResult>(
      supabase.rpc('search_services', {
        p_query: filters.query?.trim() || undefined,
        p_kind: filters.kind ?? undefined,
        p_categories: filters.categories?.length ? filters.categories : undefined,
        p_price_max: priceMax,
        p_currency: priceMax != null ? filters.currency : undefined,
        p_delivery_max: filters.deliveryMax ?? undefined,
        p_rating_min: filters.ratingMin ?? undefined,
        p_seller_username: filters.sellerUsername,
        p_favorites_only: filters.favoritesOnly || undefined,
        p_sort: filters.sort ?? 'new',
        p_limit: limit,
        p_offset: offset,
      }),
    )
  },

  get(id: string) {
    return rpc<ServiceDetail | null>(supabase.rpc('get_service', { p_offer_id: id }))
  },

  seller(username: string) {
    return rpc<ServiceSeller | null>(supabase.rpc('get_service_seller', { p_username: username }))
  },

  async setFavorite(userId: string, offerId: string, favorite: boolean) {
    if (favorite) {
      const { error } = await supabase.from('service_favorites').insert({ user_id: userId, offer_id: offerId })
      if (error && !/duplicate key/i.test(error.message)) throw new AppError(getErrorMessage(error))
    } else {
      unwrap(await supabase.from('service_favorites').delete().eq('user_id', userId).eq('offer_id', offerId))
    }
  },

  // --- Корзина ------------------------------------------------------------------
  async cart(): Promise<CartItem[]> {
    return (await rpc<CartItem[] | null>(supabase.rpc('get_cart'))) ?? []
  },

  async addToCart(userId: string, offerId: string) {
    const { error } = await supabase.from('service_cart_items').insert({ user_id: userId, offer_id: offerId })
    if (error && !/duplicate key/i.test(error.message)) throw new AppError(getErrorMessage(error))
  },

  async setQuantity(userId: string, offerId: string, quantity: number) {
    unwrap(await supabase.from('service_cart_items').update({ quantity }).eq('user_id', userId).eq('offer_id', offerId))
  },

  async removeFromCart(userId: string, offerId: string) {
    unwrap(await supabase.from('service_cart_items').delete().eq('user_id', userId).eq('offer_id', offerId))
  },

  /** Оформление: по заказу на каждую позицию. requirements — описание задачи по id услуги. */
  checkout(requirements: Record<string, string>) {
    return rpc<{ id: string; number: number }[]>(supabase.rpc('checkout_cart', { p_requirements: requirements }))
  },

  // --- Заказы --------------------------------------------------------------------
  async myOrders(): Promise<OrderSummary[]> {
    return (await rpc<OrderSummary[] | null>(supabase.rpc('get_my_orders'))) ?? []
  },

  openOrder(id: string) {
    return rpc<OrderDetail | null>(supabase.rpc('open_order', { p_order_id: id }))
  },

  async sendMessage(orderId: string, body: string) {
    await rpc(supabase.rpc('send_order_message', { p_order_id: orderId, p_body: body.trim() }))
  },

  async action(orderId: string, action: OrderAction, note?: string, total?: number | null) {
    await rpc(
      supabase.rpc('order_action', {
        p_order_id: orderId,
        p_action: action,
        p_note: note?.trim() || undefined,
        p_total: total ?? undefined,
      }),
    )
  },

  leaveReview(orderId: string, rating: number, body: string) {
    return rpc<string>(supabase.rpc('leave_review', { p_order_id: orderId, p_rating: rating, p_body: body.trim() || undefined }))
  },

  async replyReview(reviewId: string, body: string) {
    await rpc(supabase.rpc('reply_review', { p_review_id: reviewId, p_body: body.trim() }))
  },

  // --- Услуги продавца --------------------------------------------------------------
  async listMine(userId: string): Promise<ServiceOfferRow[]> {
    const rows = unwrap(
      await supabase.from('service_offers').select(OFFER_COLUMNS).eq('seller_id', userId).order('created_at', { ascending: false }),
    )
    return (rows ?? []) as ServiceOfferRow[]
  },

  async getMine(id: string): Promise<ServiceOfferRow | null> {
    const row = unwrap(await supabase.from('service_offers').select(OFFER_COLUMNS).eq('id', id).maybeSingle())
    return (row as ServiceOfferRow | null) ?? null
  },

  async create(userId: string, input: OfferInput): Promise<{ id: string }> {
    const row = unwrap(await supabase.from('service_offers').insert({ ...input, seller_id: userId }).select('id').single())
    return row as { id: string }
  },

  async update(id: string, patch: OfferUpdate) {
    unwrap(await supabase.from('service_offers').update(patch).eq('id', id).select('id').single())
  },

  setStatus(id: string, status: Enums<'listing_status'>) {
    return marketService.update(id, { status })
  },

  async remove(id: string) {
    const { data, error } = await supabase.from('service_offers').delete().eq('id', id).select('id')
    if (error) throw new AppError(getErrorMessage(error))
    if (!data?.length) throw new AppError('По услуге уже есть заказы — её можно снять с продажи, но не удалить.')
  },
}
