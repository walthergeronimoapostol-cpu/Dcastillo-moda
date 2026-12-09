import { supabase } from './supabase'
export async function uploadSiteImage(file: File, folder: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Solo se permiten JPG, PNG o WebP')
  if (file.size > 3 * 1024 * 1024) throw new Error('La imagen debe pesar máximo 3 MB')
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const up = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type })
  if (up.error) throw up.error
  return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
}
