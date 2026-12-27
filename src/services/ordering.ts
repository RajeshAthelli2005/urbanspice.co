import type { MenuItem } from '../data/menuData'
import { supabase, type Json } from '../lib/supabase'

export type OrderInput = {
  requestId: string
  customerName: string
  customerPhone: string
  notes: string
  fulfillment: 'Takeaway' | 'Delivery'
  deliveryAddress: string | null
  deliveryLandmark: string | null
  customerLatitude: number | null
  customerLongitude: number | null
  paymentMethod: 'cash_on_delivery' | 'upi_on_delivery' | null
  expectedSubtotal: number
  items: Array<Pick<MenuItem, 'id'> & { quantity: number }>
}

export type OrderConfirmation = {
  orderId: string
  orderNumber: number
  subtotal: number
  deliveryCharge: number
  total: number
  distanceKm: number | null
}

export async function loadMenuItems(): Promise<MenuItem[]> {
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('menu_items')
    .select('id, name, price, category, veg, must_try, description, image_url')
    .eq('is_available', true)
    .order('sort_order')

  if (error) throw new Error(`Could not load the menu: ${error.message}`)

  return data.map(item => ({
    id: item.id,
    name: item.name,
    price: Number(item.price),
    category: item.category,
    veg: item.veg,
    mustTry: item.must_try,
    description: item.description,
    image: item.image_url,
  }))
}

export async function createOrder(input: OrderInput): Promise<OrderConfirmation> {
  if (!supabase) throw new Error('Online ordering is not configured yet.')

  const items: Json = input.items.map(item => ({
    id: item.id,
    quantity: item.quantity,
  }))

  const { data, error } = await supabase.rpc('place_order', {
    p_request_id: input.requestId,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_fulfillment: input.fulfillment,
    p_delivery_address: input.deliveryAddress,
    p_expected_subtotal: input.expectedSubtotal,
    p_items: items,
    p_notes: input.notes,
    p_delivery_landmark: input.deliveryLandmark,
    p_customer_latitude: input.customerLatitude,
    p_customer_longitude: input.customerLongitude,
    p_payment_method: input.paymentMethod,
  })

  if (error) throw new Error(error.message)

  if (
    data === null ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof data.order_id !== 'string' ||
    typeof data.order_number !== 'number' ||
    typeof data.subtotal !== 'number' ||
    typeof data.delivery_charge !== 'number' ||
    typeof data.total !== 'number' ||
    (data.distance_km !== null && typeof data.distance_km !== 'number')
  ) {
    throw new Error('The order was submitted, but the confirmation response was invalid. Please contact the restaurant before retrying.')
  }

  return {
    orderId: data.order_id,
    orderNumber: data.order_number,
    subtotal: data.subtotal,
    deliveryCharge: data.delivery_charge,
    total: data.total,
    distanceKm: data.distance_km,
  }
}
