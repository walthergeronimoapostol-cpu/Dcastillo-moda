-- =====================================================================
-- Datos DEMO: 8 clientes ficticios + ~40 pedidos historicos (ultimos 60 dias)
-- Ejecutar despues de 01, 02 y 03. NO descuenta stock (es historial ficticio).
-- Los clientes demo NO pueden iniciar sesion (sin contrasena). Sirven para el dashboard.
-- Crea usuarios en auth.users directamente: si tu version de Supabase rechaza el
-- INSERT, avisame el error y lo ajusto.
--
-- LIMPIEZA (en este orden):
--   delete from public.orders where is_demo;
--   delete from auth.users where email like '%@demo.dcastillo.test';
-- =====================================================================
do $$
declare
  names text[] := array['Lucía Ramos','Carlos Mendoza','Valeria Quispe','Diego Salazar','Camila Torres','Andrea Rojas','Jorge Paredes','Marisol Vega'];
  uids uuid[] := '{}'; u uuid; i int; j int; n int;
  v record; o uuid; st text; pm text; dm text; ps text; created timestamptz;
  sub numeric; qty int; price numeric; cost numeric; k int;
  sts text[] := array['delivered','delivered','delivered','confirmed','preparing','ready','on_the_way','pending','pending','cancelled'];
  pms text[] := array['yape','plin','transfer','cash_on_delivery'];
begin
  for i in 1..8 loop
    u := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
    values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'cliente' || i || '@demo.dcastillo.test', now(),
            jsonb_build_object('full_name', names[i], 'phone', '9' || lpad((10000000 + i * 1111)::text, 8, '0')), now(), now());
    uids := uids || u;
    update public.profiles set is_demo = true where id = u;
  end loop;

  for i in 1..40 loop
    u := uids[1 + (i % 8)];
    st := sts[1 + (i % 10)]; pm := pms[1 + (i % 4)]; dm := case when i % 3 = 0 then 'delivery' else 'pickup' end;
    created := now() - (random() * 60) * interval '1 day';
    ps := case when st in ('delivered','on_the_way','ready','preparing') then 'paid' when st = 'confirmed' and i % 2 = 0 then 'paid' else 'pending' end;
    o := gen_random_uuid(); sub := 0;
    insert into public.orders(id, code, user_id, customer_name, customer_phone, customer_email, delivery_method, delivery_address,
        payment_method, payment_status, status, subtotal, total, stock_returned, is_demo, created_at, updated_at)
      select o, 'DC-DEMO-' || (1000 + i), u, p.full_name, p.phone, p.email, dm, case when dm = 'delivery' then 'Dirección demo ' || i end,
             pm, ps, st, 0, 0, st = 'cancelled', true, created, created from public.profiles p where p.id = u;
    n := 1 + (i % 3);
    for j in 1..n loop
      select pv.id as vid, pr.id as pid, pr.name, pr.sku, pv.size, pv.color, coalesce(pr.sale_price, pr.price) as price,
             (select unit_cost from public.product_costs c where c.product_id = pr.id) as cost
        into v from public.product_variants pv join public.products pr on pr.id = pv.product_id
        where pr.is_demo order by random() limit 1;
      qty := 1 + (j % 2);
      insert into public.order_items(order_id, product_id, variant_id, product_name, sku, size, color, unit_price, unit_cost, quantity, line_total)
        values (o, v.pid, v.vid, v.name, v.sku, v.size, v.color, v.price, v.cost, qty, v.price * qty);
      sub := sub + v.price * qty;
    end loop;
    k := case when dm = 'delivery' then 5 else 0 end;
    update public.orders set subtotal = sub, shipping = k, total = sub + k where id = o;
    insert into public.order_status_history(order_id, status, note, created_at) values (o, 'pending', 'Pedido registrado (demo)', created);
    if st <> 'pending' then
      insert into public.order_status_history(order_id, status, note, created_at) values (o, st, 'Estado demo', created + interval '2 hours');
    end if;
  end loop;
end $$;
