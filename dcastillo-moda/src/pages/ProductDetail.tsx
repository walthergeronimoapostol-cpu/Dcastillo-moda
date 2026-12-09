import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { useCart } from '../context/CartContext'
import ProductCard from '../components/ProductCard'
import { money } from '../lib/format'

export default function ProductDetail() {
  const { id } = useParams()
  const { products, loading, priceOf } = useCatalog()
  const { add } = useCart()
  const p = products.find(x => x.id === id)
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [qty, setQty] = useState(1)
  const [img, setImg] = useState(0)
  const [added, setAdded] = useState(false)

  const variants = p?.product_variants.filter(v => v.is_active) ?? []
  const sizes = useMemo(() => [...new Set(variants.map(v => v.size))], [variants])
  const colors = useMemo(() => [...new Set(variants.map(v => v.color))], [variants])
  const variant = variants.find(v => v.size === size && v.color === color)
  const stockOf = (s: string, c: string) => variants.find(v => v.size === s && v.color === c)?.stock ?? 0

  if (loading) return <p className="p-10 text-center text-stone-500">Cargando…</p>
  if (!p) return <p className="p-10 text-center">Producto no encontrado. <Link className="underline" to="/catalogo">Volver al catálogo</Link></p>

  const price = priceOf(p)
  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)
  const canAdd = !!variant && variant.stock > 0 && qty <= variant.stock
  const related = products.filter(x => x.category_id === p.category_id && x.id !== p.id).slice(0, 4)

  const addToCart = () => {
    if (!variant || !canAdd) return
    add({ variantId: variant.id, productId: p.id, name: p.name, size, color, price, image: images[0]?.url ?? null, qty, max: variant.stock })
    setAdded(true); setTimeout(() => setAdded(false), 2000)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <div className="grid md:grid-cols-2 gap-10">
        <div>
          <div className="aspect-[3/4] bg-sand overflow-hidden">
            {images[img] && <img src={images[img].url} alt={p.name} className="w-full h-full object-cover" />}
          </div>
          <div className="flex gap-2 mt-3">
            {images.map((im, i) => (
              <button key={i} onClick={() => setImg(i)} className={`w-16 h-20 border ${i === img ? 'border-ink' : 'border-transparent'}`}>
                <img src={im.url} alt="" className="w-full h-full object-cover" /></button>))}
          </div>
        </div>
        <div>
          <p className="text-xs text-stone-500">{p.categories?.name} · SKU {p.sku}</p>
          <h1 className="font-display text-4xl mt-1">{p.name}</h1>
          <p className="text-2xl mt-4">
            {price < p.price && <span className="line-through text-stone-400 text-lg mr-3">{money(p.price)}</span>}
            <span className={price < p.price ? 'text-gold' : ''}>{money(price)}</span>
          </p>
          <p className="mt-4 text-stone-600">{p.description}</p>
          {p.material && <p className="mt-2 text-sm"><b>Material:</b> {p.material}</p>}

          <p className="mt-6 text-sm font-medium">Talla</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            {sizes.map(s => {
              const any = colors.some(c => stockOf(s, c) > 0)
              return <button key={s} disabled={!any} onClick={() => { setSize(s); setQty(1) }}
                className={`px-4 py-2 border text-sm ${size === s ? 'bg-ink text-white' : ''} ${!any ? 'opacity-30 line-through' : 'hover:border-ink'}`}>{s}</button>
            })}
          </div>
          <p className="mt-4 text-sm font-medium">Color</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            {colors.map(c => {
              const ok = !size ? colors.length > 0 && sizes.some(s => stockOf(s, c) > 0) : stockOf(size, c) > 0
              return <button key={c} disabled={!ok} onClick={() => { setColor(c); setQty(1) }}
                className={`px-4 py-2 border text-sm ${color === c ? 'bg-ink text-white' : ''} ${!ok ? 'opacity-30 line-through' : 'hover:border-ink'}`}>{c}</button>
            })}
          </div>
          <p className="mt-3 text-sm text-stone-500">
            {variant ? (variant.stock > 0 ? `${variant.stock} disponibles` : 'Agotado') : 'Elige talla y color'}
          </p>
          <div className="mt-6 flex items-center gap-4">
            <div className="flex items-center border">
              <button className="px-3 py-2" onClick={() => setQty(q => Math.max(1, q - 1))}>−</button>
              <span className="w-10 text-center text-sm">{qty}</span>
              <button className="px-3 py-2" onClick={() => setQty(q => Math.min(variant?.stock ?? 1, q + 1))}>+</button>
            </div>
            <button className="btn-dark flex-1" disabled={!canAdd} onClick={addToCart}>
              {added ? 'Agregado ✓' : 'Agregar al carrito'}</button>
          </div>
          <details className="mt-8 text-sm border-t pt-4">
            <summary className="cursor-pointer font-medium">Guía de tallas (referencial)</summary>
            <table className="mt-3 w-full text-left">
              <thead><tr><th>Talla</th><th>Busto (cm)</th><th>Cintura (cm)</th></tr></thead>
              <tbody><tr><td>S</td><td>84-88</td><td>64-68</td></tr><tr><td>M</td><td>90-94</td><td>70-74</td></tr><tr><td>L</td><td>96-100</td><td>76-80</td></tr></tbody>
            </table>
          </details>
        </div>
      </div>
      {related.length > 0 && <section className="mt-16">
        <h2 className="font-display text-2xl mb-6">También te puede gustar</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{related.map(r => <ProductCard key={r.id} p={r} price={priceOf(r)} />)}</div>
      </section>}
    </div>
  )
}
