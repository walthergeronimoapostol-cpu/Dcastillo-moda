import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { session } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login')
  const [f, setF] = useState({ name: '', email: '', phone: '', pass: '', pass2: '', terms: false })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: string, v: string | boolean) => setF(o => ({ ...o, [k]: v }))
  if (session) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null)
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setMsg({ ok: false, text: 'Correo no válido' })
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.pass })
        if (error) throw error
        nav('/')
      } else if (mode === 'register') {
        if (f.name.trim().length < 3) throw new Error('Ingresa tus nombres y apellidos')
        if (f.pass.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres')
        if (f.pass !== f.pass2) throw new Error('Las contraseñas no coinciden')
        if (!f.terms) throw new Error('Debes aceptar las condiciones y el aviso de privacidad')
        const { error } = await supabase.auth.signUp({
          email: f.email, password: f.pass,
          options: { data: { full_name: f.name.trim(), phone: f.phone.trim() || null } },
        })
        if (error) throw error
        setMsg({ ok: true, text: 'Cuenta creada. Si tu proyecto exige confirmar correo, revisa tu bandeja.' })
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: window.location.origin })
        if (error) throw error
        setMsg({ ok: true, text: 'Te enviamos un enlace para restablecer tu contraseña.' })
      }
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Error inesperado' })
    } finally { setBusy(false) }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <h1 className="font-display text-3xl mb-6">{mode === 'login' ? 'Ingresar' : mode === 'register' ? 'Crear cuenta' : 'Recuperar contraseña'}</h1>
      <form onSubmit={submit} className="space-y-4">
        {mode === 'register' && <>
          <input className="input" placeholder="Nombres y apellidos" value={f.name} onChange={e => set('name', e.target.value)} />
          <input className="input" placeholder="Celular (opcional)" value={f.phone} onChange={e => set('phone', e.target.value)} />
        </>}
        <input className="input" type="email" placeholder="Correo electrónico" value={f.email} onChange={e => set('email', e.target.value)} />
        {mode !== 'reset' && <input className="input" type="password" placeholder="Contraseña" value={f.pass} onChange={e => set('pass', e.target.value)} />}
        {mode === 'register' && <>
          <input className="input" type="password" placeholder="Confirmar contraseña" value={f.pass2} onChange={e => set('pass2', e.target.value)} />
          <label className="flex gap-2 text-xs"><input type="checkbox" checked={f.terms} onChange={e => set('terms', e.target.checked)} />
            Acepto las condiciones y el aviso de privacidad (versión de demostración).</label>
        </>}
        {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
        <button className="btn-dark w-full" disabled={busy}>{busy ? 'Procesando…' : mode === 'login' ? 'Ingresar' : mode === 'register' ? 'Registrarme' : 'Enviar enlace'}</button>
      </form>
      <div className="mt-6 text-sm flex justify-between">
        {mode !== 'login' ? <button className="underline" onClick={() => setMode('login')}>Ya tengo cuenta</button> : <button className="underline" onClick={() => setMode('register')}>Crear cuenta</button>}
        {mode === 'login' && <button className="underline" onClick={() => setMode('reset')}>Olvidé mi contraseña</button>}
      </div>
    </div>
  )
}
