-- =====================================================================
-- Parche Etapa 5 (ejecutar despues de 01 y 02): notas internas del admin
-- Las notas solo se modifican mediante esta funcion (no hay UPDATE directo sobre orders).
-- =====================================================================
create or replace function public.set_admin_notes(p_order uuid, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.orders set admin_notes = p_notes where id = p_order;
end $$;
revoke all on function public.set_admin_notes from public, anon;
grant execute on function public.set_admin_notes to authenticated;

-- =====================================================================
-- CORRECCION DE SEGURIDAD (si ya ejecutaste una version anterior del 01):
-- el trigger que protege el rol debe correr SIN security definer.
-- =====================================================================
create or replace function public.protect_role() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  return new;
end $$;
