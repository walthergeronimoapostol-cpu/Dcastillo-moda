import { useMemo } from 'react'
import { useReportData } from '../../hooks/useReportData'
import { compute, inventoryState, ymd } from '../../lib/reports'
import { BarList, LineSeries, Panel, PieDist } from '../../components/Charts'
import { PAYMENT_LABEL, STATUS_LABEL } from '../../lib/orders'
import { money } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useEffect, useState } from 'react'

export default function Dashboard() {
  const { orders, products, error, loading } = useReportData()
  const [customers, setCustomers] = useState<number | null>(null)
  useEffect(() => { supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer').then(r => setCustomers(r.count ?? 0)) }, [])

  const d = useMemo(() => {
    const now = new Date(); const today = ymd(now)
    const monthStart = ymd(new Date(now.getFullYear(), now.getMonth(), 1))
    const start30 = ymd(new Date(now.getTime() - 29 * 86400000))
    return { day: compute(orders, products, today, today, 'day'), month: compute(orders, products, monthStart, today, 'day'),
      last30: compute(orders, products, start30, today, 'day'), all: compute(orders, products, '2000-01-01', today, 'day'), inv: inventoryState(products) }
  }, [orders, products])

  const low = products.filter(p => { const v = p.product_variants.filter(x => x.is_active); const t = v.reduce((s, x) => s + x.stock, 0); return t > 0 && v.some(x => x.stock > 0 && x.stock <= 3) }).length
  const cards: [string, string | number][] = [
    ['Total de productos', d.inv.products], ['Productos agotados', d.inv.soldOut], ['Con stock bajo (≤3 en alguna variante)', low],
    ['Clientes registrados', customers ?? '…'], ['Pedidos recibidos', orders.length], ['Pedidos pendientes', orders.filter(o => o.status === 'pending').length],
    ['Pedidos entregados', orders.filter(o => o.status === 'delivered').length], ['Ventas confirmadas hoy', money(d.day.sales)],
    ['Ventas confirmadas del mes', money(d.month.sales)], ['Ticket promedio (mes)', money(d.month.ticket)]]

  return (
    <div>
      <h1 className="font-display text-3xl mb-6">Dashboard</h1>
      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
      {loading && <p className="text-sm text-stone-500 mb-4">Cargando…</p>}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {cards.map(([l, v]) => <div key={l} className="bg-white border p-4"><p className="text-xs text-stone-500 h-8">{l}</p><p className="text-2xl font-display mt-1">{v}</p></div>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Panel title="Ventas confirmadas por día (últimos 30 días)"><LineSeries data={d.last30.series} /></Panel>
        <Panel title="Productos más vendidos (unidades)"><BarList data={d.all.topProducts} /></Panel>
        <Panel title="Ventas por categoría (S/)"><BarList data={d.all.byCategory} money /></Panel>
        <Panel title="Pedidos por estado"><PieDist data={d.all.statusDist} labels={STATUS_LABEL} /></Panel>
        <Panel title="Pedidos por modalidad de pago"><PieDist data={d.all.payDist} labels={PAYMENT_LABEL} /></Panel>
      </div>
      <p className="text-xs text-stone-500 mt-6">Solo cuentan como venta los pedidos con <b>pago confirmado</b> y no cancelados. Se agrupan por fecha del pedido. Se consideran hasta los 1000 pedidos más recientes.</p>
    </div>
  )
}
