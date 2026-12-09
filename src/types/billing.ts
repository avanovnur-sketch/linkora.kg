import type { UserCard } from './projects'

/** Платная услуга (RPC get_billing_catalog) */
export type BillingProduct = {
  code: string
  kind: 'job_featured'
  title: string
  description: string | null
  duration_days: number
  price_kgs: number
}

/** Что можно купить. payments_enabled — администратор заполнил реквизиты */
export type BillingCatalog = {
  payments_enabled: boolean
  products: BillingProduct[]
}

export type BillingOrderStatus = 'awaiting_payment' | 'pending_review' | 'paid' | 'rejected' | 'cancelled'

/** Заявка на оплату (снимок цены и срока на момент заказа) */
export type BillingOrder = {
  id: string
  number: number
  product_code: string
  title: string
  job_id: string | null
  job_title: string | null
  job_exists: boolean
  duration_days: number
  amount_kgs: number
  status: BillingOrderStatus
  payer_note: string | null
  admin_note: string | null
  created_at: string
  submitted_at: string | null
  decided_at: string | null
  active_from: string | null
  active_until: string | null
}

/** RPC get_my_billing_orders */
export type MyBillingOrders = {
  payment_instructions: string | null
  items: BillingOrder[]
}

/** Элемент RPC admin_list_billing_orders */
export type AdminBillingOrder = BillingOrder & {
  company: UserCard
  decided_by: UserCard | null
}

/** RPC admin_get_billing_settings */
export type AdminBillingSettings = {
  payment_instructions: string | null
  products: Array<Omit<BillingProduct, 'price_kgs'> & { price_kgs: number | null; is_active: boolean }>
}
