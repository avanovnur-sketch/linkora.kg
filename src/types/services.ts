import type { Enums } from './database'
import type { UserCard } from './projects'

/** Карточка услуги в каталоге (RPC service_card) */
export type ServiceCard = {
  id: string
  kind: Enums<'service_kind'>
  title: string
  summary: string
  category: string
  tags: string[]
  cover: string | null
  price: number
  currency: string
  price_type: Enums<'service_price_type'>
  delivery_days: number
  status: Enums<'listing_status'>
  published_at: string | null
  rating: number | null
  reviews_count: number
  orders_count: number
  seller: UserCard
  is_favorite: boolean
  in_cart: boolean
}

export type ServiceReview = {
  id: string
  rating: number
  body: string | null
  seller_reply: string | null
  replied_at: string | null
  created_at: string
  offer: { id: string; title: string | null }
  author: Omit<UserCard, 'headline'>
}

/** Услуга целиком (RPC get_service) */
export type ServiceDetail = ServiceCard & {
  description: string
  images: string[]
  revisions: number
  requirements_hint: string | null
  is_owner: boolean
  active_order_id: string | null
  active_orders_count: number | null
  can_order: boolean
  reviews: ServiceReview[]
}

export type ServiceSearchResult = { total: number; items: ServiceCard[] }

/** Страница продавца (RPC get_service_seller) */
export type ServiceSeller = {
  seller: UserCard
  member_since: string
  offers_count: number
  completed_orders: number
  rating: number | null
  reviews_count: number
  reviews: ServiceReview[]
}

export type CartItem = {
  offer: ServiceCard
  quantity: number
  requirements_hint: string | null
  available: boolean
}

export type OrderRole = 'buyer' | 'seller'

/** Заказ в списке (RPC get_my_orders) */
export type OrderSummary = {
  id: string
  number: number
  role: OrderRole
  status: Enums<'order_status'>
  kind: Enums<'service_kind'>
  title: string
  total: number
  currency: string
  quantity: number
  price_type: Enums<'service_price_type'>
  created_at: string
  due_at: string | null
  last_message_at: string
  unread: boolean
  offer_id: string | null
  cover: string | null
  has_review: boolean
  counterpart: UserCard
  last_message: { kind: 'message' | 'event'; body: string; is_mine: boolean; created_at: string } | null
}

export type OrderMessage = {
  id: string
  kind: 'message' | 'event'
  body: string
  is_mine: boolean
  created_at: string
}

/** Открытый заказ (RPC open_order) */
export type OrderDetail = {
  id: string
  number: number
  role: OrderRole
  status: Enums<'order_status'>
  kind: Enums<'service_kind'>
  title: string
  price_type: Enums<'service_price_type'>
  unit_price: number
  quantity: number
  total: number
  currency: string
  delivery_days: number
  revisions: number
  revisions_used: number
  requirements: string | null
  created_at: string
  accepted_at: string | null
  due_at: string | null
  delivered_at: string | null
  completed_at: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  offer: { id: string; cover: string | null; status: Enums<'listing_status'> } | null
  counterpart: UserCard
  counterpart_read_at: string
  review: ServiceReview | null
  messages: OrderMessage[]
}

export type OrderAction = 'accept' | 'deliver' | 'revision' | 'complete' | 'cancel'

export type ServiceFilters = {
  query: string
  kind: Enums<'service_kind'> | null
  categories: string[]
  priceMax: number | null
  currency: string
  deliveryMax: number | null
  ratingMin: number | null
  sort: 'new' | 'popular' | 'rating' | 'price_asc' | 'price_desc'
}

export const EMPTY_SERVICE_FILTERS: ServiceFilters = {
  query: '',
  kind: null,
  categories: [],
  priceMax: null,
  currency: 'USD',
  deliveryMax: null,
  ratingMin: null,
  sort: 'new',
}
