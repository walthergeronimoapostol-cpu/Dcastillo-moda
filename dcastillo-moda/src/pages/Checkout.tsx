import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useSettings } from '../hooks/useCatalog'
import { money } from '../lib/format'
import { DELIVERY_LABEL, PAYMENT_LABEL } from '../lib/orders'

const STEPS = ['Carrito', 'Tus datos', 'Entrega', 'Pago', 'Resumen', 'Confirmar']

export default function Checkout() {
  const { session, loading } = useAuth()
  const { items, subtotal, clear } = useCart()
  const settings = useSettings()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState<'pickup' | 'delivery'>('pickup')
  const [address, setAddress] = useState('')
  const [saved, setSaved] = useState<{ id: string; label: string; address_line: string }[]>([])
  const [payment, setPayment] = useState('yape')
  const [notes, setNotes] = useState('')
  const [code, setCode] = useState('')
  const [promo, setPromo] = useState<{ code: string; type: string; value: number } | null>(null)
  const [promoMsg, setPromoMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    supabase.from('profiles').select('full_name,phone').eq('id', session.user.id).single()
      .then(({ data }) => { setName(data?.full_name ?? ''); setPhone(data?.phone ?? '') })
    supabase.from('addresses').select('id,label,address_line').then(({ data }) => setSaved(data ?? []))
  }, [session])

  if (done) return (
    <div className="max-w-lg mx-auto text-center py-20 px-4">
      <h1 className="font-display text-3xl mb-2">¡Pedido registrado!</h1>
      <p className="mb-1">Tu código es <b className="text-gold">{done}</b></p>
      <p className="text-sm text-stone-500 mb-6">El negocio confirmará tu pedido y tu pago. Puedes seguir el estado desde tu cuenta.</p>
      <Link to="/cuenta" className="btn-dark">Ver mis pedidos</Link>
    </div>)
  if (loading) return null
  if (!session) return <Navigate to="/ingresar" replace />
  if (items.length === 0) return <Navigate to="/carrito" replace />

  const fee = delivery === 'delivery' ? Number(settings.delivery_fee ?? 0) : 0
  const discount = promo ? (promo.type === 'percent' ? Math.round(subtotal * promo.value) / 100 : Math.min(promo.value, subtotal)) : 0
  const total = subtotal - discount + fee

  const applyCode = async () => {
    setPromoMsg(null); setPromo(null)
    const { data } = await supabase.from('promotions').select('code,discount_type,discount_value,starts_at,ends_at')
      .ilike('code', code.trim()).eq('is_active', true).maybeSingle()
    const now = Date.now()
    if (!data || now < Date.parse(data.starts_at) || now > Date.parse(data.ends_at)) return setPromoMsg('Código no válido o vencido')
    setPromo({ code: data.code as string, type: data.discount_type, value: Number(data.discount_value) })
    setPromoMsg('Código aplicado (el servidor lo vuelve a validar)')
  }

  const next = () => {
    setErr(null)
    if (step === 1 && (name.trim().length < 3 || !/^\d{9}$/.test(phone.replace(/\s/g, '')))) return setErr('Ingresa tu nombre y un celular de 9 dígitos')
    if (step === 2 && delivery === 'delivery' && address.trim().length < 5) return setErr('Ingresa la dirección de entrega')
    setStep(s => s + 1)
  }

  const confirm = async () => {
    setBusy(true); setErr(null)
    try {
      const up = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.replace(/\s/g, '') }).eq('id', session.user.id)
      if (up.error) throw up.error
      const { data, error } = await supabase.rpc('create_order', {
        p_items: items.map(i => ({ variant_id: i.variantId, quantity: i.qty })),
        p_delivery: delivery, p_payment: payment, p_address: delivery === 'delivery' ? address.trim() : null,
        p_notes: notes.trim() || null, p_promo_code: promo?.code ?? null,
      })
      if (error) throw error
      const o = await supabase.from('orders').select('code').eq('id', data as string).single()
      clear(); setDone(o.data?.code ?? String(data))
    } catch (e) {
      setErr((e as { message?: string })?.message ?? 'No se pudo registrar el pedido')
    } finally { setBusy(false) }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ol className="flex text-xs mb-8">{STEPS.map((s, i) => (
        <li key={s} className={`flex-1 text-center pb-2 border-b-2 ${i <= step ? 'border-gold text-ink' : 'border-stone-200 text-stone-400'}`}>{i + 1}. {s}</li>))}</ol>

      {step === 0 && <div className="space-y-2 text-sm">
        {items.map(i => <div key={i.variantId} className="flex justify-between"><span>{i.qty} × {i.name} ({i.size}/{i.color})</span><span>{money(i.qty * i.price)}</span></div>)}
        <p className="pt-3 border-t text-right">Subtotal <b>{money(subtotal)}</b></p>
        <Link to="/carrito" className="underline text-xs">Modificar carrito</Link></div>}

      {step === 1 && <div className="space-y-3 text-sm">
        <label className="block">Nombres y apellidos<input className="input mt-1" value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block">Celular<input className="input mt-1" inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)} placeholder="9 dígitos" /></label>
        <p className="text-xs text-stone-500">Correo: {session.user.email}</p></div>}

      {step === 2 && <div className="space-y-3 text-sm">
        {(['pickup', 'delivery'] as const).map(d => (
          <label key={d} className={`flex gap-3 border p-4 cursor-pointer ${delivery === d ? 'border-ink' : ''}`}>
            <input type="radio" checked={delivery === d} onChange={() => setDelivery(d)} />
            <span>{DELIVERY_LABEL[d]}{d === 'delivery' && <span className="text-stone-500"> · {money(Number(settings.delivery_fee ?? 0))}</span>}</span></label>))}
        {delivery === 'delivery' && <>
          {saved.length > 0 && <select className="input" onChange={e => setAddress(e.target.value)} defaultValue="">
            <option value="">Usar una dirección guardada…</option>{saved.map(a => <option key={a.id} value={a.address_line}>{a.label}: {a.address_line}</option>)}</select>}
          <input className="input" placeholder="Dirección de entrega" value={address} onChange={e => setAddress(e.target.value)} /></>}
        <textarea className="input" rows={2} placeholder="Observaciones (opcional)" value={notes} onChange={e => setNotes(e.target.value)} /></div>}

      {step === 3 && <div className="space-y-3 text-sm">
        {Object.entries(PAYMENT_LABEL).map(([k, v]) => (
          <label key={k} className={`flex gap-3 border p-4 cursor-pointer ${payment === k ? 'border-ink' : ''}`}>
            <input type="radio" checked={payment === k} onChange={() => setPayment(k)} />{v}</label>))}
        <p className="text-xs text-stone-500">No se realiza ningún cobro en línea. El pago se registra y el negocio lo confirma manualmente.</p></div>}

      {step === 4 && <div className="space-y-3 text-sm">
        {items.map(i => <div key={i.variantId} className="flex justify-between"><span>{i.qty} × {i.name} ({i.size}/{i.color})</span><span>{money(i.qty * i.price)}</span></div>)}
        <div className="flex gap-2 pt-2"><input className="input" placeholder="Código de descuento" value={code} onChange={e => setCode(e.target.value)} />
          <button className="btn-line" onClick={applyCode}>Aplicar</button></div>
        {promoMsg && <p className="text-xs text-stone-500">{promoMsg}</p>}
        <div className="border-t pt-3 text-right space-y-1">
          <p>Subtotal {money(subtotal)}</p>{discount > 0 && <p className="text-green-700">Descuento −{money(discount)}</p>}
          <p>Envío {money(fee)}</p><p className="text-lg">Total <b>{money(total)}</b></p></div>
        <p className="text-xs text-stone-500">{DELIVERY_LABEL[delivery]} · {PAYMENT_LABEL[payment]}. Los precios y el stock se vuelven a validar al confirmar.</p></div>}

      {step === 5 && <div className="text-sm space-y-3">
        <p>Al confirmar se registrará tu pedido por <b>{money(total)}</b> y se reservará el stock.</p></div>}

      {err && <p className="text-red-600 text-sm mt-4">{err}</p>}
      <div className="flex justify-between mt-8">
        <button className="btn-line" disabled={step === 0 || busy} onClick={() => setStep(s => s - 1)}>Atrás</button>
        {step < 5 ? <button className="btn-dark" onClick={next}>Siguiente</button>
          : <button className="btn-dark" disabled={busy} onClick={confirm}>{busy ? 'Registrando…' : 'Confirmar pedido'}</button>}
      </div>
    </div>
  )
}
