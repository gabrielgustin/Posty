-- Agregar una marca nueva dentro del plan Multimarcas ("Agencia").
-- Cada marca es una fila de `cuentas`; la persona es miembro de cada una.
-- Para saber qué marcas son de la misma agencia se usa el campo `grupo` dentro del perfil (jsonb):
-- es el id de la primera cuenta. La primera cuenta (creada en el alta) no tiene `grupo`: su grupo es su propio id.
-- Así no hace falta una tabla nueva. Las marcas agregadas llevan `grupo` = id de la primera.
--
-- Seguridad: el navegador solo manda el nombre/colores/etc. Plan, marcas contratadas, reel y fin de la prueba
-- se copian de la cuenta de origen dentro de la base; el cupo se controla acá, no en la pantalla.
create function public.agregar_marca(p_cuenta_origen text, p_slug text, p_perfil jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := (select auth.uid());
  reservadas text[] := array['alta','api','ingresar','precios','ayuda','admin','app','panel','planes','contacto','terminos','privacidad','_next','marca','aliados'];
  origen public.cuentas%rowtype;
  grupo_id text;
  contratadas int;
  usadas int;
  perfil_nuevo jsonb;
begin
  if usuario is null then
    raise exception 'Tenés que iniciar sesión para agregar una marca';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then
    raise exception 'Esa dirección no es válida';
  end if;
  if p_slug = any (reservadas) then
    raise exception 'Esa dirección no está disponible';
  end if;

  select * into origen from public.cuentas where id = p_cuenta_origen;
  if not found or not privado.es_miembro(p_cuenta_origen, array['dueno']) then
    raise exception 'No podés agregar marcas desde esa cuenta';
  end if;
  if origen.estado = 'suspendida' then
    raise exception 'La cuenta está suspendida';
  end if;
  if origen.perfil->>'marcasContratadas' is null
     or (origen.perfil->>'marcasContratadas') !~ '^[0-9]+$' then
    raise exception 'Tu plan no incluye varias marcas';
  end if;
  contratadas := (origen.perfil->>'marcasContratadas')::int;
  grupo_id := coalesce(nullif(origen.perfil->>'grupo', ''), origen.id);

  -- Un solo alta a la vez por agencia, para que dos pedidos simultáneos no pasen el cupo.
  perform pg_advisory_xact_lock(hashtext('agregar_marca:' || usuario::text || ':' || grupo_id));

  select count(*) into usadas
  from public.cuentas c
  join public.miembros m on m.cuenta_id = c.id and m.usuario_id = usuario
  where c.perfil->>'marcasContratadas' is not null
    and (c.id = grupo_id or c.perfil->>'grupo' = grupo_id);
  if usadas >= contratadas then
    raise exception 'Tu plan incluye % marcas y ya usás todas. Escribinos para sumar más.', contratadas;
  end if;

  -- Lo que viene del navegador, sin lo que solo la base puede decidir; lo demás se copia de la cuenta de origen.
  perfil_nuevo := coalesce(p_perfil, '{}'::jsonb) - 'bajaSolicitada' - 'fotos' - 'reelMensual' - 'pruebaHasta' - 'estado';
  perfil_nuevo := perfil_nuevo || jsonb_build_object('marcasContratadas', contratadas, 'grupo', grupo_id);
  if origen.perfil ? 'reelMensual' then
    perfil_nuevo := perfil_nuevo || jsonb_build_object('reelMensual', origen.perfil->'reelMensual');
  end if;
  if origen.perfil ? 'pruebaHasta' then
    perfil_nuevo := perfil_nuevo || jsonb_build_object('pruebaHasta', origen.perfil->'pruebaHasta');
  end if;

  begin
    insert into public.cuentas (id, slug, plan, estado, perfil)
    values (p_slug, p_slug, origen.plan, 'activa', perfil_nuevo);
  exception when unique_violation then
    raise exception 'Esa dirección ya está en uso';
  end;
  insert into public.miembros (cuenta_id, usuario_id, rol) values (p_slug, usuario, 'dueno');
  return p_slug;
end $$;
revoke all on function public.agregar_marca(text, text, jsonb) from public, anon;
grant execute on function public.agregar_marca(text, text, jsonb) to authenticated;

-- El cupo de marcas, el reel, la prueba gratis y el grupo viven en el perfil, que los miembros pueden editar:
-- sin esto, alguien podría subirse el cupo desde el navegador. Solo la administración los cambia.
create or replace function privado.proteger_cuenta() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizada = now();
  if current_user in ('authenticated', 'anon') and not privado.es_admin() then
    if (new.slug, new.plan, new.estado) is distinct from (old.slug, old.plan, old.estado) then
      raise exception 'Solo la administración puede cambiar el plan, el estado o la dirección de una cuenta';
    end if;
    if (new.perfil->'marcasContratadas', new.perfil->'reelMensual', new.perfil->'pruebaHasta', new.perfil->'grupo')
       is distinct from
       (old.perfil->'marcasContratadas', old.perfil->'reelMensual', old.perfil->'pruebaHasta', old.perfil->'grupo') then
      raise exception 'Solo la administración puede cambiar las condiciones del plan';
    end if;
  end if;
  return new;
end $$;

-- Para revertir:
--   drop function public.agregar_marca(text, text, jsonb);
--   y volver privado.proteger_cuenta() a la versión de 20261013000000_esquema_inicial.sql (sin el control del perfil).
-- (las marcas ya creadas quedan como cuentas normales; si hace falta borrarlas:
--  delete from public.cuentas where perfil->>'grupo' is not null;)
