import { useCallback, useEffect, useState } from 'react'
import type { MenuItem } from '../data/menuData'

export type CartItem = MenuItem & { quantity: number; isAvailable?: boolean }

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('urbanspice-cart') || '[]')
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('urbanspice-cart', JSON.stringify(items))
  }, [items])

  const addItem = (item: MenuItem) =>
    setItems(current => {
      const found = current.find(cartItem => cartItem.id === item.id)
      return found
        ? current.map(cartItem => cartItem.id === item.id ? { ...item, quantity: cartItem.quantity + 1, isAvailable: true } : cartItem)
        : [...current, { ...item, quantity: 1, isAvailable: true }]
    })

  const syncCatalog = useCallback((catalog: MenuItem[]) => {
    const itemsById = new Map(catalog.map(item => [item.id, item]))
    setItems(current => current.map(item => {
      const currentItem = itemsById.get(item.id)
      return currentItem
        ? { ...currentItem, quantity: item.quantity, isAvailable: true }
        : { ...item, isAvailable: false }
    }))
  }, [])

  const removeItem = (id: string) => setItems(current => current.filter(item => item.id !== id))
  const decreaseItem = (id: string) => setItems(current =>
    current.flatMap(item => item.id !== id ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [])
  )
  const clearCart = () => setItems([])
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + (item.isAvailable === false ? 0 : item.price * item.quantity), 0)
  const unavailableCount = items.filter(item => item.isAvailable === false).length

  return { items, addItem, removeItem, decreaseItem, clearCart, syncCatalog, count, subtotal, unavailableCount }
}
