-- =====================================================================
-- D'Castillo Moda - Datos DEMOSTRATIVOS (ejecutar despues de 01_schema.sql)
-- Todos los registros llevan is_demo = true y el SKU empieza con DEMO-.
-- Imagenes: recursos de muestra de picsum.photos (marcadores de posicion,
-- NO son fotos reales de prendas). El administrador puede reemplazarlas.
-- Para borrar todo lo demo:  delete from public.products where is_demo;
-- =====================================================================
do $$
declare
  -- [nombre, slug categoria, precio, precio oferta (0 = sin oferta), material, nuevo, destacado]
  items jsonb := '[
   ["Blusa satinada manga larga","blusas-tops",69.90,0,"Poliester satinado",true,true],
   ["Top acanalado básico","blusas-tops",39.90,29.90,"Algodón elastizado",false,false],
   ["Blusa con lazo al cuello","blusas-tops",79.90,0,"Gasa",true,false],
   ["Top cruzado","blusas-tops",49.90,0,"Algodón",false,false],
   ["Polo oversize básico","polos",35.90,0,"Algodón pima",false,true],
   ["Polo estampado urbano","polos",45.90,34.90,"Algodón",false,false],
   ["Polo manga larga cuello alto","polos",55.90,0,"Algodón elastizado",true,false],
   ["Jean recto tiro alto","pantalones-jeans",119.90,89.90,"Denim 98% algodón",false,true],
   ["Jean mom fit","pantalones-jeans",129.90,0,"Denim",true,false],
   ["Pantalón palazzo","pantalones-jeans",99.90,0,"Crepe",false,false],
   ["Pantalón cargo","pantalones-jeans",109.90,0,"Drill",false,false],
   ["Vestido midi floral","vestidos",139.90,0,"Viscosa",true,true],
   ["Vestido negro ajustado","vestidos",119.90,89.90,"Poliester elastizado",false,false],
   ["Vestido camisero","vestidos",129.90,0,"Algodón",false,false],
   ["Vestido de lino verano","vestidos",149.90,0,"Lino mezcla",true,false],
   ["Falda plisada midi","faldas",79.90,0,"Poliester",false,false],
   ["Falda jean mini","faldas",69.90,49.90,"Denim",false,false],
   ["Falda satinada larga","faldas",89.90,0,"Satín",true,false],
   ["Casaca de cuero sintético","casacas-chaquetas",189.90,0,"Cuero sintético",false,true],
   ["Chaqueta jean clásica","casacas-chaquetas",159.90,129.90,"Denim",false,false],
   ["Blazer estructurado","casacas-chaquetas",179.90,0,"Mezcla de poliester",true,false],
   ["Cortaviento ligero","casacas-chaquetas",139.90,0,"Nylon",false,false],
   ["Conjunto lino top y pantalón","conjuntos",169.90,0,"Lino mezcla",true,true],
   ["Conjunto deportivo jogger","conjuntos",129.90,99.90,"Algodón frisa",false,false],
   ["Conjunto falda y blusa","conjuntos",149.90,0,"Crepe",false,false],
   ["Cinturón de cuero","accesorios",39.90,0,"Cuero sintético",false,false],
   ["Bufanda tejida","accesorios",45.90,0,"Acrílico",false,false],
   ["Bolso tote","accesorios",89.90,69.90,"Lona",false,true],
   ["Gorro beanie","accesorios",29.90,0,"Acrílico",true,false],
   ["Pañuelo de seda","accesorios",35.90,0,"Poliester",false,false]
  ]';
  it jsonb; i int := 0; v_prod uuid; v_cat uuid; v_var uuid;
  colors text[] := array['Negro','Beige','Blanco','Azul'];
  sizes  text[] := array['S','M','L'];
  c text; s text; k int; v_stock int;
begin
  for it in select * from jsonb_array_elements(items) loop
    i := i + 1;
    select id into v_cat from public.categories where slug = it->>1;
    insert into public.products(sku, name, category_id, description, material, price, sale_price,
                                is_new, is_featured, is_demo)
    values ('DEMO-' || lpad(i::text, 3, '0'), it->>0, v_cat,
            'Descripción de demostración para ' || (it->>0) || '. Reemplazar con datos reales.',
            it->>4, (it->>2)::numeric,
            nullif((it->>3)::numeric, 0), (it->>5)::boolean, (it->>6)::boolean, true)
    returning id into v_prod;

    insert into public.product_costs(product_id, unit_cost)
      values (v_prod, round((it->>2)::numeric * 0.45, 2));

    insert into public.product_images(product_id, url, sort_order) values
      (v_prod, 'https://picsum.photos/seed/dc' || i || 'a/600/800', 0),
      (v_prod, 'https://picsum.photos/seed/dc' || i || 'b/600/800', 1);

    -- 2 colores x 3 tallas por producto
    k := 0;
    foreach c in array array[colors[1 + (i % 4)], colors[1 + ((i + 1) % 4)]] loop
      foreach s in array sizes loop
        k := k + 1;
        v_stock := case
          when i in (5, 15, 28) then 0                     -- productos AGOTADOS
          when i in (3, 10, 21) then (k % 2) + 1           -- stock BAJO (1-2 por variante)
          else 4 + ((i + k) % 9) end;
        insert into public.product_variants(product_id, size, color)
          values (v_prod, s, c) returning id into v_var;
        if v_stock > 0 then
          insert into public.inventory_movements(variant_id, movement_type, delta, reason)
            values (v_var, 'initial', v_stock, 'Stock inicial (demo)');
        end if;
      end loop;
    end loop;
  end loop;

  -- Promocion demostrativa: 10% en Polos, vigente 30 dias
  insert into public.promotions(name, discount_type, discount_value, starts_at, ends_at, is_demo)
    values ('Semana del Polo (demo)', 'percent', 10, now() - interval '1 day', now() + interval '30 days', true);
  insert into public.promotion_products(promotion_id, product_id)
    select (select id from public.promotions where name = 'Semana del Polo (demo)'), p.id
    from public.products p join public.categories c on c.id = p.category_id
    where c.slug = 'polos' and p.is_demo;

  -- Codigo de descuento demostrativo
  insert into public.promotions(name, code, discount_type, discount_value, starts_at, ends_at, is_demo)
    values ('Código de bienvenida (demo)', 'BIENVENIDA10', 'percent', 10, now() - interval '1 day', now() + interval '90 days', true);
end $$;

-- PENDIENTE (Etapa 5): clientes y pedidos ficticios. Requieren usuarios reales en
-- auth.users, por lo que se generan con un script aparte tras crear cuentas de prueba.
