import { supabase, type MenuItemRow, type OrderRow } from '../lib/supabase'

export type StaffOrder = Pick<
  OrderRow,
  'id' | 'order_number' | 'customer_name' | 'customer_phone' | 'fulfillment' |
  'delivery_address' | 'delivery_landmark' | 'customer_latitude' | 'customer_longitude' |
  'delivery_distance_km' | 'delivery_charge' | 'total' | 'payment_method' |
  'delivery_address_checked_at' | 'notes' | 'items' | 'subtotal' | 'status' | 'created_at'
>

export type StaffMenuItem = Pick<MenuItemRow, 'id' | 'name' | 'category' | 'price' | 'is_available'>

export type StaffOrderStatus = 'accepted' | 'rejected' | 'preparing' | 'ready' | 'out_for_delivery' | 'completed'

function getSupabaseClient() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

export async function signInStaff(email: string, password: string) {
  const { data, error } = await getSupabaseClient().auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
  return data.session
}

export async function checkStaffAccess(): Promise<boolean> {
  const { data, error } = await getSupabaseClient().rpc('is_approved_staff', {})
  if (error) throw new Error(`Could not verify staff access: ${error.message}`)
  return data
}

export async function checkStaffAdmin(): Promise<boolean> {
  const { data, error } = await getSupabaseClient().rpc('is_staff_admin', {})
  if (error) throw new Error(`Could not verify delivery admin access: ${error.message}`)
  return data
}

export async function loadStaffOrders(): Promise<StaffOrder[]> {
  const { data, error } = await getSupabaseClient().rpc('staff_list_orders', {})
  if (error) throw new Error(`Could not load orders: ${error.message}`)
  if (!data) throw new Error('The staff service returned no order list.')
  return data
}

export async function updateStaffOrderStatus(
  orderId: string,
  status: StaffOrderStatus,
  addressReviewed = false,
): Promise<StaffOrderStatus> {
  const { data, error } = await getSupabaseClient().rpc('staff_update_order_status', {
    p_order_id: orderId,
    p_new_status: status,
    p_address_reviewed: addressReviewed,
  })
  if (error) throw new Error(error.message)
  if (data !== status) throw new Error('The order status could not be confirmed. Refresh the order list.')
  return status
}

export async function loadStaffMenuItems(): Promise<StaffMenuItem[]> {
  const { data, error } = await getSupabaseClient()
    .from('menu_items')
    .select('id, name, category, price, is_available')
    .order('sort_order')

  if (error) throw new Error(`Could not load menu availability: ${error.message}`)
  return data
}

export async function updateMenuAvailability(itemId: string, isAvailable: boolean): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .from('menu_items')
    .update({ is_available: isAvailable })
    .eq('id', itemId)
    .select('id')
    .maybeSingle()

  if (error) throw new Error(`Could not update menu availability: ${error.message}`)
  if (!data) throw new Error('The menu item could not be found or staff access was denied.')
}

export async function signOutStaff(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signOut()
  if (error) throw new Error(`Could not sign out: ${error.message}`)
}
