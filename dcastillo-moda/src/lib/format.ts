import type { Product } from './types'
export const money = (n: number) => `S/ ${n.toFixed(2)}`
export const totalStock = (p: Product) =>
  p.product_variants.filter(v => v.is_active).reduce((s, v) => s + v.stock, 0)
export const mainImage = (p: Product) =>
  [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null
