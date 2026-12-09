import { useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { money } from '../../lib/format'
import Modal from '../../components/Modal'
import OrderProgress from '../../components/OrderProgress'
import { DELIVERY_LABEL, ORDER_SELECT, PAYMENT_LABEL, PAY_STATUS_LABEL, STATUS_LABEL, type Order } from '../../lib/orders'

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [q, setQ] = useState(''); const [status, setStatus] = useState('')
  const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [newStatus, setNewStatus] = useState(''); const [note, setNote] = useState(''); const [adminNotes, setAdminNotes] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false })
    if (error) setMsg({ ok: false, text: error.message })
    setOrders((data ?? []) as unknown as Order[])
  }, [])
  useEffect(() => {
    load()
    // Un pedido nuevo de un cliente aparece aquí sin recargar
    const ch = supabase.channel('admin-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_items' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  const open = orders.find(o => o.id === openId) ?? null
  useEffect(() => { if (open) { setNewStatus(open.status); setAdminNotes(open.admin_notes ?? '') } }, [openId]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = orders.filter(o =>
    (!status || o.status === status) &&
    (!q || (o.code + o.customer_name).toLowerCase().includes(q.toLowerCase())) &&
    (!from || o.created_at.slice(0, 10) >= from) && (!to || o.created_at.slice(0, 10) <= to))

  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    const { error } = await p
    setMsg({ ok: !error, text: error ? error.message : ok }); if (!error) load()
  }
  const changeStatus = () => {
    if (!open || newStatus === open.status) return
    if (newStatus === 'cancelled' && !confirm('¿Cancelar el pedido? Se devolverá el stock reservado y no se puede deshacer.')) return
    run(supabase.rpc('update_order_status', { p_order: open.id, p_status: newStatus, p_note: note.trim() || null }), 'Estado actualizado'); setNote('')
  }

  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const rows = [['Código', 'Fecha', 'Cliente', 'Productos', 'Unidades', 'Total', 'Pago', 'Estado pago', 'Entrega', 'Estado'],
      ...list.map(o => [o.code, new Date(o.created_at).toLocaleString('es-PE'), o.customer_name,
        o.order_items.map(i => `${i.quantity}x ${i.product_name}`).join(' | '), o.order_items.reduce((s, i) => s + i.quantity, 0),
        o.total.toFixed(2), PAYMENT_LABEL[o.payment_method], PAY_STATUS_LABEL[o.payment_status], DELIVERY_LABEL[o.delivery_method], STATUS_LABEL[o.status]])]
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pedidos.csv'; a.click()
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <h1 className="font-display text-3xl">Pedidos</h1>
        <button className="btn-line" onClick={exportCsv}><Download size={15} />Exportar CSV</button>
      </div>
      <div className="flex flex-wrap gap-3 mb-4 text-sm">
        <input className="input w-52" placeholder="Buscar código o cliente" value={q} onChange={e => setQ(e.target.value)} />
        <select className="input w-44" value={status} onChange={e => setStatus(e.target.value)}><option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="date" className="input w-40" value={from} onChange={e => setFrom(e.target.value)} />
        <input type="date" className="input w-40" value={to} onChange={e => setTo(e.target.value)} />
      </div>
      {msg && <p className={`text-sm mb-3 ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <table className="w-full text-sm bg-white border">
        <thead className="bg-stone-100 text-left"><tr><th className="p-3">Código</th><th>Cliente</th><th>Fecha</th><th>Uds.</th><th>Total</th><th>Pago</th><th>Entrega</th><th>Estado</th></tr></thead>
        <tbody>{list.map(o => (
          <tr key={o.id} className="border-t cursor-pointer hover:bg-stone-50" onClick={() => setOpenId(o.id)}>
            <td className="p-3 font-medium">{o.code}</td><td>{o.customer_name}</td><td>{new Date(o.created_at).toLocaleDateString('es-PE')}</td>
            <td>{o.order_items.reduce((s, i) => s + i.quantity, 0)}</td><td>{money(o.total)}</td>
            <td>{PAYMENT_LABEL[o.payment_method]}<br /><span className="text-xs text-stone-500">{PAY_STATUS_LABEL[o.payment_status]}</span></td>
            <td>{DELIVERY_LABEL[o.delivery_method]}</td><td>{STATUS_LABEL[o.status]}</td></tr>))}
          {list.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-stone-500">Sin pedidos</td></tr>}</tbody>
      </table>

      {open && <Modal title={`Pedido ${open.code}`} onClose={() => setOpenId(null)}>
        <div className="text-sm space-y-4">
          <OrderProgress status={open.status} delivery={open.delivery_method} />
          <p>{open.customer_name} · {open.customer_phone ?? 'sin celular'} · {open.customer_email}</p>
          <p>{DELIVERY_LABEL[open.delivery_method]}{open.delivery_address ? ` — ${open.delivery_address}` : ''}</p>
          {open.notes && <p className="text-stone-600">Observación del cliente: {open.notes}</p>}
          <ul>{open.order_items.map(i => <li key={i.id}>{i.quantity} × {i.product_name} ({i.size}/{i.color}) — {money(i.line_total)}</li>)}</ul>
          <p className="text-right">Subtotal {money(open.subtotal)} · Desc. {money(open.discount)} · Envío {money(open.shipping)} · <b>Total {money(open.total)}</b></p>
          <div className="border-t pt-4 grid sm:grid-cols-2 gap-3">
            <div><p className="font-medium mb-1">Pago: {PAYMENT_LABEL[open.payment_method]} ({PAY_STATUS_LABEL[open.payment_status]})</p>
              {open.payment_status !== 'paid'
                ? <button className="btn-dark" disabled={open.status === 'cancelled'} onClick={() => run(supabase.rpc('set_payment_status', { p_order: open.id, p_status: 'paid' }), 'Pago confirmado')}>Confirmar pago recibido</button>
                : <button className="btn-line" onClick={() => confirm('¿Marcar el pago como pendiente?') && run(supabase.rpc('set_payment_status', { p_order: open.id, p_status: 'pending' }), 'Pago marcado como pendiente')}>Marcar como pendiente</button>}</div>
            <div><p className="font-medium mb-1">Cambiar estado</p>
              <select className="input" value={newStatus} onChange={e => setNewStatus(e.target.value)} disabled={open.status === 'cancelled'}>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <input className="input mt-2" placeholder="Nota del cambio (opcional)" value={note} onChange={e => setNote(e.target.value)} />
              <button className="btn-dark mt-2" disabled={newStatus === open.status || open.status === 'cancelled'} onClick={changeStatus}>Actualizar estado</button></div>
          </div>
          <div><p className="font-medium mb-1">Observaciones internas</p>
            <textarea className="input" rows={2} value={adminNotes} onChange={e => setAdminNotes(e.target.value)} />
            <button className="btn-line mt-2" onClick={() => run(supabase.rpc('set_admin_notes', { p_order: open.id, p_notes: adminNotes }), 'Notas guardadas')}>Guardar notas</button></div>
          <details className="text-xs"><summary className="cursor-pointer">Historial de estados</summary>
            <ul className="mt-2 space-y-1">{[...open.order_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(h => (
              <li key={h.id}>{new Date(h.created_at).toLocaleString('es-PE')} — {STATUS_LABEL[h.status]}{h.note ? `: ${h.note}` : ''}</li>))}</ul></details>
        </div>
      </Modal>}
    </div>
  )
}
