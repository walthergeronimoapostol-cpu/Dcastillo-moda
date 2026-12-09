# D'Castillo Moda – Sistema Integral de Comercio Electrónico y Gestión Comercial

Aplicación web Full Stack (proyecto académico): tienda virtual para clientes y panel administrativo, conectados a una base de datos en línea (Supabase).

> Todos los datos del negocio (dirección, WhatsApp, precios, fotos) son **de demostración** y se editan desde el panel. Las problemáticas del negocio son hipótesis del proyecto, no hechos comprobados.

## Estado actual

| Módulo | Estado |
|---|---|
| Base de datos, RLS, funciones seguras, storage (`01_schema.sql`) | Hecho. Ejecutado sin errores en un PostgreSQL 16 local con una simulación de Supabase |
| Datos demo: 30 productos, 180 variantes, promociones (`02_seed_demo.sql`) | Hecho, ejecutado en la misma simulación |
| Tienda: inicio, catálogo con filtros, detalle, favoritos, carrito, login/registro, ayuda/FAQ | Hecho (compila) |
| Checkout en 6 pasos, cuenta del cliente, seguimiento en vivo | Hecho (compila) |
| Panel admin: dashboard con gráficos, productos (CRUD + fotos), inventario, pedidos, promociones, clientes, contenido, reportes (CSV/imprimir) | Hecho (compila) |
| Clientes y pedidos ficticios (`04_demo_orders.sql`) | Hecho, ejecutado en la simulación |

**Qué se verificó y qué no.** `npm run build` compila sin errores de TypeScript y los 4 scripts SQL corren completos en PostgreSQL local. La lógica de pedidos, stock y permisos se probó **a nivel de base de datos** (ver tabla de pruebas). **No se ha probado nada contra un proyecto real de Supabase** (Auth, Storage, Realtime) **ni la interfaz en un navegador**: eso se hace en la etapa de publicación.

## Tecnologías
React + TypeScript + Vite, Tailwind CSS, React Router, Lucide, Recharts · Supabase (PostgreSQL, Auth, Storage, Realtime) · GitHub · Vercel.

## Estructura
```
supabase/        01_schema.sql, 02_seed_demo.sql, 03_orders_patch.sql, 04_demo_orders.sql
docs/            PROYECTO_Y_GUION.md (problemática, beneficios, guion de exposición)
src/
  lib/           cliente Supabase, tipos, utilidades
  context/       Auth (sesión, rol, favoritos) y Cart (carrito temporal)
  hooks/         catálogo y ajustes con sincronización en vivo
  components/    Layout, ProductCard, Modal, OrderProgress
  pages/         tienda del cliente
  pages/admin/   panel administrativo
```

## Seguridad (resumen)
- Autenticación con Supabase Auth; las contraseñas nunca pasan por tablas propias.
- Rol en `profiles.role`. Un trigger impide que un cliente cambie su propio rol.
- RLS en todas las tablas. El cliente solo lee sus pedidos; solo el administrador escribe catálogo, inventario y ajustes.
- Pedidos, precios y stock se calculan en funciones SQL (`create_order`, `update_order_status`, `adjust_stock`), no en el navegador.
- El costo unitario está en una tabla aparte (`product_costs`), solo visible para administradores.
- La clave `anon` es pública por diseño; **nunca** pongas la `service_role` en el frontend ni en el repositorio.

---

# Guía paso a paso

## 1. Subir el código a GitHub
1. Entra a https://github.com/new, crea un repositorio llamado `dcastillo-moda` (privado o público) **sin** README, .gitignore ni licencia.
2. En tu computadora, descomprime el proyecto, abre una terminal dentro de la carpeta y ejecuta:
```bash
git init
git add .
git commit -m "D'Castillo Moda: versión inicial"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/dcastillo-moda.git
git push -u origin main
```
3. Comprueba en GitHub que **no** aparezca ningún archivo `.env`. (`.gitignore` ya lo excluye.)
4. En la pestaña *Actions* verás "Verificar compilación"; debe quedar en verde.

## 2. Crear el proyecto en Supabase
1. https://supabase.com → *New project*. Anota la contraseña de la base de datos (no va al repositorio).
2. Espera a que termine de crearse.

## 3. Ejecutar los scripts SQL
En *SQL Editor → New query*, ejecuta **uno por uno y en este orden**, pegando el contenido completo:
1. `supabase/01_schema.sql`
2. `supabase/02_seed_demo.sql`
3. `supabase/03_orders_patch.sql`
4. `supabase/04_demo_orders.sql` (opcional: 8 clientes y ~40 pedidos ficticios para ver el dashboard con datos; si Supabase rechaza el INSERT en `auth.users`, omítelo)

Si algún script muestra un error, **cópialo exacto** y revísalo antes de continuar. Si `01` se interrumpió a medias, borra lo creado o crea un proyecto nuevo y vuelve a empezar.

## 4. Configurar la autenticación
*Authentication → Providers → Email*: habilitado.
- Para demostraciones rápidas puedes desactivar *Confirm email* (así cualquier cuenta ficticia entra al instante). Si lo dejas activado, los usuarios deben confirmar por correo.
- *Authentication → URL Configuration*: pon como **Site URL** la dirección de Vercel (paso 8) y agrégala también en *Redirect URLs*; sirve para el enlace de recuperar contraseña. Mientras pruebas en local usa `http://localhost:5173`.

## 5. Almacenamiento de imágenes
El script 01 ya crea el bucket público `product-images` (máx. 3 MB, JPG/PNG/WebP) con permisos de escritura solo para administradores. Verifícalo en *Storage*.

