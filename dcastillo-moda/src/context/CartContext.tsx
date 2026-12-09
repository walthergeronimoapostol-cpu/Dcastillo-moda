import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { CartItem } from '../lib/types'

interface Ctx {
  items: CartItem[]; count: number; subtotal: number
  add: (i: CartItem) => void; setQty: (variantId: string, qty: number) => void
  remove: (variantId: string) => void; clear: () => void
}
const CartCtx = createContext<Ctx>(null!)
export const useCart = () => useContext(CartCtx)
const KEY = 'dcastillo_cart' // solo carrito temporal; los pedidos viven en la base de datos

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
  })
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* ignorar */ } }, [items])

  const add = (i: CartItem) => setItems(cur => {
    const ex = cur.find(c => c.variantId === i.variantId)
    if (ex) return cur.map(c => c.variantId === i.variantId ? { ...c, qty: Math.min(c.qty + i.qty, i.max), max: i.max, price: i.price } : c)
    return [...cur, { ...i, qty: Math.min(i.qty, i.max) }]
  })
  const setQty = (id: string, qty: number) =>
    setItems(cur => cur.map(c => c.variantId === id ? { ...c, qty: Math.max(1, Math.min(qty, c.max)) } : c))
  const remove = (id: string) => setItems(cur => cur.filter(c => c.variantId !== id))
  const clear = () => setItems([])
  const count = items.reduce((s, i) => s + i.qty, 0)
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0)
  return <CartCtx.Provider value={{ items, count, subtotal, add, setQty, remove, clear }}>{children}</CartCtx.Provider>
}
