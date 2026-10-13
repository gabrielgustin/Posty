-- Alta de una cuenta por parte de una persona ya registrada: crea la cuenta y la hace su dueña.
-- Es la única forma de crear cuentas desde el navegador (la tabla no tiene permiso de insertar).
create function public.crear_cuenta(p_slug text, p_plan text, p_perfil jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := (select auth.uid());
  reservadas text[] := array['alta','api','ingresar','precios','ayuda','admin','app','panel','planes','contacto','terminos','privacidad','_next','marca','aliados'];
begin
  if usuario is null then
    raise exception 'Tenés que iniciar sesión para crear una cuenta';
  end if;
  if p_plan not in ('inicial', 'avanzado') then
    raise exception 'Plan inválido';
  end if;
  if p_slug = any (reservadas) then
    raise exception 'Esa dirección no está disponible';
  end if;
  insert into public.cuentas (id, slug, plan, estado, perfil)
  values (p_slug, p_slug, p_plan, 'activa', coalesce(p_perfil, '{}'::jsonb));
  insert into public.miembros (cuenta_id, usuario_id, rol) values (p_slug, usuario, 'dueno');
  return p_slug;
end $$;
revoke all on function public.crear_cuenta(text, text, jsonb) from public, anon;
grant execute on function public.crear_cuenta(text, text, jsonb) to authenticated;
