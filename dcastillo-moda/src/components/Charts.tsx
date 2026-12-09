import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'

const COLORS = ['#111111', '#B8975A', '#8A8A85', '#D9C7A3', '#4B5563', '#C2410C', '#0F766E']
type Pt = { name: string; value: number }

export const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-white border p-4"><p className="text-sm font-medium mb-3">{title}</p><div className="h-64">{children}</div></div>)
const Empty = () => <p className="text-sm text-stone-400 grid place-items-center h-full">Sin datos en el periodo</p>

export function LineSeries({ data }: { data: Pt[] }) {
  if (!data.length) return <Empty />
  return <ResponsiveContainer><LineChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" fontSize={11} /><YAxis fontSize={11} />
    <Tooltip formatter={(v: number) => `S/ ${v.toFixed(2)}`} /><Line type="monotone" dataKey="value" stroke="#B8975A" strokeWidth={2} /></LineChart></ResponsiveContainer>
}
export function BarList({ data, money }: { data: Pt[]; money?: boolean }) {
  if (!data.length) return <Empty />
  return <ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ left: 20 }}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" fontSize={11} />
    <YAxis type="category" dataKey="name" width={110} fontSize={11} /><Tooltip formatter={(v: number) => money ? `S/ ${v.toFixed(2)}` : v} />
    <Bar dataKey="value" fill="#111111" /></BarChart></ResponsiveContainer>
}
export function PieDist({ data, labels }: { data: Pt[]; labels?: Record<string, string> }) {
  if (!data.length) return <Empty />
  const d = data.map(x => ({ ...x, name: labels?.[x.name] ?? x.name }))
  return <ResponsiveContainer><PieChart><Pie data={d} dataKey="value" nameKey="name" outerRadius={80} label>
    {d.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer>
}
