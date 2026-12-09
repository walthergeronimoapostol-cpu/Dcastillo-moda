import { Link } from 'react-router-dom'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import ProductCard from '../components/ProductCard'
import type { Product } from '../lib/types'

export default function Home() {
  const { products, categories, loading, priceOf, promos } = useCatalog()
  const s = useSettings()
  const now = Date.now()
  const banners = promos.filter(p => p.banner_url && now >= Date.parse(p.starts_at) && now <= Date.parse(p.ends_at))
  const section = (title: string, list: Product[], to: string) => list.length > 0 && (
    <section className="max-w-7xl mx-auto px-4 mt-16">
      <div className="flex items-end justify-between mb-6">
        <h2 className="font-display text-3xl">{title}</h2>
        <Link to={to} className="text-sm underline hover:text-gold">Ver todo</Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8">
        {list.slice(0, 4).map(p => <ProductCard key={p.id} p={p} price={priceOf(p)} />)}
      </div>
    </section>
  )
  return (
    <>
      <section className="bg-sand">
        <div className="max-w-7xl mx-auto px-4 py-20 md:py-32 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <p className="text-gold tracking-[0.3em] text-xs mb-4">NUEVA COLECCIÓN</p>
            <h1 className="font-display text-5xl md:text-6xl leading-tight">Estilo que te acompaña todos los días</h1>
            <p className="mt-6 text-stone-600 max-w-md">Descubre prendas seleccionadas para cada ocasión. Elige tu talla, tu color y recibe tu pedido en tienda o a domicilio.</p>
            <div className="mt-8 flex gap-3">
              <Link to="/catalogo" className="btn-dark">Ver catálogo</Link>
              <Link to="/catalogo?oferta=1" className="btn-line">Ofertas</Link>
            </div>
          </div>
          <div className="hidden md:block aspect-[4/5] bg-stone2 overflow-hidden">
            {(s.hero_url || products[0]?.product_images[0]) && <img src={s.hero_url || products[0].product_images[0].url} alt="" className="w-full h-full object-cover" />}
          </div>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 mt-12 flex gap-3 overflow-x-auto pb-2">
        {categories.map(c => (
          <Link key={c.id} to={`/catalogo?cat=${c.slug}`} className="shrink-0 border border-stone-300 px-4 py-2 text-sm hover:border-ink">{c.name}</Link>
        ))}
      </section>
      {banners.length > 0 && <section className="max-w-7xl mx-auto px-4 mt-8 grid gap-4">{banners.map(b => <Link key={b.id} to="/catalogo?oferta=1"><img src={b.banner_url!} alt={b.name} className="w-full max-h-48 object-cover" /></Link>)}</section>}
      {loading && <p className="text-center mt-16 text-stone-500">Cargando…</p>}
      {section('Destacados', products.filter(p => p.is_featured), '/catalogo')}
      {section('Novedades', products.filter(p => p.is_new), '/catalogo?nuevo=1')}
      {section('En oferta', products.filter(p => priceOf(p) < p.price), '/catalogo?oferta=1')}
    </>
  )
}