## 6. Permisos (RLS)
Ya están definidos en el script 01. En *Authentication → Policies* deberías ver políticas en todas las tablas.

## 7. Variables de entorno
En *Project Settings → API* copia:
- **Project URL**
- **anon public key**

Local: copia `.env.example` a `.env` y pega los valores. Luego:
```bash
npm install
npm run dev
```
Abre http://localhost:5173.

## 8. Conectar GitHub con Vercel y publicar
1. https://vercel.com → *Add New → Project* → importa el repositorio `dcastillo-moda`.
2. Framework: *Vite* (se detecta solo). Build: `npm run build`; salida: `dist`.
3. En *Environment Variables* agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con tus valores.
4. *Deploy*. Cada `git push` a `main` republica automáticamente.
5. Copia la URL resultante a *Site URL* de Supabase (paso 4).

## 9. Crear la primera cuenta administradora
1. En la tienda publicada, regístrate con tu correo (queda como cliente).
2. En Supabase → *SQL Editor* ejecuta, cambiando el correo:
```sql
update public.profiles set role = 'admin' where email = 'tu-correo@ejemplo.com';
```
3. Cierra sesión y vuelve a entrar: aparecerá el botón **Admin** en la barra superior (`/admin`).

Nadie puede darse el rol de administrador desde la aplicación.

## 10. Verificar desde distintos dispositivos
Abre la tienda en el celular y el panel `/admin` en la computadora. Cambia un precio en el panel y comprueba que la tienda lo refleje; haz un pedido desde el celular y observa que aparece en *Pedidos* sin recargar.

## 11. Datos demo
Todos los registros demo llevan `is_demo = true` y SKU `DEMO-###`. Para quitarlos: desde el panel (desactivar/eliminar) o en SQL: `delete from public.products where is_demo;`. Las imágenes demo son marcadores de `picsum.photos`; reemplázalas con fotos propias.

---

# Guías breves

**Cliente:** regístrate → explora el catálogo y filtra → elige talla y color → carrito → *Continuar* y completa los 6 pasos → sigue el estado en *Mi cuenta*. El pago se registra, no se cobra en línea; el negocio lo confirma.

**Administrador:** *Productos* (crear/editar, fotos, variantes, activar/desactivar) · *Inventario* (entradas, salidas, ajustes con motivo) · *Pedidos* (confirmar pago, cambiar estado, cancelar devuelve el stock, exportar CSV).

---

# Pruebas de funcionamiento

Leyenda: **SQL local** = ejecutada contra PostgreSQL 16 local con simulación de Supabase (la lógica de base de datos). **Pendiente** = requiere el proyecto real y/o el navegador.

| # | Prueba | Estado |
|---|---|---|
| 1 | Registrar un cliente | Parcial: el trigger crea el perfil como `customer` (SQL local); falta probar Auth real |
| 2 | Iniciar y cerrar sesión | Pendiente |
| 3 | Registrar un producto desde el panel | Pendiente |
| 4 | El producto aparece en la tienda | Pendiente |
| 5 | Cambiar precio y ver actualización | Pendiente (Realtime) |
| 6 | Cambiar una fotografía | Pendiente (Storage) |
| 7 | Agregar productos al carrito | Pendiente |
| 8 | Registrar un pedido | SQL local: OK (código, total, estado, historial) |
| 9 | El pedido aparece en el panel | Pendiente (interfaz y Realtime) |
| 10 | Cambiar el estado del pedido | SQL local: OK (pendiente → confirmado → cancelado, con historial) |
| 11 | El cliente ve el nuevo estado | Pendiente (interfaz y Realtime) |
| 12 | Descuento de inventario | SQL local: OK (6 → 4 al pedir 2 unidades) |
| 13 | Cancelar y devolver stock | SQL local: OK; una segunda cancelación se rechaza y no duplica el stock |
| 14 | Indicadores del dashboard | Pendiente (interfaz); los datos demo de `04` cargan sin errores |
| 15 | Persistencia de datos | Pendiente (Supabase real) |
| 16 | Cliente no entra al panel | SQL local: un cliente no puede llamar funciones de admin ni cambiarse el rol; falta probar la redirección en el navegador |
| 17 | Cliente no ve pedidos ajenos | SQL local: OK (otro cliente ve 0) |
| 18 | Funcionamiento en dos dispositivos | Pendiente |
| 19 | No comprar más que el stock | SQL local: OK (rechaza cantidades mayores y stock negativo) |
| 20 | Aplicación y expiración de promociones | SQL local: precio con 10 % y código `BIENVENIDA10` OK; expiración por fecha en la consulta, sin probar con reloj |

Además se verificó: el cliente no lee `product_costs`, no modifica productos, y un usuario sin sesión no puede crear pedidos.

**Falla encontrada y corregida durante las pruebas:** en una versión previa del script un cliente podía volverse administrador (el trigger de protección corría con permisos del dueño). Ya está corregida en `01_schema.sql` y en `03_orders_patch.sql`; si ejecutaste una versión anterior del 01, ejecuta el 03 actualizado.

## Solución de problemas
- **Pantalla sin productos / aviso naranja:** faltan las variables `VITE_SUPABASE_*`.
- **Error `permission denied` o lista vacía en el panel:** tu cuenta aún no es `admin` (paso 9) o no cerraste sesión después de cambiar el rol.
- **No sube fotos:** revisa que exista el bucket `product-images` y que tu rol sea admin.
- **404 al refrescar una ruta en Vercel:** verifica que `vercel.json` esté en el repositorio.
