import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { uploadSiteImage } from '../../lib/upload'

const TEXT: [string, string, boolean?][] = [
  ['business_name', 'Nombre del negocio'], ['slogan', 'Eslogan'], ['about', 'Descripción del negocio', true], ['address', 'Dirección'],
  ['hours', 'Horarios de atención'], ['whatsapp', 'WhatsApp (solo dígitos con código de país, ej. 51999999999)'], ['phone', 'Teléfono'], ['email', 'Correo de contacto'],
  ['instagram', 'Instagram (URL)'], ['facebook', 'Facebook (URL)'], ['tiktok', 'TikTok (URL)'], ['delivery_fee', 'Costo de delivery (S/)'],
  ['shipping_info', 'Información de entregas', true], ['return_policy', 'Política de cambios y devoluciones', true]]
interface Faq { q: string; a: string }

export default function Content() {
  const [v, setV] = useState<Record<string, string>>({})
  const [faq, setFaq] = useState<Faq[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    supabase.from('store_settings').select('key,value').then(({ data }) => {
      const o: Record<string, string> = {}; data?.forEach(r => { o[r.key] = String(r.value) }); setV(o)
      try { setFaq(JSON.parse(o.faq ?? '[]')) } catch { setFaq([]) }
    })
  }, [])
  const set = (k: string, val: string) => setV(o => ({ ...o, [k]: val }))
  const img = async (k: string, file?: File) => { if (!file) return; try { set(k, await uploadSiteImage(file, 'site')) } catch (e) { setMsg({ ok: false, text: (e as Error).message }) } }

  const save = async () => {
    if (v.delivery_fee && !(Number(v.delivery_fee) >= 0)) return setMsg({ ok: false, text: 'El costo de delivery no es válido' })
    if (v.whatsapp && !/^\d{8,15}$/.test(v.whatsapp)) return setMsg({ ok: false, text: 'WhatsApp: solo dígitos, con código de país' })
    setBusy(true)
    const keys = [...TEXT.map(t => t[0]), 'logo_url', 'hero_url']
    const rows = [...keys.map(k => ({ key: k, value: v[k] ?? '' })), { key: 'faq', value: JSON.stringify(faq.filter(f => f.q.trim() && f.a.trim())) }]
    const { error } = await supabase.from('store_settings').upsert(rows)
    setBusy(false); setMsg({ ok: !error, text: error?.message ?? 'Contenido guardado. La tienda se actualiza al instante.' })
  }
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl mb-6">Contenido de la tienda</h1>
      <div className="grid sm:grid-cols-2 gap-4 mb-6 text-sm">
        {([['logo_url', 'Logotipo'], ['hero_url', 'Banner principal']] as const).map(([k, l]) => (
          <div key={k} className="bg-white border p-4"><p className="font-medium mb-2">{l}</p>{v[k] && <img src={v[k]} alt="" className="h-20 mb-2 object-contain" />}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => img(k, e.target.files?.[0])} />
            {v[k] && <button className="block underline text-xs mt-2" onClick={() => set(k, '')}>Quitar</button>}</div>))}
      </div>
      <div className="space-y-3 text-sm">
        {TEXT.map(([k, label, area]) => (<label key={k} className="block">{label}
          {area ? <textarea className="input mt-1" rows={3} value={v[k] ?? ''} onChange={e => set(k, e.target.value)} /> : <input className="input mt-1" value={v[k] ?? ''} onChange={e => set(k, e.target.value)} />}</label>))}
      </div>
      <h2 className="font-display text-xl mt-8 mb-2">Preguntas frecuentes</h2>
      {faq.map((f, i) => (<div key={i} className="border p-3 mb-2 bg-white text-sm space-y-2">
        <input className="input" placeholder="Pregunta" value={f.q} onChange={e => setFaq(o => o.map((x, j) => j === i ? { ...x, q: e.target.value } : x))} />
        <textarea className="input" rows={2} placeholder="Respuesta" value={f.a} onChange={e => setFaq(o => o.map((x, j) => j === i ? { ...x, a: e.target.value } : x))} />
        <button className="underline text-xs" onClick={() => setFaq(o => o.filter((_, j) => j !== i))}>Quitar</button></div>))}
      <button className="underline text-sm" onClick={() => setFaq(o => [...o, { q: '', a: '' }])}>+ Agregar pregunta</button>
      {msg && <p className={`text-sm mt-4 ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <div className="mt-6"><button className="btn-dark" disabled={busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar cambios'}</button></div>
    </div>
  )
}
