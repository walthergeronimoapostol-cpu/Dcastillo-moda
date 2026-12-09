-- =====================================================================
-- D'Castillo Moda - Esquema de base de datos (Supabase / PostgreSQL)
-- Ejecutar completo en: Supabase > SQL Editor > New query
-- Etapas 1 y 2: tablas, restricciones, RLS, funciones seguras, storage
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Utilidades ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- PERFILES (rol vive aqui; la identidad en auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  accepted_terms_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_upd before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Crea perfil automaticamente al registrarse. SIEMPRE como 'customer'.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone, accepted_terms_at)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name',''),
          new.email,
          new.raw_user_meta_data->>'phone',
          now());
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Bloquea que un cliente cambie su propio rol.
-- Importante: SIN "security definer", para que la validacion corra con el rol real del usuario.
-- Desde el SQL Editor de Supabase (auth.uid() nulo) si se permite, para crear el primer admin.
create or replace function public.protect_role() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  return new;
end $$;
create trigger trg_protect_role before update on public.profiles
  for each row execute function public.protect_role();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Casa',
  address_line text not null check (length(address_line) between 5 and 200),
  district text, city text default 'Huanuco', reference text,
  created_at timestamptz not null default now()
);
create index on public.addresses(user_id);

-- ---------- CATALOGO ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null check (length(name) between 2 and 150),
  category_id uuid references public.categories(id) on delete set null,
  description text default '',
  material text,
  price numeric(10,2) not null check (price >= 0),
  sale_price numeric(10,2) check (sale_price is null or (sale_price >= 0 and sale_price < price)),
  min_stock int not null default 3 check (min_stock >= 0),
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products(category_id);
create index on public.products(is_active, is_featured);
create trigger trg_products_upd before update on public.products
  for each row execute function public.set_updated_at();

-- Costo en tabla aparte: nunca visible para clientes
create table public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  unit_cost numeric(10,2) not null check (unit_cost >= 0)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  stock int not null default 0 check (stock >= 0),   -- se mantiene via inventory_movements
  is_active boolean not null default true,
  unique (product_id, size, color)
);
create index on public.product_variants(product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  storage_path text,
  sort_order int not null default 0
);
create index on public.product_images(product_id);

-- ---------- INVENTARIO ----------
-- delta con signo: + entradas / stock inicial / devoluciones ; - salidas / ventas
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  movement_type text not null check (movement_type in
    ('initial','in','out','adjustment','sale','sale_return')),
  delta int not null check (delta <> 0),
  reason text,
  order_id uuid,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.inventory_movements(variant_id, created_at desc);

-- Stock actual = Stock inicial + Entradas - Salidas (aplicado atomicamente)
create or replace function public.apply_movement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.product_variants set stock = stock + new.delta where id = new.variant_id;
  -- si queda negativo, el CHECK (stock >= 0) aborta la transaccion
  return new;
end $$;
create trigger trg_apply_movement after insert on public.inventory_movements
  for each row execute function public.apply_movement();

