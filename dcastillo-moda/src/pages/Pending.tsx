export default function Pending({ title, stage }: { title: string; stage: string }) {
  return <div className="max-w-xl mx-auto py-24 px-4 text-center">
    <h1 className="font-display text-3xl mb-3">{title}</h1>
    <p className="text-stone-500">Esta sección se desarrolla en {stage}.</p>
  </div>
}
