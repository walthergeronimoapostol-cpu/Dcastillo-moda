import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../hooks/useCatalog'

export default function Help() {
  const s = useSettings(); const { session } = useAuth()
  let faq: { q: string; a: string }[] = []
  try { faq = JSON.parse(s.faq ?? '[]') } catch { /* sin FAQ */ }
  const [f, setF] = useState({ name: '', email: session?.user.email ?? '', message: '' })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(f.email) || f.message.trim().length < 5) return setMsg({ ok: false, text: 'Completa nombre, correo válido y mensaje' })
    const { error } = await supabase.from('customer_inquiries').insert({ user_id: session?.user.id ?? null, name: f.name.trim(), email: f.email.trim(), message: f.message.trim() })
    setMsg({ ok: !error, text: error ? 'No se pudo enviar. Inténtalo más tarde.' : '¡Gracias! Recibimos tu consulta.' }); if (!error) setF(o => ({ ...o, message: '' }))
  }
  const block = (t: string, body?: string) => body ? <section className="mb-8"><h2 className="font-display text-2xl mb-2">{t}</h2><p className="text-stone-600 whitespace-pre-line text-sm">{body}</p></section> : null
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="font-display text-4xl mb-8">Ayuda</h1>
      {faq.length > 0 && <section className="mb-8"><h2 className="font-display text-2xl mb-3">Preguntas frecuentes</h2>
        {faq.map((x, i) => <details key={i} className="border-b py-3 text-sm"><summary className="cursor-pointer font-medium">{x.q}</summary><p className="mt-2 text-stone-600">{x.a}</p></details>)}</section>}
      {block('Entregas', s.shipping_info)}{block('Cambios y devoluciones', s.return_policy)}
      <section className="mb-8 text-sm"><h2 className="font-display text-2xl mb-2">Contacto</h2>
        <p>{s.address}</p><p>{s.hours}</p>{s.phone && <p>Tel. {s.phone}</p>}{s.email && <p>{s.email}</p>}
        {s.whatsapp && <a className="btn-dark mt-3" href={`https://wa.me/${s.whatsapp}`} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}</section>
      <section><h2 className="font-display text-2xl mb-3">Envíanos una consulta</h2>
        <form onSubmit={submit} className="space-y-3 text-sm max-w-md">
          <input className="input" placeholder="Nombre" value={f.name} onChange={e => setF(o => ({ ...o, name: e.target.value }))} />
          <input className="input" type="email" placeholder="Correo" value={f.email} onChange={e => setF(o => ({ ...o, email: e.target.value }))} />
          <textarea className="input" rows={4} placeholder="Tu mensaje" value={f.message} onChange={e => setF(o => ({ ...o, message: e.target.value }))} />
          {msg && <p className={msg.ok ? 'text-green-700' : 'text-red-600'}>{msg.text}</p>}
          <button className="btn-dark">Enviar</button></form></section>
    </div>
  )
}
