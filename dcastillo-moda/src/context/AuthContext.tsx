import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isConfigured } from '../lib/supabase'

interface Ctx {
  session: Session | null; role: 'customer' | 'admin' | null; loading: boolean
  favorites: Set<string>; toggleFavorite: (productId: string) => Promise<boolean>
  signOut: () => Promise<void>
}
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<Ctx['role']>(null)
  const [loading, setLoading] = useState(true)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setRole(null); setFavorites(new Set()); return }
    supabase.from('profiles').select('role').eq('id', session.user.id).single()
      .then(({ data }) => setRole((data?.role as Ctx['role']) ?? 'customer'))
    supabase.from('favorites').select('product_id').then(({ data }) =>
      setFavorites(new Set((data ?? []).map(f => f.product_id as string))))
  }, [session])

  const toggleFavorite = useCallback(async (productId: string) => {
    if (!session) return false
    const next = new Set(favorites)
    if (next.has(productId)) {
      next.delete(productId)
      await supabase.from('favorites').delete().eq('product_id', productId).eq('user_id', session.user.id)
    } else {
      next.add(productId)
      await supabase.from('favorites').insert({ product_id: productId, user_id: session.user.id })
    }
    setFavorites(next)
    return true
  }, [session, favorites])

  const signOut = async () => { await supabase.auth.signOut() }
  return <AuthCtx.Provider value={{ session, role, loading, favorites, toggleFavorite, signOut }}>{children}</AuthCtx.Provider>
}
