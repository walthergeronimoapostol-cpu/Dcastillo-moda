export interface Variant { id: string; size: string; color: string; stock: number; is_active: boolean }
export interface Product {
  id: string; sku: string; name: string; description: string | null; material: string | null
  price: number; sale_price: number | null; min_stock: number
  is_featured: boolean; is_new: boolean; is_active: boolean; created_at: string
  category_id: string | null
  categories: { name: string; slug: string } | null
  product_images: { url: string; sort_order: number }[]
  product_variants: Variant[]
}
export interface Promotion {
  id: string; name: string; code: string | null; discount_type: 'percent' | 'fixed'
  discount_value: number; starts_at: string; ends_at: string; is_active: boolean; banner_url: string | null
  promotion_products: { product_id: string }[]
}
export interface Category { id: string; name: string; slug: string }
export interface CartItem {
  variantId: string; productId: string; name: string; size: string; color: string
  price: number; image: string | null; qty: number; max: number
}
