import { useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Heart, Search, ShoppingBag, User, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useSettings } from '../hooks/useCatalog'
import { isConfigured } from '../lib/supabase'

export default function Layout() {
  const { session, role, signOut } = useAuth()
  const { count } = useCart()
  const s = useSettings()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); nav(`/catalogo?q=${encodeURIComponent(q)}`) }

  return (
    <div className="min-h-screen flex flex-col">
      {!isConfigured && (
        <div className="bg-gold text-white text-xs text-center py-2 px-4">
          Falta configurar Supabase: copia <b>.env.example</b> a <b>.env</b> con tus claves. Sin conexión no hay datos.
        </div>
      )}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone2">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-6">
          <Link to="/" className="font-display text-2xl tracking-wide">
            {s.logo_url ? <img src={s.logo_url} alt="D'Castillo Moda" className="h-10" /> : <>D'Castillo <span className="text-gold">Moda</span></>}</Link>
          <nav className="hidden md:flex gap-6 text-sm">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'text-gold' : 'hover:text-gold'}>Inicio</NavLink>
            <NavLink to="/catalogo" className={({ isActive }) => isActive ? 'text-gold' : 'hover:text-gold'}>Catálogo</NavLink>
            <NavLink to="/catalogo?oferta=1" className="hover:text-gold">Ofertas</NavLink>
            <NavLink to="/ayuda" className="hover:text-gold">Ayuda</NavLink>
          </nav>
          <form onSubmit={submit} className="flex-1 max-w-sm ml-auto relative hidden sm:block">
            <Search size={16} className="absolute left-3 top-2.5 text-stone-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar prendas…" className="input pl-9" />
          </form>
          <div className="flex items-center gap-4 ml-auto sm:ml-0">
            {session && <Link to="/favoritos" aria-label="Favoritos"><Heart size={20} /></Link>}
            {role === 'admin' && <Link to="/admin" className="text-xs border border-ink px-2 py-1">Admin</Link>}
            {session ? (
              <>
                <Link to="/cuenta" aria-label="Mi cuenta"><User size={20} /></Link>
                <button onClick={signOut} aria-label="Cerrar sesión"><LogOut size={20} /></button>
              </>
            ) : <Link to="/ingresar" className="text-sm hover:text-gold">Ingresar</Link>}
            <Link to="/carrito" className="relative" aria-label="Carrito">
              <ShoppingBag size={22} />
              {count > 0 && <span className="absolute -top-2 -right-2 bg-gold text-white text-[10px] w-4 h-4 rounded-full grid place-items-center">{count}</span>}
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-ink text-stone-300 mt-16">
        <div className="max-w-7xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3 text-sm">
          <div>
            <p className="font-display text-xl text-white mb-2">D'Castillo Moda</p>
            <p>{s.slogan ?? 'Eslogan de demostración'}</p>
          </div>
          <div>
            <p className="text-white mb-2">Contacto</p>
            <p>{s.address ?? 'Dirección de demostración'}</p>
            <p>{s.hours ?? ''}</p>
            {s.whatsapp && <a className="text-gold" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>}
          </div>
          <div>
            <p className="text-white mb-2">Políticas</p>
            <p>{s.return_policy ?? ''}</p>
          </div>
        </div>
        <p className="text-center text-xs py-4 border-t border-white/10">Proyecto académico · datos de demostración</p>
      </footer>
    </div>
  )
}
