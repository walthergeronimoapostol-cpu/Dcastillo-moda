import { NavLink, Navigate, Outlet, Link } from 'react-router-dom'
import { LayoutDashboard, Shirt, Boxes, Store, ClipboardList, Tag, Users, BarChart3, FileText } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const links = [
  { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/admin/productos', label: 'Productos', icon: Shirt },
  { to: '/admin/inventario', label: 'Inventario', icon: Boxes },
  { to: '/admin/promociones', label: 'Promociones', icon: Tag },
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
  { to: '/admin/reportes', label: 'Reportes', icon: BarChart3 },
  { to: '/admin/contenido', label: 'Contenido', icon: FileText },
]

// Esta guarda solo mejora la experiencia; la seguridad real está en RLS y en las funciones del servidor.
export default function AdminLayout() {
  const { session, role, loading } = useAuth()
  if (loading || (session && role === null)) return <p className="p-10 text-center text-stone-500">Verificando acceso…</p>
  if (!session) return <Navigate to="/ingresar" replace />
  if (role !== 'admin') return <Navigate to="/" replace />
  return (
    <div className="min-h-screen grid md:grid-cols-[220px_1fr] bg-stone-50">
      <aside className="no-print bg-ink text-stone-300 p-5 md:min-h-screen">
        <p className="font-display text-xl text-white mb-6">Panel D'Castillo</p>
        <nav className="flex md:flex-col gap-1 text-sm">
          {links.map(l => (
            <NavLink key={l.to} to={l.to} end={l.end}
              className={({ isActive }) => `flex items-center gap-2 px-3 py-2 ${isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5'}`}>
              <l.icon size={16} />{l.label}</NavLink>))}
          <Link to="/" className="flex items-center gap-2 px-3 py-2 hover:bg-white/5 mt-4"><Store size={16} />Ver tienda</Link>
        </nav>
      </aside>
      <main className="p-6 overflow-x-auto"><Outlet /></main>
    </div>
  )
}
