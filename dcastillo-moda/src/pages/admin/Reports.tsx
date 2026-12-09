import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { useReportData } from '../../hooks/useReportData'
import { compute, inventoryState, ymd, type Group } from '../../lib/reports'
import { BarList, LineSeries, Panel, PieDist } from '../../components/Charts'
import { PAYMENT_LABEL, STATUS_LABEL } from '../../lib/orders'
import { money } from '../../lib/format'

export default function Reports() {
  const { orders, products, error } = useReportData()
  const [from, setFrom] = useState(ymd(new Date(Date.now() - 29 * 86400000)))
  const [to, setTo] = useState(ymd(new Date()))
  const [group, setGroup] = useState<Group>('day')
  const r = useMemo(() => compute(orders, products, from, to, group), [orders, products, from, to, group])
  const inv = inventoryState(products)

  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const rows: (string | number)[][] = [
      ['Reporte D\'Castillo Moda', `${from} a ${to}`], [],
      ['Ventas confirmadas (S/)', r.sales.toFixed(2)], ['Pedidos cobrados', r.sold.length], ['Ticket promedio (S/)', r.ticket.toFixed(2)],
      ['Margen bruto estimado (S/)', r.margin === null ? 'No calculable (faltan costos)' : r.margin.toFixed(2)],
      ['Pedidos pendientes', r.pending], ['Pedidos cancelados', r.cancelled], [],
      ['Periodo', 'Ventas (S/)'], ...r.series.map(s => [s.name, s.value]), [],
      ['Producto', 'Unidades'], ...r.topProducts.map(s => [s.name, s.value]), [],
      ['Categoría', 'Ventas (S/)'], ...r.byCategory.map(s => [s.name, s.value]), [],
      ['Cliente frecuente', 'Pedidos', 'Total (S/)'], ...r.frequent.map(c => [c.name, c.orders, c.total.toFixed(2)]), [],
      ['Productos sin ventas en el periodo'], ...r.lowRotation.map(n => [n])]
    const blob = new Blob(['\ufeff' + rows.map(x => x.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `reporte_${from}_${to}.csv`; a.click()
  }

  const kpis: [string, string][] = [
    ['Ventas confirmadas', money(r.sales)], ['Pedidos cobrados', String(r.sold.length)], ['Ticket promedio', money(r.ticket)],
    ['Margen bruto estimado', r.margin === null ? 'Sin datos de costo' : money(r.margin)],
    ['Pedidos pendientes', String(r.pending)], ['Pedidos cancelados', String(r.cancelled)]]
  return (
    <div>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <h1 className="font-display text-3xl">Reportes</h1>
        <div className="flex flex-wrap gap-2 items-center text-sm no-print">
          <input type="date" className="input w-40" value={from} onChange={e => setFrom(e.target.value)} />
          <input type="date" className="input w-40" value={to} onChange={e => setTo(e.target.value)} />
          <select className="input w-32" value={group} onChange={e => setGroup(e.target.value as Group)}><option value="day">Por día</option><option value="week">Por semana</option><option value="month">Por mes</option></select>
          <button className="btn-line" onClick={exportCsv}><Download size={15} />CSV</button>
          <button className="btn-line" onClick={() => window.print()}><Printer size={15} />Imprimir</button>
        </div>
      </div>
      <p className="hidden print:block text-sm mb-4">D'Castillo Moda · Reporte del {from} al {to}</p>
      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {kpis.map(([l, v]) => <div key={l} className="bg-white border p-4"><p className="text-xs text-stone-500">{l}</p><p className="text-2xl font-display mt-1">{v}</p></div>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Panel title="Ventas confirmadas (S/)"><LineSeries data={r.series} /></Panel>
        <Panel title="Productos más vendidos (unidades)"><BarList data={r.topProducts} /></Panel>
        <Panel title="Categorías con mayor demanda (S/)"><BarList data={r.byCategory} money /></Panel>
        <Panel title="Pedidos por estado"><PieDist data={r.statusDist} labels={STATUS_LABEL} /></Panel>
        <Panel title="Pedidos por modalidad de pago"><PieDist data={r.payDist} labels={PAYMENT_LABEL} /></Panel>
      </div>
      <div className="grid md:grid-cols-3 gap-4 mt-6 text-sm">
        <div className="bg-white border p-4"><p className="font-medium mb-2">Clientes frecuentes</p>
          {r.frequent.length === 0 ? <p className="text-stone-400">Sin datos</p> : <ul>{r.frequent.map(c => <li key={c.name}>{c.name} — {c.orders} pedidos · {money(c.total)}</li>)}</ul>}</div>
        <div className="bg-white border p-4"><p className="font-medium mb-2">Menor rotación (sin ventas en el periodo)</p>
          {r.lowRotation.length === 0 ? <p className="text-stone-400">Todos los productos tuvieron ventas</p> : <ul>{r.lowRotation.map(n => <li key={n}>{n}</li>)}</ul>}</div>
        <div className="bg-white border p-4"><p className="font-medium mb-2">Estado del inventario (actual)</p>
          <p>{inv.products} productos · {inv.units} unidades · {inv.soldOut} agotados</p></div>
      </div>
      <p className="text-xs text-stone-500 mt-6">Ventas = suma de pedidos con pago confirmado, no cancelados. Ticket = ventas / pedidos cobrados. Margen = ingresos de productos − costo unitario, solo si todos los productos vendidos tienen costo (no incluye envío ni descuentos). Hasta 1000 pedidos recientes.</p>
    </div>
  )
}
