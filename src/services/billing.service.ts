import { AppError, getErrorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { Paged } from '@/types/admin'
import type { AdminBillingOrder, AdminBillingSettings, BillingCatalog, BillingOrderStatus, MyBillingOrders } from '@/types/billing'
import { ADMIN_PAGE } from './admin.service'

async function rpc<T>(fn: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await fn
  if (error) throw new AppError(getErrorMessage(error))
  return data as T
}

/**
 * Платное продвижение вакансий. Настоящей платёжной системы нет:
 * компания платит по реквизитам и сообщает об оплате, администратор подтверждает вручную.
 * Все проверки — в функциях базы.
 */
export const billingService = {
  catalog: () => rpc<BillingCatalog>(supabase.rpc('get_billing_catalog')),

  // --- Компания ---------------------------------------------------------------
  createOrder: (productCode: string, jobId: string) =>
    rpc<string>(supabase.rpc('create_billing_order', { p_product_code: productCode, p_job_id: jobId })),

  submitPayment: async (orderId: string, note: string) => {
    await rpc<null>(supabase.rpc('submit_billing_payment', { p_order_id: orderId, p_note: note.trim() }))
  },

  cancelOrder: async (orderId: string) => {
    await rpc<null>(supabase.rpc('cancel_billing_order', { p_order_id: orderId }))
  },

  myOrders: () => rpc<MyBillingOrders>(supabase.rpc('get_my_billing_orders')),

  // --- Администратор ----------------------------------------------------------
  settings: () => rpc<AdminBillingSettings>(supabase.rpc('admin_get_billing_settings')),

  updateProduct: async (code: string, price: number | null, active: boolean) => {
    await rpc<null>(supabase.rpc('admin_update_billing_product', { p_code: code, p_price: price ?? undefined, p_active: active }))
  },

  setInstructions: async (text: string) => {
    await rpc<null>(supabase.rpc('admin_set_billing_instructions', { p_text: text }))
  },

  orders: (status: BillingOrderStatus, offset = 0) =>
    rpc<Paged<AdminBillingOrder>>(supabase.rpc('admin_list_billing_orders', { p_status: status, p_limit: ADMIN_PAGE, p_offset: offset })),

  /** Возвращает, до какого момента вакансия закреплена */
  confirmOrder: (id: string) => rpc<string>(supabase.rpc('admin_confirm_billing_order', { p_id: id })),

  rejectOrder: async (id: string, note: string) => {
    await rpc<null>(supabase.rpc('admin_reject_billing_order', { p_id: id, p_note: note.trim() }))
  },
}
