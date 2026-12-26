import { useEffect, useState } from 'react'
import type { MenuItem } from '../data/menuData'

export type CartItem = MenuItem & { quantity: number }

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
        ? current.map(cartItem => cartItem.id === item.id ? { ...cartItem, quantity: cartItem.quantity + 1 } : cartItem)
        : [...current, { ...item, quantity: 1 }]
    })

  const removeItem = (id: string) => setItems(current => current.filter(item => item.id !== id))
  const decreaseItem = (id: string) => setItems(current =>
    current.flatMap(item => item.id !== id ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [])
  )
  const clearCart = () => setItems([])
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  return { items, addItem, removeItem, decreaseItem, clearCart, count, subtotal }
}
