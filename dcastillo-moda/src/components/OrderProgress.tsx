import { Check } from 'lucide-react'
import { STATUS_LABEL, flowFor } from '../lib/orders'

export default function OrderProgress({ status, delivery }: { status: string; delivery: string }) {
  if (status === 'cancelled') return <p className="text-sm text-red-600 font-medium">Pedido cancelado</p>
  const flow = flowFor(delivery)
  const idx = flow.indexOf(status)
  return (
    <ol className="flex items-start w-full">
      {flow.map((s, i) => (
        <li key={s} className="flex-1 flex flex-col items-center text-center relative">
          {i > 0 && <span className={`absolute top-3 right-1/2 w-full h-0.5 ${i <= idx ? 'bg-gold' : 'bg-stone-200'}`} />}
          <span className={`relative z-10 w-6 h-6 rounded-full grid place-items-center text-xs ${i <= idx ? 'bg-gold text-white' : 'bg-stone-200 text-stone-500'}`}>
            {i < idx ? <Check size={14} /> : i + 1}</span>
          <span className={`text-[11px] mt-1 ${i === idx ? 'font-semibold' : 'text-stone-500'}`}>{STATUS_LABEL[s]}</span>
        </li>))}
    </ol>
  )
}
