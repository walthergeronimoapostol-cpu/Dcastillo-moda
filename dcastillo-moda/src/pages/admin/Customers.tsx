import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { money } from '../../lib/format'
import Modal from '../../components/Modal'
import { STATUS_LABEL } from '../../lib/orders'

interface Prof { id: string; full_name: string; email: string | null; phone: string | null; created_at: string; is_demo: boolean }
interface Ord { id: string; code: string; user_id: string; total: number; status: string; payment_status: string; created_at: string }
interface Inq { id: string; name: string; email: string; message: string; is_resolved: boolean; created_at: string }

export default function Customers() {
  const [tab, setTab] = useState<'c' | 'q'>('c')
  const [profs, setProfs] = useState<Prof[]>([]); const [orders, setOrders] = useState<Ord[]>([]); const [inq, setInq] = useState<Inq[]>([])
  const [q, setQ] = useState(''); const [sel, setSel] = useState<Prof | null>(null)
  const load = async () => {
    const [a, b, c] = await Promise.all([supabase.from('profiles').select('id,full_name,email,phone,created_at,is_demo').eq('role', 'customer').order('created_at', { ascending: false }),
      supabase.from('orders').select('id,code,user_id,total,status,payment_status,created_at').order('created_at', { ascending: false }).limit(1000),
      supabase.from('customer_inquiries').select('*').order('created_at', { ascending: false })])
    setProfs(a.data ?? []); setOrders(b.data ?? []); setInq(c.data ?? [])
  }
  useEffect(() => { load() }, [])
  const stats = (id: string) => { const o = orders.filter(x => x.user_id === id); const paid = o.filter(x => x.payment_status === 'paid' && x.status !== 'cancelled'); return { n: o.length, total: paid.reduce((s, x) => s + x.total, 0), nPaid: paid.length, list: o } }
  const rows = profs.filter(p => !q || (p.full_name + (p.email ?? '')).toLowerCase().includes(q.toLowerCase()))
  const resolve = async (i: Inq) => { await supabase.from('customer_inquiries').update({ is_resolved: !i.is_resolved }).eq('id', i.id); load() }

  return (
    <div>
      <h1 className="font-display text-3xl mb-4">Clientes</h1>
      <div className="flex gap-6 border-b mb-6 text-sm">{([['c', 'Clientes'], ['q', `Consultas (${inq.filter(i => !i.is_resolved).length} nuevas)`]] as const).map(([k, l]) => (
        <button key={k} onClick={() => setTab(k)} className={`pb-2 ${tab === k ? 'border-b-2 border-ink font-medium' : 'text-stone-500'}`}>{l}</button>))}</div>
      {tab === 'c' && <>
        <input className="input w-64 mb-4" placeholder="Buscar nombre o correo" value={q} onChange={e => setQ(e.target.value)} />
        <table className="w-full text-sm bg-white border"><thead className="bg-stone-100 text-left"><tr><th className="p-3">Cliente</th><th>Celular</th><th>Pedidos</th><th>Compras confirmadas</th><th></th></tr></thead>
          <tbody>{rows.map(p => { const s = stats(p.id); return (<tr key={p.id} className="border-t cursor-pointer hover:bg-stone-50" onClick={() => setSel(p)}>
            <td className="p-3">{p.full_name || '—'}{p.is_demo && <span className="ml-2 text-[10px] bg-sand px-1">DEMO</span>}<br /><span className="text-xs text-stone-500">{p.email}</span></td>
            <td>{p.phone ?? '—'}</td><td>{s.n}</td><td>{money(s.total)}</td><td>{s.nPaid >= 3 && <span className="text-xs bg-gold text-white px-2 py-0.5">Frecuente</span>}</td></tr>) })}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-stone-500">Sin clientes</td></tr>}</tbody></table></>}
      {tab === 'q' && <div className="space-y-3">{inq.map(i => (<div key={i.id} className="bg-white border p-4 text-sm">
        <div className="flex justify-between"><p className="font-medium">{i.name} · {i.email}</p><p className="text-xs text-stone-500">{new Date(i.created_at).toLocaleString('es-PE')}</p></div>
        <p className="my-2">{i.message}</p><button className="underline text-xs" onClick={() => resolve(i)}>{i.is_resolved ? 'Marcar como pendiente' : 'Marcar como atendida'}</button></div>))}
        {inq.length === 0 && <p className="text-stone-500">Sin consultas.</p>}</div>}
      {sel && <Modal title={sel.full_name || 'Cliente'} onClose={() => setSel(null)}>
        <p className="text-sm mb-4">{sel.email} · {sel.phone ?? 'sin celular'} · registrado el {new Date(sel.created_at).toLocaleDateString('es-PE')}</p>
        <ul className="text-sm divide-y">{stats(sel.id).list.map(o => (<li key={o.id} className="py-2 flex justify-between"><span>{o.code} · {new Date(o.created_at).toLocaleDateString('es-PE')}</span><span>{money(o.total)} · {STATUS_LABEL[o.status]}</span></li>))}
          {stats(sel.id).list.length === 0 && <li className="py-2 text-stone-500">Sin pedidos</li>}</ul></Modal>}
    </div>
  )
}
