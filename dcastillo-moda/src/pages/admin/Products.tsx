import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { money } from '../../lib/format'
import Modal from '../../components/Modal'

interface Row {
  id: string; sku: string; name: string; category_id: string | null; description: string | null; material: string | null
  price: number; sale_price: number | null; min_stock: number; is_featured: boolean; is_new: boolean; is_active: boolean; is_demo: boolean
  categories: { name: string } | null
  product_images: { id: string; url: string; storage_path: string | null; sort_order: number }[]
  product_variants: { id: string; size: string; color: string; stock: number; is_active: boolean }[]
  product_costs: { unit_cost: number }[] | { unit_cost: number } | null
}
interface Cat { id: string; name: string }
interface NewVariant { size: string; color: string; stock: number }

const SELECT = '*, categories(name), product_images(id,url,storage_path,sort_order), product_variants(id,size,color,stock,is_active), product_costs(unit_cost)'
const costOf = (r: Row) => Array.isArray(r.product_costs) ? r.product_costs[0]?.unit_cost : r.product_costs?.unit_cost

export default function Products() {
  const [rows, setRows] = useState<Row[]>([])
  const [cats, setCats] = useState<Cat[]>([])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from('products').select(SELECT).order('created_at', { ascending: false }),
      supabase.from('categories').select('id,name').order('sort_order')])
    if (p.error) setToast({ ok: false, text: p.error.message })
    setRows((p.data ?? []) as unknown as Row[]); setCats((c.data ?? []) as Cat[])
  }, [])
  useEffect(() => { load() }, [load])

  const notify = (ok: boolean, text: string) => { setToast({ ok, text }); setTimeout(() => setToast(null), 4000) }

  const toggle = async (r: Row) => {
    const { error } = await supabase.from('products').update({ is_active: !r.is_active }).eq('id', r.id)
    error ? notify(false, error.message) : (notify(true, r.is_active ? 'Producto desactivado' : 'Producto activado'), load())
  }

  const remove = async (r: Row) => {
    const { count } = await supabase.from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', r.id)
    if ((count ?? 0) > 0) {
      if (!confirm(`"${r.name}" tiene pedidos asociados. Se desactivará en lugar de eliminarse para conservar el historial. ¿Continuar?`)) return
      return toggle({ ...r, is_active: true })
    }
    if (!confirm(`¿Eliminar "${r.name}" definitivamente? Esta acción no se puede deshacer.`)) return
    const paths = r.product_images.map(i => i.storage_path).filter(Boolean) as string[]
    if (paths.length) await supabase.storage.from('product-images').remove(paths)
    const { error } = await supabase.from('products').delete().eq('id', r.id)
    error ? notify(false, error.message) : (notify(true, 'Producto eliminado'), load())
  }

  const list = rows.filter(r => !q || (r.name + r.sku).toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <h1 className="font-display text-3xl">Productos</h1>
        <div className="flex gap-3">
          <div className="relative"><Search size={14} className="absolute left-3 top-3 text-stone-400" />
            <input className="input pl-8" placeholder="Buscar nombre o SKU" value={q} onChange={e => setQ(e.target.value)} /></div>
          <button className="btn-dark" onClick={() => setEditing('new')}><Plus size={16} />Nuevo</button>
        </div>
      </div>
      {toast && <p className={`mb-4 text-sm ${toast.ok ? 'text-green-700' : 'text-red-600'}`}>{toast.text}</p>}
      <table className="w-full text-sm bg-white border">
        <thead className="bg-stone-100 text-left"><tr>
          <th className="p-3">Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          {list.map(r => {
            const st = r.product_variants.filter(v => v.is_active).reduce((a, v) => a + v.stock, 0)
            const img = [...r.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url
            return (
              <tr key={r.id} className="border-t">
                <td className="p-3 flex items-center gap-3">
                  <div className="w-10 h-12 bg-sand shrink-0">{img && <img src={img} alt="" className="w-full h-full object-cover" />}</div>
                  <div><p className="font-medium">{r.name}{r.is_demo && <span className="ml-2 text-[10px] bg-sand px-1">DEMO</span>}</p><p className="text-xs text-stone-500">{r.sku}</p></div></td>
                <td>{r.categories?.name ?? '—'}</td>
                <td>{r.sale_price ? <><s className="text-stone-400 mr-1">{money(r.price)}</s>{money(r.sale_price)}</> : money(r.price)}</td>
                <td className={st === 0 ? 'text-red-600' : ''}>{st === 0 ? 'Agotado' : st}</td>
                <td><button onClick={() => toggle(r)} className={`text-xs px-2 py-1 border ${r.is_active ? 'border-green-600 text-green-700' : 'text-stone-400'}`}>{r.is_active ? 'Activo' : 'Inactivo'}</button></td>
                <td className="whitespace-nowrap pr-3 text-right">
                  <button className="p-2" onClick={() => setEditing(r)} aria-label="Editar"><Pencil size={15} /></button>
                  <button className="p-2" onClick={() => remove(r)} aria-label="Eliminar"><Trash2 size={15} /></button></td>
              </tr>)
          })}
          {list.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-stone-500">Sin resultados</td></tr>}
        </tbody>
      </table>
      {editing && <ProductForm row={editing === 'new' ? null : editing} cats={cats}
        onClose={() => setEditing(null)} onSaved={msg => { setEditing(null); notify(true, msg); load() }} />}
    </div>
  )
}

function ProductForm({ row, cats, onClose, onSaved }: { row: Row | null; cats: Cat[]; onClose: () => void; onSaved: (m: string) => void }) {
  const [f, setF] = useState({
    sku: row?.sku ?? '', name: row?.name ?? '', category_id: row?.category_id ?? '', description: row?.description ?? '',
    material: row?.material ?? '', price: String(row?.price ?? ''), sale_price: row?.sale_price ? String(row.sale_price) : '',
    unit_cost: row ? String(costOf(row) ?? '') : '', min_stock: String(row?.min_stock ?? 3),
    is_featured: row?.is_featured ?? false, is_new: row?.is_new ?? false, is_active: row?.is_active ?? true,
  })
  const [vars, setVars] = useState<NewVariant[]>(row ? [] : [{ size: 'M', color: 'Negro', stock: 5 }])
  const [files, setFiles] = useState<File[]>([])
  const [images, setImages] = useState(row?.product_images ?? [])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: string, v: string | boolean) => setF(o => ({ ...o, [k]: v }))

  const pickFiles = (list: FileList | null) => {
    const ok: File[] = []
    for (const file of Array.from(list ?? [])) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setErr('Solo se permiten JPG, PNG o WebP'); continue }
      if (file.size > 3 * 1024 * 1024) { setErr('Cada imagen debe pesar máximo 3 MB'); continue }
      ok.push(file)
    }
    setFiles(o => [...o, ...ok])
  }

  const removeImage = async (img: typeof images[0]) => {
    if (!confirm('¿Eliminar esta fotografía?')) return
    if (img.storage_path) await supabase.storage.from('product-images').remove([img.storage_path])
    const { error } = await supabase.from('product_images').delete().eq('id', img.id)
    if (error) return setErr(error.message)
    setImages(o => o.filter(i => i.id !== img.id))
  }

  const save = async () => {
    setErr(null)
    const price = Number(f.price), sale = f.sale_price ? Number(f.sale_price) : null
    if (!f.sku.trim() || f.name.trim().length < 2) return setErr('SKU y nombre son obligatorios')
    if (!(price >= 0) || f.price === '') return setErr('Precio no válido')
    if (sale !== null && !(sale >= 0 && sale < price)) return setErr('El precio promocional debe ser menor al precio normal')
    if (vars.some(v => !v.size.trim() || !v.color.trim() || v.stock < 0 || !Number.isInteger(v.stock))) return setErr('Revisa tallas, colores y stock (enteros ≥ 0)')
    setBusy(true)
    try {
      const payload = {
        sku: f.sku.trim(), name: f.name.trim(), category_id: f.category_id || null, description: f.description,
        material: f.material || null, price, sale_price: sale, min_stock: Number(f.min_stock) || 0,
        is_featured: f.is_featured, is_new: f.is_new, is_active: f.is_active,
      }
      let id = row?.id
      if (id) { const { error } = await supabase.from('products').update(payload).eq('id', id); if (error) throw error }
      else { const { data, error } = await supabase.from('products').insert(payload).select('id').single(); if (error) throw error; id = data.id as string }

      if (f.unit_cost !== '') {
        const { error } = await supabase.from('product_costs').upsert({ product_id: id, unit_cost: Number(f.unit_cost) }); if (error) throw error
      }
      for (const v of vars) {
        const { data, error } = await supabase.from('product_variants').insert({ product_id: id, size: v.size.trim(), color: v.color.trim() }).select('id').single()
        if (error) throw error
        if (v.stock > 0) {
          const r = await supabase.rpc('adjust_stock', { p_variant: data.id, p_delta: v.stock, p_type: 'initial', p_reason: 'Stock inicial' }); if (r.error) throw r.error
        }
      }
      let order = images.length
      for (const file of files) {
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
        const path = `${id}/${crypto.randomUUID()}.${ext}`
        const up = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type }); if (up.error) throw up.error
        const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
        const { error } = await supabase.from('product_images').insert({ product_id: id, url, storage_path: path, sort_order: order++ }); if (error) throw error
      }
      onSaved(row ? 'Producto actualizado' : 'Producto creado')
    } catch (e) {
      setErr(e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Error al guardar')
    } finally { setBusy(false) }
  }

  return (
    <Modal title={row ? 'Editar producto' : 'Nuevo producto'} onClose={onClose}>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <label>SKU<input className="input mt-1" value={f.sku} onChange={e => set('sku', e.target.value)} /></label>
        <label>Nombre<input className="input mt-1" value={f.name} onChange={e => set('name', e.target.value)} /></label>
        <label>Categoría<select className="input mt-1" value={f.category_id} onChange={e => set('category_id', e.target.value)}>
          <option value="">Sin categoría</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Material<input className="input mt-1" value={f.material} onChange={e => set('material', e.target.value)} /></label>
        <label>Precio (S/)<input className="input mt-1" type="number" step="0.01" min="0" value={f.price} onChange={e => set('price', e.target.value)} /></label>
        <label>Precio promocional (S/)<input className="input mt-1" type="number" step="0.01" min="0" value={f.sale_price} onChange={e => set('sale_price', e.target.value)} /></label>
        <label>Costo unitario (privado)<input className="input mt-1" type="number" step="0.01" min="0" value={f.unit_cost} onChange={e => set('unit_cost', e.target.value)} /></label>
        <label>Stock mínimo<input className="input mt-1" type="number" min="0" value={f.min_stock} onChange={e => set('min_stock', e.target.value)} /></label>
        <label className="sm:col-span-2">Descripción<textarea className="input mt-1" rows={3} value={f.description} onChange={e => set('description', e.target.value)} /></label>
        <div className="sm:col-span-2 flex gap-6">
          <label className="flex gap-2"><input type="checkbox" checked={f.is_featured} onChange={e => set('is_featured', e.target.checked)} />Destacado</label>
          <label className="flex gap-2"><input type="checkbox" checked={f.is_new} onChange={e => set('is_new', e.target.checked)} />Nuevo</label>
          <label className="flex gap-2"><input type="checkbox" checked={f.is_active} onChange={e => set('is_active', e.target.checked)} />Activo</label>
        </div>
      </div>

      <h3 className="font-medium mt-6 mb-2 text-sm">{row ? 'Agregar variantes nuevas' : 'Variantes (talla, color, stock inicial)'}</h3>
      {row && <p className="text-xs text-stone-500 mb-2">Las existencias de variantes ya creadas se modifican en Inventario, para dejar historial.</p>}
      {vars.map((v, i) => (
        <div key={i} className="flex gap-2 mb-2">
          <input className="input" placeholder="Talla" value={v.size} onChange={e => setVars(o => o.map((x, j) => j === i ? { ...x, size: e.target.value } : x))} />
          <input className="input" placeholder="Color" value={v.color} onChange={e => setVars(o => o.map((x, j) => j === i ? { ...x, color: e.target.value } : x))} />
          <input className="input w-24" type="number" min="0" value={v.stock} onChange={e => setVars(o => o.map((x, j) => j === i ? { ...x, stock: Number(e.target.value) } : x))} />
          <button className="px-2" onClick={() => setVars(o => o.filter((_, j) => j !== i))} aria-label="Quitar"><Trash2 size={15} /></button>
        </div>))}
      <button className="text-sm underline" onClick={() => setVars(o => [...o, { size: '', color: '', stock: 0 }])}>+ Agregar variante</button>

      <h3 className="font-medium mt-6 mb-2 text-sm">Fotografías (JPG/PNG/WebP, máx. 3 MB)</h3>
      <div className="flex gap-2 flex-wrap mb-2">
        {images.map(i => (<div key={i.id} className="relative w-16 h-20"><img src={i.url} alt="" className="w-full h-full object-cover" />
          <button className="absolute -top-1 -right-1 bg-red-600 text-white w-5 h-5 text-xs rounded-full" onClick={() => removeImage(i)}>×</button></div>))}
        {files.map((fl, i) => (<div key={i} className="relative w-16 h-20"><img src={URL.createObjectURL(fl)} alt="" className="w-full h-full object-cover opacity-70" />
          <button className="absolute -top-1 -right-1 bg-stone-700 text-white w-5 h-5 text-xs rounded-full" onClick={() => setFiles(o => o.filter((_, j) => j !== i))}>×</button></div>))}
      </div>
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { pickFiles(e.target.files); e.target.value = '' }} className="text-sm" />

      {err && <p className="text-red-600 text-sm mt-4">{err}</p>}
      <div className="flex justify-end gap-3 mt-6">
        <button className="btn-line" onClick={onClose}>Cancelar</button>
        <button className="btn-dark" disabled={busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </Modal>
  )
}
