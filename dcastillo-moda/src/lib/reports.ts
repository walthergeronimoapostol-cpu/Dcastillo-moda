export interface RItem { product_id: string | null; product_name: string; quantity: number; line_total: number; unit_cost: number | null }
export interface ROrder {
  id: string; code: string; created_at: string; status: string; payment_status: string; payment_method: string
  total: number; user_id: string; customer_name: string; order_items: RItem[]
}
export interface RProduct {
  id: string; name: string; category_id: string | null; categories: { name: string } | null
  product_variants: { stock: number; is_active: boolean }[]
}
export type Group = 'day' | 'week' | 'month'

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const groupKey = (d: Date, g: Group) => {
  if (g === 'month') return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
  if (g === 'week') { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(m) }
  return ymd(d)
}
// Una venta "confirmada" es un pedido con pago confirmado y no cancelado.
export const isSale = (o: ROrder) => o.payment_status === 'paid' && o.status !== 'cancelled'

export function compute(orders: ROrder[], products: RProduct[], from: string, to: string, group: Group) {
  const inRange = orders.filter(o => { const k = ymd(new Date(o.created_at)); return k >= from && k <= to })
  const sold = inRange.filter(isSale)
  const sales = sold.reduce((s, o) => s + o.total, 0)
  const ticket = sold.length ? sales / sold.length : 0

  const catOf = new Map(products.map(p => [p.id, p.categories?.name ?? 'Sin categoría']))
  const items = sold.flatMap(o => o.order_items)
  const itemsRevenue = items.reduce((s, i) => s + i.line_total, 0)
  const costKnown = items.length > 0 && items.every(i => i.unit_cost !== null)
  const margin = costKnown ? itemsRevenue - items.reduce((s, i) => s + (i.unit_cost as number) * i.quantity, 0) : null

  const sum = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v)
  const byPeriod = new Map<string, number>()
  sold.forEach(o => sum(byPeriod, groupKey(new Date(o.created_at), group), o.total))
  const byCat = new Map<string, number>()
  items.forEach(i => sum(byCat, i.product_id ? catOf.get(i.product_id) ?? 'Sin categoría' : 'Sin categoría', i.line_total))
  const qtyByProd = new Map<string, number>()
  items.forEach(i => sum(qtyByProd, i.product_name, i.quantity))
  const status = new Map<string, number>(); inRange.forEach(o => sum(status, o.status, 1))
  const pay = new Map<string, number>(); inRange.forEach(o => sum(pay, o.payment_method, 1))
  const cust = new Map<string, { name: string; orders: number; total: number }>()
  sold.forEach(o => { const c = cust.get(o.user_id) ?? { name: o.customer_name, orders: 0, total: 0 }; c.orders++; c.total += o.total; cust.set(o.user_id, c) })

  const soldIds = new Set(items.map(i => i.product_id))
  const arr = (m: Map<string, number>) => [...m.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
  return {
    inRange, sold, sales, ticket, margin,
    pending: inRange.filter(o => o.status === 'pending').length,
    cancelled: inRange.filter(o => o.status === 'cancelled').length,
    series: arr(byPeriod).sort((a, b) => a.name.localeCompare(b.name)),
    byCategory: arr(byCat).sort((a, b) => b.value - a.value),
    topProducts: arr(qtyByProd).sort((a, b) => b.value - a.value).slice(0, 8),
    statusDist: arr(status), payDist: arr(pay),
    frequent: [...cust.values()].sort((a, b) => b.orders - a.orders || b.total - a.total).slice(0, 5),
    lowRotation: products.filter(p => !soldIds.has(p.id)).map(p => p.name).slice(0, 10),
  }
}
export const inventoryState = (products: RProduct[]) => {
  const stocks = products.map(p => p.product_variants.filter(v => v.is_active).reduce((s, v) => s + v.stock, 0))
  return { units: stocks.reduce((a, b) => a + b, 0), soldOut: stocks.filter(s => s === 0).length, products: products.length }
}
