import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import type { Product } from '../lib/types'
import { mainImage, money, totalStock } from '../lib/format'
import { useAuth } from '../context/AuthContext'

export default function ProductCard({ p, price }: { p: Product; price: number }) {
  const { session, favorites, toggleFavorite } = useAuth()
  const stock = totalStock(p)
  const img = mainImage(p)
  const fav = favorites.has(p.id)
  const hasDiscount = price < p.price
  return (
    <div className="group relative">
      <Link to={`/producto/${p.id}`} className="block">
        <div className="aspect-[3/4] bg-sand overflow-hidden relative">
          {img && <img src={img} alt={p.name} loading="lazy" className="w-full h-full object-cover transition duration-500 group-hover:scale-105" />}
          {stock === 0 && <span className="absolute inset-0 bg-white/70 grid place-items-center text-sm tracking-widest">AGOTADO</span>}
          {hasDiscount && stock > 0 && <span className="absolute top-2 left-2 bg-gold text-white text-xs px-2 py-1">OFERTA</span>}
          {p.is_new && !hasDiscount && stock > 0 && <span className="absolute top-2 left-2 bg-ink text-white text-xs px-2 py-1">NUEVO</span>}
        </div>
        <p className="text-xs text-stone-500 mt-3">{p.categories?.name}</p>
        <p className="text-sm font-medium truncate">{p.name}</p>
        <p className="text-sm">
          {hasDiscount && <span className="line-through text-stone-400 mr-2">{money(p.price)}</span>}
          <span className={hasDiscount ? 'text-gold font-semibold' : ''}>{money(price)}</span>
        </p>
      </Link>
      <button
        onClick={() => session ? toggleFavorite(p.id) : alert('Inicia sesión para guardar favoritos')}
        aria-label="Favorito" className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full hover:bg-white">
        <Heart size={16} className={fav ? 'fill-gold text-gold' : ''} />
      </button>
    </div>
  )
}
