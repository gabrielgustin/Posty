-- «Leer mi sitio»: la lectura del sitio web de la marca es una operación de texto nueva, con su propio tope mensual
-- (3 por cuenta). Solo redefine reservar_pedido: suma 'leer-sitio' a las operaciones válidas y el motivo 'tope-sitio'.
-- Cuenta como un pedido de texto (el tope normal de texto también se aplica) y se permite también en cuentas en prueba.
-- SIN APLICAR: se aplica con la herramienta de Supabase después del OK de Gabriel y antes de desplegar el código que la usa.

create or replace function public.reservar_pedido(p_cuenta text, p_operacion text)
returns table (reserva bigint, motivo text)
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := (select auth.uid());
  v_cuenta public.cuentas%rowtype;
  v_cat text;
  v_tope int;
  v_usados int;
  v_min_cuenta int;
  v_min_persona int;
  v_id bigint;
begin
  if v_usuario is null then
    raise exception 'Tenés que iniciar sesión';
  end if;
  if p_operacion is null or p_operacion not in
     ('generar', 'conversar', 'ajustar', 'planificar', 'leer-sitio', 'foto-describir', 'foto-elegir') then
    raise exception 'Operación desconocida';
  end if;
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  select * into v_cuenta from public.cuentas where id = p_cuenta;
  if not found then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  if v_cuenta.estado = 'suspendida' then
    return query select null::bigint, 'suspendida'::text;
    return;
  end if;

  v_cat := case when p_operacion like 'foto-%' then 'foto' else 'texto' end;

  -- Siempre en este orden (persona, después cuenta) para que dos pedidos cruzados no se traben entre sí.
  perform pg_advisory_xact_lock(hashtext('persona:' || v_usuario::text));
  perform pg_advisory_xact_lock(hashtext('pedido:' || p_cuenta));

  v_tope := privado.tope(v_cuenta.plan, v_cuenta.estado, v_cuenta.perfil, v_cat);
  select count(*)::int into v_usados
  from public.uso_ia
  where cuenta_id = p_cuenta and categoria = v_cat and fecha >= date_trunc('month', now());
  if v_usados >= v_tope then
    return query select null::bigint,
      case
        when v_cat <> 'texto' and v_tope = 0 and v_cuenta.plan <> 'avanzado' then 'plan'
        when v_cat <> 'texto' and v_tope = 0 and v_cuenta.estado = 'prueba' then 'prueba'
        else 'tope'
      end;
    return;
  end if;

  -- «Leer mi sitio» tiene además su propio tope: 3 lecturas por mes y por cuenta.
  if p_operacion = 'leer-sitio' and
     (select count(*) from public.uso_ia
      where cuenta_id = p_cuenta and operacion = 'leer-sitio' and fecha >= date_trunc('month', now())) >= 3 then
    return query select null::bigint, 'tope-sitio'::text;
    return;
  end if;

  select count(*) filter (where cuenta_id = p_cuenta)::int,
         count(*) filter (where usuario_id = v_usuario)::int
    into v_min_cuenta, v_min_persona
  from public.uso_ia
  where fecha >= now() - interval '1 minute'
    and categoria in ('texto', 'foto')
    and (cuenta_id = p_cuenta or usuario_id = v_usuario);
  if v_min_cuenta >= 30 or v_min_persona >= 60 then
    return query select null::bigint, 'minuto'::text;
    return;
  end if;

  insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, costo_usd)
  values (p_cuenta, v_usuario, p_operacion, 'pendiente', 0)
  returning id into v_id;
  return query select v_id, null::text;
end $$;

-- Para revertir: volver a ejecutar la definición de public.reservar_pedido de
-- supabase/migrations/20261020000000_blindaje_ia.sql (sección 3), que no conoce 'leer-sitio'.
