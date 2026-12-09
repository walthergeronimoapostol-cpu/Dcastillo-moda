import { useCallback, useEffect, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabase'
import type { Category, Product, Promotion } from '../lib/types'

const SELECT = '*, categories(name,slug), product_images(url,sort_order), product_variants(id,size,color,stock,is_active)'

export function useCatalog() {
  const [products, setProducts] = useState<Product[]>([])
  const [promos, setPromos] = useState<Promotion[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!isConfigured) { setLoading(false); return }
    const [p, pr, c] = await Promise.all([
      supabase.from('products').select(SELECT).eq('is_active', true).order('created_at', { ascending: false }),
      supabase.from('promotions').select('*, promotion_products(product_id)')
        .eq('is_active', true).is('code', null),
      supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
    ])
    if (p.error) setError(p.error.message)
    else { setProducts((p.data ?? []) as unknown as Product[]); setError(null) }
    setPromos((pr.data ?? []) as unknown as Promotion[])
    setCategories((c.data ?? []) as Category[])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
    if (!isConfigured) return
    // Sincronización en vivo: cualquier cambio del administrador recarga el catálogo
    const ch = supabase.channel('catalog-live-' + Math.random().toString(36).slice(2))
    for (const table of ['products', 'product_variants', 'product_images', 'promotions'])
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => load())
    ch.subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  // Mismo cálculo que effective_price() en la base; el servidor vuelve a validarlo al pedir.
  const priceOf = useCallback((p: Product) => {
    const now = Date.now()
    let best = p.sale_price ?? p.price
    for (const pr of promos) {
      if (now < Date.parse(pr.starts_at) || now > Date.parse(pr.ends_at)) continue
      if (!pr.promotion_products.some(x => x.product_id === p.id)) continue
      const v = pr.discount_type === 'percent'
        ? p.price * (1 - pr.discount_value / 100) : Math.max(p.price - pr.discount_value, 0)
      best = Math.min(best, v)
    }
    return Math.round(best * 100) / 100
  }, [promos])

  return { products, categories, promos, loading, error, priceOf }
}

export function useSettings() {
  const [s, setS] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!isConfigured) return
    const load = () => supabase.from('store_settings').select('key,value').then(({ data }) => {
      const o: Record<string, string> = {}
      data?.forEach(r => { o[r.key] = String(r.value) })
      setS(o)
    })
    load()
    const ch = supabase.channel('settings-live-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])
  return s
}
