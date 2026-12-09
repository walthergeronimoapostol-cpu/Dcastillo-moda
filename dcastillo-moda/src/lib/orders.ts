export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', confirmed: 'Confirmado', preparing: 'En preparación', ready: 'Listo para recoger',
  on_the_way: 'En camino', delivered: 'Entregado', cancelled: 'Cancelado',
}
export const PAYMENT_LABEL: Record<string, string> = { yape: 'Yape', plin: 'Plin', transfer: 'Transferencia bancaria', cash_on_delivery: 'Pago contra entrega' }
export const PAY_STATUS_LABEL: Record<string, string> = { pending: 'Pago pendiente', paid: 'Pagado', refunded: 'Reembolsado' }
export const DELIVERY_LABEL: Record<string, string> = { pickup: 'Recojo en tienda', delivery: 'Delivery' }
export const flowFor = (delivery: string) =>
  delivery === 'pickup' ? ['pending', 'confirmed', 'preparing', 'ready', 'delivered'] : ['pending', 'confirmed', 'preparing', 'on_the_way', 'delivered']

export interface Order {
  id: string; code: string; status: string; payment_status: string; payment_method: string
  delivery_method: string; delivery_address: string | null
  subtotal: number; discount: number; shipping: number; total: number; created_at: string
  customer_name: string; customer_phone: string | null; customer_email: string | null
  notes: string | null; admin_notes: string | null
  order_items: { id: string; product_name: string; size: string; color: string; unit_price: number; unit_cost: number | null; quantity: number; line_total: number }[]
  order_status_history: { id: string; status: string; note: string | null; created_at: string }[]
}
export const ORDER_SELECT = '*, order_items(*), order_status_history(*)'
