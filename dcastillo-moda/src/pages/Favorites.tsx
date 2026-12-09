import { Navigate } from 'react-router-dom'
import { useCatalog } from '../hooks/useCatalog'
import { useAuth } from '../context/AuthContext'
import ProductCard from '../components/ProductCard'

export default function Favorites() {
  const { session, favorites, loading: authLoading } = useAuth()
  const { products, priceOf } = useCatalog()
  if (authLoading) return null
  if (!session) return <Navigate to="/ingresar" replace />
  const list = products.filter(p => favorites.has(p.id))
  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl mb-6">Mis favoritos</h1>
      {list.length === 0 ? <p className="text-stone-500">Aún no tienes favoritos.</p> :
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{list.map(p => <ProductCard key={p.id} p={p} price={priceOf(p)} />)}</div>}
    </div>
  )
}
