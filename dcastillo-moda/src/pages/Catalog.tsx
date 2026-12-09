import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import ProductCard from '../components/ProductCard'
import { totalStock } from '../lib/format'

export default function Catalog() {
  const [sp, setSp] = useSearchParams()
  const { products, categories, loading, error, priceOf } = useCatalog()
  const [maxPrice, setMaxPrice] = useState(500)
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [onlyStock, setOnlyStock] = useState(false)
  const [sort, setSort] = useState('new')
  const q = (sp.get('q') ?? '').toLowerCase()
  const cat = sp.get('cat') ?? ''
  const onlyNew = sp.get('nuevo') === '1'
  const onlyOffer = sp.get('oferta') === '1'

  const sizes = useMemo(() => [...new Set(products.flatMap(p => p.product_variants.map(v => v.size)))], [products])
  const colors = useMemo(() => [...new Set(products.flatMap(p => p.product_variants.map(v => v.color)))].sort(), [products])

  const list = useMemo(() => {
    const r = products.filter(p =>
      (!q || p.name.toLowerCase().includes(q)) &&
      (!cat || p.categories?.slug === cat) &&
      priceOf(p) <= maxPrice &&
      (!size || p.product_variants.some(v => v.size === size && v.stock > 0)) &&
      (!color || p.product_variants.some(v => v.color === color && v.stock > 0)) &&
      (!onlyStock || totalStock(p) > 0) &&
      (!onlyNew || p.is_new) && (!onlyOffer || priceOf(p) < p.price))
    const by: Record<string, (a: typeof r[0], b: typeof r[0]) => number> = {
      low: (a, b) => priceOf(a) - priceOf(b),
      high: (a, b) => priceOf(b) - priceOf(a),
      new: (a, b) => b.created_at.localeCompare(a.created_at),
    }
    return [...r].sort(by[sort])
  }, [products, q, cat, maxPrice, size, color, onlyStock, onlyNew, onlyOffer, sort, priceOf])

  const setParam = (k: string, v: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n) }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 grid md:grid-cols-[220px_1fr] gap-8">
      <aside className="space-y-5 text-sm">
        <h1 className="font-display text-3xl">Catálogo</h1>
        <label className="block">Categoría
          <select className="input mt-1" value={cat} onChange={e => setParam('cat', e.target.value)}>
            <option value="">Todas</option>
            {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select></label>
        <label className="block">Precio máximo: S/ {maxPrice}
          <input type="range" min={20} max={500} step={10} value={maxPrice} onChange={e => setMaxPrice(+e.target.value)} className="w-full accent-black" /></label>
        <label className="block">Talla
          <select className="input mt-1" value={size} onChange={e => setSize(e.target.value)}>
            <option value="">Todas</option>{sizes.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="block">Color
          <select className="input mt-1" value={color} onChange={e => setColor(e.target.value)}>
            <option value="">Todos</option>{colors.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={onlyStock} onChange={e => setOnlyStock(e.target.checked)} /> Solo disponibles</label>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={onlyNew} onChange={e => setParam('nuevo', e.target.checked ? '1' : '')} /> Productos nuevos</label>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={onlyOffer} onChange={e => setParam('oferta', e.target.checked ? '1' : '')} /> En oferta</label>
      </aside>
      <section>
        <div className="flex justify-between items-center mb-6 text-sm">
          <p>{list.length} productos</p>
          <select className="input w-auto" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="new">Novedades</option><option value="low">Menor precio</option><option value="high">Mayor precio</option>
          </select>
        </div>
        {error && <p className="text-red-600 text-sm">Error al cargar: {error}</p>}
        {loading ? <p className="text-stone-500">Cargando…</p> :
          list.length === 0 ? <p className="text-stone-500">No hay productos con esos filtros.</p> :
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8">
            {list.map(p => <ProductCard key={p.id} p={p} price={priceOf(p)} />)}
          </div>}
      </section>
    </div>
  )
}
