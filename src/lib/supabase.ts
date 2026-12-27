import { createClient } from '@supabase/supabase-js'
import type { MenuCategory } from '../data/menuData'

type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type MenuItemRow = {
  id: string
  name: string
  price: number
  category: MenuCategory
  veg: boolean
  must_try: boolean
  description: string
  image_url: string
  is_available: boolean
  sort_order: number
  created_at: string
}

export type OrderRow = {
  id: string
  order_number: number
  request_id: string
  customer_name: string
  customer_phone: string
  fulfillment: string
  delivery_address: string | null
  delivery_landmark: string | null
  customer_latitude: number | null
  customer_longitude: number | null
  delivery_distance_km: number | null
  delivery_charge: number
  total: number
  payment_method: string | null
  delivery_address_checked_at: string | null
  notes: string
  items: Json
  subtotal: number
  status: string
  created_at: string
}

export type DeliverySettingsRow = {
  singleton: boolean
  shop_latitude: number
  shop_longitude: number
  max_delivery_km: number
  first_tier_max_km: number
  first_tier_charge: number
  second_tier_charge: number
  free_delivery_min_food_total: number
  minimum_food_total: number
  updated_at: string
}

type Database = {
  public: {
    Tables: {
      menu_items: {
        Row: MenuItemRow
        Insert: Omit<MenuItemRow, 'created_at'> & { created_at?: string }
        Update: Partial<Omit<MenuItemRow, 'id' | 'created_at'>>
        Relationships: []
      }
      orders: {
        Row: OrderRow
        Insert: Omit<OrderRow, 'id' | 'created_at' | 'status' | 'order_number' | 'delivery_charge' | 'total' | 'delivery_address_checked_at'> & {
          id?: string
          created_at?: string
          status?: string
          order_number?: number
          delivery_charge?: number
          total?: number
          delivery_address_checked_at?: string | null
        }
        Update: Partial<Omit<OrderRow, 'id' | 'created_at'>>
        Relationships: []
      }
      delivery_settings: {
        Row: DeliverySettingsRow
        Insert: Omit<DeliverySettingsRow, 'updated_at'> & { updated_at?: string }
        Update: Partial<Omit<DeliverySettingsRow, 'singleton' | 'updated_at'>>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_approved_staff: {
        Args: Record<string, never>
        Returns: boolean
      }
      is_staff_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      place_order: {
        Args: {
          p_request_id: string
          p_customer_name: string
          p_customer_phone: string
          p_fulfillment: string
          p_delivery_address: string | null
          p_expected_subtotal: number
          p_items: Json
          p_notes: string | null
          p_delivery_landmark: string | null
          p_customer_latitude: number | null
          p_customer_longitude: number | null
          p_payment_method: string | null
        }
        Returns: Json
      }
      staff_list_orders: {
        Args: Record<string, never>
        Returns: OrderRow[]
      }
      staff_update_order_status: {
        Args: {
          p_order_id: string
          p_new_status: string
          p_address_reviewed: boolean
        }
        Returns: string
      }
      staff_update_delivery_settings: {
        Args: {
          p_shop_latitude: number
          p_shop_longitude: number
          p_max_delivery_km: number
          p_first_tier_max_km: number
          p_first_tier_charge: number
          p_second_tier_charge: number
          p_free_delivery_min_food_total: number
          p_minimum_food_total: number
        }
        Returns: boolean
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) return null
  return createClient<Database>(supabaseUrl, supabaseAnonKey)
}

export const supabase = createSupabaseClient()
export const isSupabaseConfigured = supabase !== null

export type { Json, MenuItemRow }
