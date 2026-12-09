import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ROrder, RProduct } from '../lib/reports'

export function useReportData() {
  const [orders, setOrders] = useState<ROrder[]>([])
  const [products, setProducts] = useState<RProduct[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    const [o, p] = await Promise.all([
      supabase.from('orders').select('id,code,created_at,status,payment_status,payment_method,total,user_id,customer_name,order_items(product_id,product_name,quantity,line_total,unit_cost)')
        .order('created_at', { ascending: false }).limit(1000),
      supabase.from('products').select('id,name,category_id,categories(name),product_variants(stock,is_active)')])
    if (o.error || p.error) setError((o.error ?? p.error)!.message)
    setOrders((o.data ?? []) as unknown as ROrder[]); setProducts((p.data ?? []) as unknown as RProduct[]); setLoading(false)
  }, [])
  useEffect(() => {
    load()
    const ch = supabase.channel('report-live').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])
  return { orders, products, error, loading }
}
