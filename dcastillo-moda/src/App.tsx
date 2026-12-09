import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Login from './pages/Login'
import Cart from './pages/Cart'
import Favorites from './pages/Favorites'
import Pending from './pages/Pending'
import Checkout from './pages/Checkout'
import Account from './pages/Account'
const Orders = lazy(() => import('./pages/admin/Orders'))
import Help from './pages/Help'
const Promotions = lazy(() => import('./pages/admin/Promotions'))
const Customers = lazy(() => import('./pages/admin/Customers'))
const Content = lazy(() => import('./pages/admin/Content'))
const Reports = lazy(() => import('./pages/admin/Reports'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const Products = lazy(() => import('./pages/admin/Products'))
const Inventory = lazy(() => import('./pages/admin/Inventory'))

export default function App() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-stone-500">Cargando…</p>}>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="catalogo" element={<Catalog />} />
        <Route path="producto/:id" element={<ProductDetail />} />
        <Route path="ingresar" element={<Login />} />
        <Route path="carrito" element={<Cart />} />
        <Route path="favoritos" element={<Favorites />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="cuenta" element={<Account />} />
        <Route path="ayuda" element={<Help />} />
        <Route path="*" element={<Pending title="Página no encontrada" stage="—" />} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="productos" element={<Products />} />
        <Route path="pedidos" element={<Orders />} />
        <Route path="inventario" element={<Inventory />} />
        <Route path="promociones" element={<Promotions />} />
        <Route path="clientes" element={<Customers />} />
        <Route path="reportes" element={<Reports />} />
        <Route path="contenido" element={<Content />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