-- ---------- PROMOCIONES ----------
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique,                         -- null = automatica
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  banner_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (discount_type <> 'percent' or discount_value <= 100)
);
create table public.promotion_products (
  promotion_id uuid references public.promotions(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  primary key (promotion_id, product_id)
);

create table public.favorites (
  user_id uuid references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------- PEDIDOS ----------
create sequence public.order_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  customer_name text not null, customer_phone text, customer_email text,
  delivery_method text not null check (delivery_method in ('pickup','delivery')),
  delivery_address text,
  payment_method text not null check (payment_method in ('yape','plin','transfer','cash_on_delivery')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','refunded')),
  status text not null default 'pending' check (status in
    ('pending','confirmed','preparing','ready','on_the_way','delivered','cancelled')),
  subtotal numeric(10,2) not null, discount numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0, total numeric(10,2) not null,
  promo_code text, notes text, admin_notes text,
  stock_returned boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (delivery_method <> 'delivery' or delivery_address is not null)
);
create index on public.orders(user_id, created_at desc);
create index on public.orders(status, created_at desc);
create trigger trg_orders_upd before update on public.orders
  for each row execute function public.set_updated_at();

-- Snapshot de precio/nombre/variante al momento de la compra
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null, sku text, size text not null, color text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  unit_cost numeric(10,2),
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null
);
create index on public.order_items(order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null, note text,
  changed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.order_status_history(order_id, created_at);

-- ---------- CONTENIDO Y CONSULTAS ----------
create table public.store_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.customer_inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  name text not null check (length(name) between 2 and 100),
  email text not null, message text not null check (length(message) between 5 and 2000),
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- FUNCIONES SEGURAS (precios, stock y estados se validan en el servidor)
-- =====================================================================

-- Precio efectivo vigente de un producto (promociones automaticas o precio oferta)
create or replace function public.effective_price(p_product uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select least(
    coalesce(p.sale_price, p.price),
    coalesce((select min(case pr.discount_type
        when 'percent' then p.price * (1 - pr.discount_value/100)
        else greatest(p.price - pr.discount_value, 0) end)
      from public.promotions pr
      join public.promotion_products pp on pp.promotion_id = pr.id
      where pp.product_id = p.id and pr.is_active and pr.code is null
        and now() between pr.starts_at and pr.ends_at), p.price))
  from public.products p where p.id = p_product;
$$;

-- p_items: [{"variant_id":"...","quantity":2}]
create or replace function public.create_order(
  p_items jsonb, p_delivery text, p_payment text,
  p_address text default null, p_notes text default null, p_promo_code text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_prof public.profiles%rowtype;
  v_order uuid := gen_random_uuid(); v_code text;
  it jsonb; v_var public.product_variants%rowtype; v_prod public.products%rowtype;
  v_price numeric; v_qty int; v_sub numeric := 0; v_disc numeric := 0; v_ship numeric := 0;
  v_promo public.promotions%rowtype; v_cost numeric;
begin
  if v_user is null then raise exception 'Debes iniciar sesion'; end if;
  select * into v_prof from public.profiles where id = v_user;
  if jsonb_array_length(coalesce(p_items,'[]'::jsonb)) = 0 then raise exception 'Carrito vacio'; end if;

  v_code := 'DC-' || to_char(now(),'YYYY') || '-' || nextval('public.order_seq');
  insert into public.orders(id, code, user_id, customer_name, customer_phone, customer_email,
     delivery_method, delivery_address, payment_method, subtotal, total, notes, promo_code)
  values (v_order, v_code, v_user, v_prof.full_name, v_prof.phone, v_prof.email,
     p_delivery, p_address, p_payment, 0, 0, p_notes, p_promo_code);

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it->>'quantity')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'Cantidad invalida'; end if;
    -- bloqueo de fila: evita ventas simultaneas de la misma unidad
    select * into v_var from public.product_variants
      where id = (it->>'variant_id')::uuid and is_active for update;
    if not found then raise exception 'Variante no disponible'; end if;
    select * into v_prod from public.products where id = v_var.product_id and is_active;
    if not found then raise exception 'Producto no disponible'; end if;
    if v_var.stock < v_qty then
      raise exception 'Stock insuficiente para % (% / %)', v_prod.name, v_var.size, v_var.color;
    end if;
    v_price := public.effective_price(v_prod.id);
    select unit_cost into v_cost from public.product_costs where product_id = v_prod.id;
    insert into public.order_items(order_id, product_id, variant_id, product_name, sku,
        size, color, unit_price, unit_cost, quantity, line_total)
      values (v_order, v_prod.id, v_var.id, v_prod.name, v_prod.sku, v_var.size, v_var.color,
        v_price, v_cost, v_qty, v_price * v_qty);
    insert into public.inventory_movements(variant_id, movement_type, delta, reason, order_id, created_by)
      values (v_var.id, 'sale', -v_qty, 'Pedido ' || v_code, v_order, v_user);
    v_sub := v_sub + v_price * v_qty;
  end loop;

  if p_promo_code is not null then
    select * into v_promo from public.promotions
      where upper(code) = upper(p_promo_code) and is_active and now() between starts_at and ends_at;
    if not found then raise exception 'Codigo de descuento no valido o vencido'; end if;
    v_disc := case v_promo.discount_type when 'percent' then round(v_sub * v_promo.discount_value/100, 2)
              else least(v_promo.discount_value, v_sub) end;
  end if;

  if p_delivery = 'delivery' then
    v_ship := coalesce((select (value #>> '{}')::numeric from public.store_settings where key='delivery_fee'), 0);
  end if;

  update public.orders set subtotal = v_sub, discount = v_disc, shipping = v_ship,
      total = v_sub - v_disc + v_ship where id = v_order;
  insert into public.order_status_history(order_id, status, note, changed_by)
    values (v_order, 'pending', 'Pedido registrado', v_user);
  return v_order;
end $$;

-- Cambio de estado (solo admin). Cancelar devuelve el stock una sola vez.
create or replace function public.update_order_status(p_order uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; r record;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Pedido no existe'; end if;
  if o.status = 'cancelled' then raise exception 'El pedido ya esta cancelado'; end if;
  if p_status = 'cancelled' and not o.stock_returned then
    for r in select variant_id, quantity from public.order_items where order_id = p_order and variant_id is not null loop
      insert into public.inventory_movements(variant_id, movement_type, delta, reason, order_id, created_by)
        values (r.variant_id, 'sale_return', r.quantity, 'Cancelacion ' || o.code, p_order, auth.uid());
    end loop;
    update public.orders set stock_returned = true where id = p_order;
  end if;
  update public.orders set status = p_status where id = p_order;
  insert into public.order_status_history(order_id, status, note, changed_by)
    values (p_order, p_status, p_note, auth.uid());
end $$;

create or replace function public.set_payment_status(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.orders set payment_status = p_status where id = p_order;
end $$;

-- Ajuste manual de inventario con motivo obligatorio (solo admin)
create or replace function public.adjust_stock(p_variant uuid, p_delta int, p_type text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_type not in ('initial','in','out','adjustment') then raise exception 'Tipo invalido'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Motivo obligatorio'; end if;
  insert into public.inventory_movements(variant_id, movement_type, delta, reason, created_by)
    values (p_variant, p_type, p_delta, p_reason, auth.uid());
end $$;

revoke all on function public.create_order, public.update_order_status,
  public.set_payment_status, public.adjust_stock from public, anon;
grant execute on function public.create_order, public.update_order_status,
  public.set_payment_status, public.adjust_stock, public.effective_price to authenticated;
grant execute on function public.effective_price to anon;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.promotions enable row level security;
alter table public.promotion_products enable row level security;
alter table public.favorites enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.store_settings enable row level security;
alter table public.customer_inquiries enable row level security;

-- profiles: cada quien ve/edita lo suyo (el rol esta protegido por trigger)
create policy prof_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy prof_update on public.profiles for update using (id = auth.uid() or public.is_admin());

create policy addr_all on public.addresses for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addr_admin_read on public.addresses for select using (public.is_admin());

-- catalogo: lectura publica de lo activo; escritura solo admin
create policy cat_read on public.categories for select using (is_active or public.is_admin());
create policy cat_admin on public.categories for all using (public.is_admin()) with check (public.is_admin());
create policy prod_read on public.products for select using (is_active or public.is_admin());
create policy prod_admin on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy cost_admin on public.product_costs for all using (public.is_admin()) with check (public.is_admin());
create policy var_read on public.product_variants for select using (is_active or public.is_admin());
create policy var_admin on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy img_read on public.product_images for select using (true);
create policy img_admin on public.product_images for all using (public.is_admin()) with check (public.is_admin());

-- inventario: solo admin (los clientes nunca escriben stock; lo hace create_order)
create policy inv_admin on public.inventory_movements for select using (public.is_admin());

-- promociones: lectura publica de vigentes
create policy promo_read on public.promotions for select
  using ((is_active and now() between starts_at and ends_at) or public.is_admin());
create policy promo_admin on public.promotions for all using (public.is_admin()) with check (public.is_admin());
create policy promop_read on public.promotion_products for select using (true);
create policy promop_admin on public.promotion_products for all using (public.is_admin()) with check (public.is_admin());

create policy fav_own on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- pedidos: el cliente solo LEE los suyos; crear/cambiar solo por funciones seguras
create policy ord_read on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy ordi_read on public.order_items for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy hist_read on public.order_status_history for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

create policy set_read on public.store_settings for select using (true);
create policy set_admin on public.store_settings for all using (public.is_admin()) with check (public.is_admin());

create policy inq_insert on public.customer_inquiries for insert with check (true);
create policy inq_admin on public.customer_inquiries for select using (public.is_admin());
create policy inq_admin_upd on public.customer_inquiries for update using (public.is_admin());

-- =====================================================================
-- REALTIME (sincronizacion cliente <-> administrador)
-- =====================================================================
alter publication supabase_realtime add table
  public.products, public.product_variants, public.product_images,
  public.promotions, public.orders, public.order_status_history, public.store_settings;

-- =====================================================================
-- STORAGE: bucket publico de lectura, escritura solo admin
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images','product-images', true, 3145728,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "img public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "img admin write" on storage.objects for insert
  with check (bucket_id = 'product-images' and public.is_admin());
create policy "img admin update" on storage.objects for update
  using (bucket_id = 'product-images' and public.is_admin());
create policy "img admin delete" on storage.objects for delete
  using (bucket_id = 'product-images' and public.is_admin());

-- =====================================================================
-- DATOS INICIALES MINIMOS (categorias y ajustes editables; datos DEMO)
-- =====================================================================
insert into public.categories(name, slug, sort_order) values
 ('Blusas y tops','blusas-tops',1),('Polos','polos',2),('Pantalones y jeans','pantalones-jeans',3),
 ('Vestidos','vestidos',4),('Faldas','faldas',5),('Casacas y chaquetas','casacas-chaquetas',6),
 ('Conjuntos','conjuntos',7),('Accesorios','accesorios',8),('Nuevas colecciones','nuevas-colecciones',9),
 ('Ofertas','ofertas',10) on conflict do nothing;

insert into public.store_settings(key, value) values
 ('business_name','"D''Castillo Moda"'),('slogan','"Eslogan de demostracion"'),
 ('address','"Direccion de demostracion"'),('whatsapp','""'),
 ('hours','"Lun-Sab 9:00-20:00 (demostrativo)"'),('delivery_fee','5'),
 ('return_policy','"Politica de cambios y devoluciones (editable)"')
 on conflict do nothing;

-- =====================================================================
-- PRIMERA CUENTA ADMINISTRADORA (procedimiento seguro)
-- 1) Registrate normalmente en la tienda con tu correo.
-- 2) En SQL Editor ejecuta (cambiando el correo):
--    update public.profiles set role = 'admin' where email = 'tu-correo@ejemplo.com';
-- Nadie puede auto-asignarse admin desde la app (trigger protect_role + RLS).
-- =====================================================================
