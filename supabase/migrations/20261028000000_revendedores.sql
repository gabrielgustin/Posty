-- Revendedores (marca blanca): cuentas que un cliente de Posty revende con su propio dominio y su marca.
-- Se marcan con perfil.revendedor (por ejemplo 'tucontenido'; la lista vive en lib/plataforma.ts).
-- Solo la administración lo fija (alta manual desde /admin con la clave secreta). Una persona no puede
-- ponérselo ni sacárselo, y las marcas extra de un grupo heredan el de su cuenta principal.

-- 1. Al crear: lo del navegador se descarta; una marca extra copia el de la principal.
create or replace function privado.fijar_revendedor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.perfil ? 'grupo' then
    new.perfil := (new.perfil - 'revendedor') || coalesce(
      (select jsonb_build_object('revendedor', c.perfil -> 'revendedor')
       from public.cuentas c
       where c.id = new.perfil ->> 'grupo' and c.perfil ? 'revendedor'),
      '{}'::jsonb);
  elsif coalesce((select auth.jwt()) ->> 'role', '') in ('authenticated', 'anon') and not privado.es_admin() then
    new.perfil := new.perfil - 'revendedor';
  end if;
  return new;
end $$;

create trigger fijar_revendedor before insert on public.cuentas
  for each row execute function privado.fijar_revendedor();

-- 2. Al editar: mismo control que el resto de las condiciones del plan, sumando 'revendedor'.
create or replace function privado.proteger_cuenta() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizada = now();
  if current_user in ('authenticated', 'anon') and not privado.es_admin() then
    if (new.slug, new.plan, new.estado) is distinct from (old.slug, old.plan, old.estado) then
      raise exception 'Solo la administración puede cambiar el plan, el estado o la dirección de una cuenta';
    end if;
    if (new.perfil->'marcasContratadas', new.perfil->'reelMensual', new.perfil->'pruebaHasta', new.perfil->'grupo', new.perfil->'revendedor')
       is distinct from
       (old.perfil->'marcasContratadas', old.perfil->'reelMensual', old.perfil->'pruebaHasta', old.perfil->'grupo', old.perfil->'revendedor') then
      raise exception 'Solo la administración puede cambiar las condiciones del plan';
    end if;
  end if;
  return new;
end $$;

-- ── Para revertir ───────────────────────────────────────────────────────────────────────────────
--   drop trigger fijar_revendedor on public.cuentas;
--   drop function privado.fijar_revendedor();
--   y volver privado.proteger_cuenta() a la versión de 20261016000100_agregar_marca.sql.
