import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { uploadSiteImage } from '../../lib/upload'
import Modal from '../../components/Modal'

interface Promo { id: string; name: string; code: string | null; discount_type: 'percent' | 'fixed'; discount_value: number; starts_at: string; ends_at: string; is_active: boolean; banner_url: string | null; is_demo: boolean; promotion_products: { product_id: string }[] }
const local = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) }
const state = (p: Promo) => { const n = Date.now(); return !p.is_active ? 'Inactiva' : n < Date.parse(p.starts_at) ? 'Programada' : n > Date.parse(p.ends_at) ? 'Vencida' : 'Vigente' }

export default function Promotions() {
  const [list, setList] = useState<Promo[]>([])
  const [prods, setProds] = useState<{ id: string; name: string }[]>([])
  const [edit, setEdit] = useState<Promo | 'new' | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([supabase.from('promotions').select('*, promotion_products(product_id)').order('created_at', { ascending: false }),
      supabase.from('products').select('id,name').order('name')])
    setList((a.data ?? []) as Promo[]); setProds(b.data ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  const toggle = async (p: Promo) => { const { error } = await supabase.from('promotions').update({ is_active: !p.is_active }).eq('id', p.id); setMsg({ ok: !error, text: error?.message ?? 'Promoción actualizada' }); load() }
  const del = async (p: Promo) => { if (!confirm(`¿Eliminar la promoción "${p.name}"?`)) return; const { error } = await supabase.from('promotions').delete().eq('id', p.id); setMsg({ ok: !error, text: error?.message ?? 'Promoción eliminada' }); load() }

  return (
    <div>
      <div className="flex justify-between items-center mb-6"><h1 className="font-display text-3xl">Promociones</h1>
        <button className="btn-dark" onClick={() => setEdit('new')}><Plus size={16} />Nueva</button></div>
      {msg && <p className={`text-sm mb-3 ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <table className="w-full text-sm bg-white border"><thead className="bg-stone-100 text-left"><tr><th className="p-3">Nombre</th><th>Código</th><th>Descuento</th><th>Vigencia</th><th>Productos</th><th>Estado</th><th></th></tr></thead>
        <tbody>{list.map(p => (<tr key={p.id} className="border-t">
          <td className="p-3">{p.name}{p.is_demo && <span className="ml-2 text-[10px] bg-sand px-1">DEMO</span>}</td><td>{p.code ?? 'Automática'}</td>
          <td>{p.discount_type === 'percent' ? `${p.discount_value}%` : `S/ ${p.discount_value}`}</td>
          <td className="text-xs">{new Date(p.starts_at).toLocaleDateString('es-PE')} → {new Date(p.ends_at).toLocaleDateString('es-PE')}</td>
          <td>{p.code ? 'Todo el pedido' : p.promotion_products.length}</td>
          <td><button className="text-xs border px-2 py-1" onClick={() => toggle(p)}>{state(p)}</button></td>
          <td className="text-right pr-3 whitespace-nowrap"><button className="p-2" onClick={() => setEdit(p)}><Pencil size={15} /></button><button className="p-2" onClick={() => del(p)}><Trash2 size={15} /></button></td></tr>))}
          {list.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-stone-500">Sin promociones</td></tr>}</tbody></table>
      {edit && <PromoForm promo={edit === 'new' ? null : edit} prods={prods} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setMsg({ ok: true, text: 'Promoción guardada' }); load() }} />}
    </div>
  )
}

function PromoForm({ promo, prods, onClose, onSaved }: { promo: Promo | null; prods: { id: string; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: promo?.name ?? '', code: promo?.code ?? '', type: promo?.discount_type ?? 'percent', value: String(promo?.discount_value ?? ''),
    starts: local(promo?.starts_at ?? new Date().toISOString()), ends: local(promo?.ends_at ?? new Date(Date.now() + 30 * 86400000).toISOString()), active: promo?.is_active ?? true, banner: promo?.banner_url ?? '' })
  const [sel, setSel] = useState<Set<string>>(new Set(promo?.promotion_products.map(x => x.product_id)))
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const set = (k: string, v: string | boolean) => setF(o => ({ ...o, [k]: v }))
  const save = async () => {
    setErr(null); const value = Number(f.value); const code = f.code.trim().toUpperCase() || null
    if (f.name.trim().length < 2) return setErr('Ingresa un nombre')
    if (!(value > 0) || (f.type === 'percent' && value > 100)) return setErr('Descuento no válido')
    if (new Date(f.ends) <= new Date(f.starts)) return setErr('La fecha de fin debe ser posterior al inicio')
    if (!code && sel.size === 0) return setErr('Selecciona al menos un producto (o define un código de descuento)')
    setBusy(true)
    try {
      const row = { name: f.name.trim(), code, discount_type: f.type, discount_value: value, starts_at: new Date(f.starts).toISOString(), ends_at: new Date(f.ends).toISOString(), is_active: f.active, banner_url: f.banner || null }
      let id = promo?.id
      if (id) { const { error } = await supabase.from('promotions').update(row).eq('id', id); if (error) throw error }
      else { const { data, error } = await supabase.from('promotions').insert(row).select('id').single(); if (error) throw error; id = data.id as string }
      await supabase.from('promotion_products').delete().eq('promotion_id', id)
      if (!code && sel.size) { const { error } = await supabase.from('promotion_products').insert([...sel].map(pid => ({ promotion_id: id, product_id: pid }))); if (error) throw error }
      onSaved()
    } catch (e) { setErr((e as { message?: string }).message ?? 'Error al guardar') } finally { setBusy(false) }
  }
  return (
    <Modal title={promo ? 'Editar promoción' : 'Nueva promoción'} onClose={onClose}>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <label>Nombre<input className="input mt-1" value={f.name} onChange={e => set('name', e.target.value)} /></label>
        <label>Código (vacío = automática)<input className="input mt-1" value={f.code} onChange={e => set('code', e.target.value)} /></label>
        <label>Tipo<select className="input mt-1" value={f.type} onChange={e => set('type', e.target.value)}><option value="percent">Porcentaje (%)</option><option value="fixed">Importe fijo (S/)</option></select></label>
        <label>Valor<input className="input mt-1" type="number" min="0" step="0.01" value={f.value} onChange={e => set('value', e.target.value)} /></label>
        <label>Inicio<input className="input mt-1" type="datetime-local" value={f.starts} onChange={e => set('starts', e.target.value)} /></label>
        <label>Fin<input className="input mt-1" type="datetime-local" value={f.ends} onChange={e => set('ends', e.target.value)} /></label>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={f.active} onChange={e => set('active', e.target.checked)} />Activa</label>
        <label>Banner (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; try { set('banner', await uploadSiteImage(file, 'banners')) } catch (x) { setErr((x as Error).message) } }} />
          {f.banner && <img src={f.banner} alt="" className="h-12 mt-1" />}</label>
      </div>
      {!f.code.trim() && <div className="mt-4"><p className="text-sm font-medium mb-1">Productos participantes ({sel.size})</p>
        <div className="max-h-48 overflow-y-auto border p-2 text-sm grid sm:grid-cols-2">{prods.map(p => (<label key={p.id} className="flex gap-2"><input type="checkbox" checked={sel.has(p.id)} onChange={() => setSel(o => { const n = new Set(o); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n })} />{p.name}</label>))}</div></div>}
      {f.code.trim() && <p className="text-xs text-stone-500 mt-3">Los códigos se aplican al subtotal del pedido completo.</p>}
      {err && <p className="text-red-600 text-sm mt-3">{err}</p>}
      <div className="flex justify-end gap-3 mt-6"><button className="btn-line" onClick={onClose}>Cancelar</button><button className="btn-dark" disabled={busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar'}</button></div>
    </Modal>)
}
