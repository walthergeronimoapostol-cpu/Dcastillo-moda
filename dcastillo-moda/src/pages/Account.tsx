import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { money } from '../lib/format'
import { ORDER_SELECT, PAYMENT_LABEL, PAY_STATUS_LABEL, STATUS_LABEL, DELIVERY_LABEL, type Order } from '../lib/orders'
import OrderProgress from '../components/OrderProgress'

interface Addr { id: string; label: string; address_line: string }

export default function Account() {
  const { session, loading } = useAuth()
  const [tab, setTab] = useState<'orders' | 'data' | 'addr'>('orders')
  const [orders, setOrders] = useState<Order[]>([])
  const [name, setName] = useState(''); const [phone, setPhone] = useState('')
  const [addrs, setAddrs] = useState<Addr[]>([]); const [label, setLabel] = useState('Casa'); const [line, setLine] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const uid = session?.user.id

  const loadOrders = useCallback(async () => {
    const { data } = await supabase.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false })
    setOrders((data ?? []) as unknown as Order[])
  }, [])
  const loadAddrs = useCallback(async () => {
    const { data } = await supabase.from('addresses').select('id,label,address_line').order('created_at'); setAddrs(data ?? [])
  }, [])

  useEffect(() => {
    if (!uid) return
    loadOrders(); loadAddrs()
    supabase.from('profiles').select('full_name,phone').eq('id', uid).single().then(({ data }) => { setName(data?.full_name ?? ''); setPhone(data?.phone ?? '') })
    // Seguimiento en vivo: cuando el administrador cambia el estado, se actualiza aquí
    const ch = supabase.channel('my-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, loadOrders)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_status_history' }, loadOrders).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [uid, loadOrders, loadAddrs])

  if (loading) return null
  if (!session) return <Navigate to="/ingresar" replace />

  const saveProfile = async () => {
    if (name.trim().length < 3) return setMsg('Ingresa tu nombre completo')
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim() || null }).eq('id', uid!)
    setMsg(error ? error.message : 'Datos actualizados')
  }
  const addAddr = async () => {
    if (line.trim().length < 5) return setMsg('Dirección demasiado corta')
    const { error } = await supabase.from('addresses').insert({ user_id: uid, label: label.trim() || 'Casa', address_line: line.trim() })
    if (error) return setMsg(error.message)
    setLine(''); setMsg(null); loadAddrs()
  }
  const delAddr = async (id: string) => { if (confirm('¿Eliminar esta dirección?')) { await supabase.from('addresses').delete().eq('id', id); loadAddrs() } }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl mb-6">Mi cuenta</h1>
      <div className="flex gap-6 border-b mb-6 text-sm">
        {([['orders', 'Mis pedidos'], ['data', 'Mis datos'], ['addr', 'Direcciones']] as const).map(([k, l]) => (
          <button key={k} onClick={() => { setTab(k); setMsg(null) }} className={`pb-2 ${tab === k ? 'border-b-2 border-ink font-medium' : 'text-stone-500'}`}>{l}</button>))}
      </div>
      {msg && <p className="text-sm text-stone-600 mb-4">{msg}</p>}

      {tab === 'orders' && (orders.length === 0 ? <p className="text-stone-500">Aún no tienes pedidos.</p> :
        <div className="space-y-6">{orders.map(o => (
          <div key={o.id} className="border p-5 text-sm">
            <div className="flex justify-between flex-wrap gap-2 mb-4">
              <div><p className="font-medium">{o.code}</p><p className="text-xs text-stone-500">{new Date(o.created_at).toLocaleString('es-PE')}</p></div>
              <div className="text-right"><p className="font-medium">{money(o.total)}</p><p className="text-xs text-stone-500">{STATUS_LABEL[o.status]} · {PAY_STATUS_LABEL[o.payment_status]}</p></div>
            </div>
            <OrderProgress status={o.status} delivery={o.delivery_method} />
            <ul className="mt-4 text-stone-600">{o.order_items.map(i => <li key={i.id}>{i.quantity} × {i.product_name} ({i.size}/{i.color}) — {money(i.line_total)}</li>)}</ul>
            <p className="mt-3 text-xs text-stone-500">{DELIVERY_LABEL[o.delivery_method]}{o.delivery_address ? ` · ${o.delivery_address}` : ''} · {PAYMENT_LABEL[o.payment_method]}</p>
            <details className="mt-3 text-xs"><summary className="cursor-pointer">Historial</summary>
              <ul className="mt-2 space-y-1">{[...o.order_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(h => (
                <li key={h.id}>{new Date(h.created_at).toLocaleString('es-PE')} — {STATUS_LABEL[h.status]}{h.note ? `: ${h.note}` : ''}</li>))}</ul></details>
          </div>))}</div>)}

      {tab === 'data' && <div className="max-w-sm space-y-3 text-sm">
        <label className="block">Nombres y apellidos<input className="input mt-1" value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block">Celular<input className="input mt-1" value={phone} onChange={e => setPhone(e.target.value)} /></label>
        <p className="text-xs text-stone-500">Correo: {session.user.email}</p>
        <button className="btn-dark" onClick={saveProfile}>Guardar</button></div>}

      {tab === 'addr' && <div className="max-w-lg text-sm">
        <ul className="divide-y mb-6">{addrs.map(a => <li key={a.id} className="py-2 flex justify-between"><span><b>{a.label}:</b> {a.address_line}</span>
          <button className="underline text-xs" onClick={() => delAddr(a.id)}>Eliminar</button></li>)}
          {addrs.length === 0 && <li className="py-2 text-stone-500">Sin direcciones guardadas.</li>}</ul>
        <div className="flex gap-2"><input className="input w-28" value={label} onChange={e => setLabel(e.target.value)} />
          <input className="input" placeholder="Dirección" value={line} onChange={e => setLine(e.target.value)} />
          <button className="btn-dark" onClick={addAddr}>Agregar</button></div></div>}
    </div>
  )
}
