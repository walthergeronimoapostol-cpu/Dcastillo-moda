import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { money } from '../lib/format'

export default function Cart() {
  const { items, subtotal, setQty, remove } = useCart()
  if (items.length === 0) return (
    <div className="text-center py-24"><p className="mb-4">Tu carrito está vacío.</p><Link to="/catalogo" className="btn-dark">Ir al catálogo</Link></div>)
  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl mb-6">Carrito</h1>
      <div className="divide-y">
        {items.map(i => (
          <div key={i.variantId} className="flex gap-4 py-4 items-center">
            <div className="w-20 h-24 bg-sand shrink-0">{i.image && <img src={i.image} alt="" className="w-full h-full object-cover" />}</div>
            <div className="flex-1 text-sm">
              <p className="font-medium">{i.name}</p>
              <p className="text-stone-500">Talla {i.size} · {i.color}</p>
              <p>{money(i.price)}</p>
            </div>
            <input type="number" min={1} max={i.max} value={i.qty} onChange={e => setQty(i.variantId, +e.target.value)} className="input w-16" />
            <p className="w-24 text-right text-sm">{money(i.price * i.qty)}</p>
            <button onClick={() => remove(i.variantId)} aria-label="Quitar"><Trash2 size={18} /></button>
          </div>
        ))}
      </div>
      <div className="mt-6 text-right">
        <p className="text-lg">Subtotal: <b>{money(subtotal)}</b></p>
        <p className="text-xs text-stone-500 mb-4">Envío y descuentos se calculan al confirmar el pedido. El servidor revalida precio y stock.</p>
        <Link to="/catalogo" className="btn-line mr-2">Seguir comprando</Link>
        <Link to="/checkout" className="btn-dark">Continuar</Link>
      </div>
    </div>
  )
}
