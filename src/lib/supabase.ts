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

type OrderRow = {
  id: string
  request_id: string
  customer_name: string
  customer_phone: string
  fulfillment: string
  delivery_address: string | null
  items: Json
  subtotal: number
  status: string
  created_at: string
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
        Insert: Omit<OrderRow, 'id' | 'created_at' | 'status'> & {
          id?: string
          created_at?: string
          status?: string
        }
        Update: Partial<Omit<OrderRow, 'id' | 'created_at'>>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      place_order: {
        Args: {
          p_request_id: string
          p_customer_name: string
          p_customer_phone: string
          p_fulfillment: string
          p_delivery_address: string | null
          p_expected_subtotal: number
          p_items: Json
        }
        Returns: Json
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
