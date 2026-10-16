-- Fondos de portada generados con IA (plan Imparable, etapa 5 de las placas).
--
-- Cada intento se reserva antes de llamar a la IA, con la cuenta bloqueada, para que dos pedidos
-- simultáneos no se pasen del tope. Hay dos límites por mes:
--   · tope: fondos aceptados (operacion = 'fondo-ia');
--   · techo: todos los intentos, aceptados o no (operacion like 'fondo-ia%'), que se pasa como 3× el tope.
-- Un intento que quedó colgado (el servidor se cortó) sigue contando para el techo.
--
-- Para revertir:
--   drop function public.reservar_fondo_ia(text, int, int);
--   drop function public.cerrar_fondo_ia(bigint, text, numeric);
--   drop function public.estado_fondos_ia(text);

create function public.reservar_fondo_ia(p_cuenta text, p_tope int, p_techo int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_aceptados int;
  v_intentos int;
  v_id bigint;
begin
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  if not exists (select 1 from public.cuentas where id = p_cuenta and plan = 'avanzado') then
    raise exception 'El fondo con IA es del plan Imparable';
  end if;

  perform pg_advisory_xact_lock(hashtext('fondo-ia:' || p_cuenta));

  select count(*) filter (where operacion = 'fondo-ia')::int, count(*)::int
    into v_aceptados, v_intentos
  from public.uso_ia
  where cuenta_id = p_cuenta
    and operacion like 'fondo-ia%'
    and fecha >= date_trunc('month', now());

  if v_aceptados >= p_tope or v_intentos >= p_techo then
    return null;
  end if;

  insert into public.uso_ia (cuenta_id, operacion, modelo, costo_usd)
  values (p_cuenta, 'fondo-ia-intento', 'fal-ai/z-image/turbo', 0)
  returning id into v_id;
  return v_id;
end $$;

create function public.cerrar_fondo_ia(p_id bigint, p_resultado text, p_costo numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_cuenta text;
begin
  if p_resultado not in ('fondo-ia', 'fondo-ia-rechazado', 'fondo-ia-fallo') then
    raise exception 'Resultado desconocido';
  end if;
  select cuenta_id into v_cuenta from public.uso_ia where id = p_id and operacion = 'fondo-ia-intento';
  if v_cuenta is null or not (privado.es_miembro(v_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a ese intento';
  end if;
  update public.uso_ia set operacion = p_resultado, costo_usd = greatest(p_costo, 0) where id = p_id;
end $$;

create function public.estado_fondos_ia(p_cuenta text) returns table (aceptados int, intentos int)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where operacion = 'fondo-ia')::int, count(*)::int
  from public.uso_ia
  where cuenta_id = p_cuenta
    and operacion like 'fondo-ia%'
    and fecha >= date_trunc('month', now())
    and (privado.es_miembro(p_cuenta) or privado.es_admin());
$$;

revoke all on function public.reservar_fondo_ia(text, int, int) from public, anon;
revoke all on function public.cerrar_fondo_ia(bigint, text, numeric) from public, anon;
revoke all on function public.estado_fondos_ia(text) from public, anon;
grant execute on function public.reservar_fondo_ia(text, int, int) to authenticated;
grant execute on function public.cerrar_fondo_ia(bigint, text, numeric) to authenticated;
grant execute on function public.estado_fondos_ia(text) to authenticated;
