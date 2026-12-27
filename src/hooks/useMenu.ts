import { useEffect, useState } from 'react'
import { menuItems, type MenuItem } from '../data/menuData'
import { isSupabaseConfigured } from '../lib/supabase'
import { loadMenuItems } from '../services/ordering'

export type MenuStatus = 'loading' | 'ready' | 'error'

export function useMenu() {
  const [items, setItems] = useState<MenuItem[]>(menuItems)
  const [status, setStatus] = useState<MenuStatus>(isSupabaseConfigured ? 'loading' : 'ready')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    void loadMenuItems()
      .then(loadedItems => {
        if (!active) return
        setItems(loadedItems)
        setStatus('ready')
      })
      .catch((cause: unknown) => {
        if (!active) return
        setError(cause instanceof Error ? cause.message : 'The menu could not be loaded.')
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [])

  return { items, status, error }
}
