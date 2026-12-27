import { supabase, type DeliverySettingsRow } from '../lib/supabase'

export type DeliverySettingsInput = Omit<DeliverySettingsRow, 'singleton' | 'updated_at'>

function getSupabaseClient() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

export async function loadDeliverySettings(): Promise<DeliverySettingsRow> {
  const { data, error } = await getSupabaseClient()
    .from('delivery_settings')
    .select('*')
    .eq('singleton', true)
    .single()

  if (error) throw new Error(`Could not load delivery settings: ${error.message}`)
  if (!data) throw new Error('Delivery settings are not configured.')

  const settings = {
    ...data,
    shop_latitude: Number(data.shop_latitude),
    shop_longitude: Number(data.shop_longitude),
    max_delivery_km: Number(data.max_delivery_km),
    first_tier_max_km: Number(data.first_tier_max_km),
    first_tier_charge: Number(data.first_tier_charge),
    second_tier_charge: Number(data.second_tier_charge),
    free_delivery_min_food_total: Number(data.free_delivery_min_food_total),
    minimum_food_total: Number(data.minimum_food_total),
  }

  if (Object.values(settings).some(value => typeof value === 'number' && !Number.isFinite(value))) {
    throw new Error('Delivery settings contain invalid numeric values.')
  }

  return settings
}

export async function updateDeliverySettings(input: DeliverySettingsInput): Promise<DeliverySettingsRow> {
  const { data, error } = await getSupabaseClient().rpc('staff_update_delivery_settings', {
    p_shop_latitude: input.shop_latitude,
    p_shop_longitude: input.shop_longitude,
    p_max_delivery_km: input.max_delivery_km,
    p_first_tier_max_km: input.first_tier_max_km,
    p_first_tier_charge: input.first_tier_charge,
    p_second_tier_charge: input.second_tier_charge,
    p_free_delivery_min_food_total: input.free_delivery_min_food_total,
    p_minimum_food_total: input.minimum_food_total,
  })

  if (error) throw new Error(`Could not save delivery settings: ${error.message}`)
  if (data !== true) throw new Error('The delivery settings update could not be confirmed.')
  return loadDeliverySettings()
}
