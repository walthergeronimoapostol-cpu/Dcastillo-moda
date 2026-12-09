import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import Modal from '../../components/Modal'

interface V { id: string; size: string; color: string; stock: number; products: { name: string; sku: string; min_stock: number } | null }
interface Mv { id: string; movement_type: string; delta: number; reason: string | null; created_at: string; product_variants: { size: string; color: string; products: { name: string } | null } | null }
const LABEL: Record<string, string> = { initial: 'Stock inicial', in: 'Entrada', out: 'Salida', adjustment: 'Ajuste', sale: 'Venta', sale_return: 'Devolución' }

export default function Inventory() {
  const [vars, setVars] = useState<V[]>([])
  const [mv, setMv] = useState<Mv[]>([])
  const [q, setQ] = useState('')
  const [onlyLow, setOnlyLow] = useState(false)
  const [target, setTarget] = useState<V | null>(null)
  const [type, setType] = useState<'in' | 'out' | 'adjustment'>('in')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('product_variants').select('id,size,color,stock,products(name,sku,min_stock)').order('stock'),
      supabase.from('inventory_movements').select('id,movement_type,delta,reason,created_at,product_variants(size,color,products(name))').order('created_at', { ascending: false }).limit(40)])
    setVars((a.data ?? []) as unknown as V[]); setMv((b.data ?? []) as unknown as Mv[])
  }, [])
  useEffect(() => { load() }, [load])

  const apply = async () => {
    if (!target) return
    const n = Number(qty)
    if (!Number.isInteger(n) || n === 0 || (type !== 'adjustment' && n < 0)) return setErr('Ingresa una cantidad entera válida')
    if (!reason.trim()) return setErr('El motivo es obligatorio')
    const delta = type === 'out' ? -n : n
    if (target.stock + delta < 0) return setErr('El stock no puede quedar negativo')
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('adjust_stock', { p_variant: target.id, p_delta: delta, p_type: type, p_reason: reason.trim() })
    setBusy(false)
    if (error) return setErr(error.message)
    setTarget(null); setQty(''); setReason(''); load()
  }

  const list = vars.filter(v => (!q || ((v.products?.name ?? '') + (v.products?.sku ?? '')).toLowerCase().includes(q.toLowerCase())) &&
    (!onlyLow || v.stock <= (v.products?.min_stock ?? 0)))
  return (
    <div>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <h1 className="font-display text-3xl">Inventario</h1>
        <div className="flex gap-4 items-center text-sm">
          <label className="flex gap-2"><input type="checkbox" checked={onlyLow} onChange={e => setOnlyLow(e.target.checked)} />Solo bajo o agotado</label>
          <input className="input" placeholder="Buscar producto o SKU" value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>
      <table className="w-full text-sm bg-white border">
        <thead className="bg-stone-100 text-left"><tr><th className="p-3">Producto</th><th>Talla</th><th>Color</th><th>Stock</th><th>Mínimo</th><th></th></tr></thead>
        <tbody>
          {list.map(v => {
            const min = v.products?.min_stock ?? 0
            return (<tr key={v.id} className="border-t">
              <td className="p-3">{v.products?.name}<span className="text-xs text-stone-500 ml-2">{v.products?.sku}</span></td>
              <td>{v.size}</td><td>{v.color}</td>
              <td className={v.stock === 0 ? 'text-red-600 font-medium' : v.stock <= min ? 'text-amber-600 font-medium' : ''}>
                {v.stock}{v.stock === 0 ? ' · agotado' : v.stock <= min ? ' · bajo' : ''}</td>
              <td>{min}</td>
              <td><button className="underline text-xs" onClick={() => { setTarget(v); setErr(null) }}>Registrar movimiento</button></td></tr>)
          })}
        </tbody>
      </table>

      <h2 className="font-display text-2xl mt-10 mb-3">Últimos movimientos</h2>
      <table className="w-full text-sm bg-white border">
        <thead className="bg-stone-100 text-left"><tr><th className="p-3">Fecha</th><th>Producto</th><th>Tipo</th><th>Cantidad</th><th>Motivo</th></tr></thead>
        <tbody>{mv.map(m => (<tr key={m.id} className="border-t">
          <td className="p-3">{new Date(m.created_at).toLocaleString('es-PE')}</td>
          <td>{m.product_variants?.products?.name} ({m.product_variants?.size}/{m.product_variants?.color})</td>
          <td>{LABEL[m.movement_type] ?? m.movement_type}</td>
          <td className={m.delta < 0 ? 'text-red-600' : 'text-green-700'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
          <td>{m.reason}</td></tr>))}</tbody>
      </table>

      {target && (
        <Modal title="Registrar movimiento" onClose={() => setTarget(null)}>
          <p className="text-sm mb-4">{target.products?.name} · {target.size} / {target.color} · stock actual <b>{target.stock}</b></p>
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <label>Tipo<select className="input mt-1" value={type} onChange={e => setType(e.target.value as typeof type)}>
              <option value="in">Entrada (+)</option><option value="out">Salida (−)</option><option value="adjustment">Ajuste (+/−)</option></select></label>
            <label>Cantidad<input className="input mt-1" type="number" value={qty} onChange={e => setQty(e.target.value)} /></label>
            <label>Motivo<input className="input mt-1" value={reason} onChange={e => setReason(e.target.value)} placeholder="Ej: compra a proveedor" /></label>
          </div>
          {err && <p className="text-red-600 text-sm mt-3">{err}</p>}
          <div className="flex justify-end gap-3 mt-6"><button className="btn-line" onClick={() => setTarget(null)}>Cancelar</button>
            <button className="btn-dark" disabled={busy} onClick={apply}>{busy ? 'Guardando…' : 'Registrar'}</button></div>
        </Modal>)}
    </div>
  )
}
