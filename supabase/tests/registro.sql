-- Pruebas del registro (migración 20261021000000_registro_ia.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) con un rol que pueda
-- escribir en auth.users y en public (postgres), sobre una base de pruebas (rama de Supabase) con las
-- migraciones aplicadas hasta 20261021000000. Todo queda dentro de BEGIN … ROLLBACK: no deja nada.
-- Si algo falla, corta con un RAISE EXCEPTION que empieza con "FALLÓ (x)". Si llega al final: "REGISTRO OK".
-- Usa las cuentas registro-a y registro-b y tres usuarios nuevos (A miembro, B ajeno, C administrador).

begin;

select set_config('registro.a', 'a1a1a1a1-0000-4000-8000-0000000000a1', true),
       set_config('registro.b', 'b2b2b2b2-0000-4000-8000-0000000000b2', true),
       set_config('registro.c', 'c3c3c3c3-0000-4000-8000-0000000000c3', true);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'registro-' || left(u::text, 2) || '@example.invalid', '', now(), now()
from unnest(array[current_setting('registro.a')::uuid, current_setting('registro.b')::uuid,
                  current_setting('registro.c')::uuid]) as u;

-- Preparación con el rol de la base: cuentas, membresías y administrador.
insert into public.cuentas (id, slug, plan, estado, perfil) values
  ('registro-a', 'registro-a', 'avanzado', 'activa', '{}'::jsonb),
  ('registro-b', 'registro-b', 'avanzado', 'activa', '{}'::jsonb);
insert into public.miembros (cuenta_id, usuario_id, rol) values
  ('registro-a', current_setting('registro.a')::uuid, 'dueno'),
  ('registro-b', current_setting('registro.b')::uuid, 'dueno');
insert into public.administradores (usuario_id) values (current_setting('registro.c')::uuid);

-- ── (k) estados_cuenta: alta, cambio real, update sin cambio de estado ─────────────────────────
do $$
begin
  if (select count(*) from public.estados_cuenta where cuenta_id = 'registro-a' and estado = 'activa') <> 1 then
    raise exception 'FALLÓ (k): el alta de la cuenta no dejó su estado inicial';
  end if;
  update public.cuentas set perfil = '{"x":1}'::jsonb where id = 'registro-a';
  update public.cuentas set estado = 'activa' where id = 'registro-a';
  if (select count(*) from public.estados_cuenta where cuenta_id = 'registro-a') <> 1 then
    raise exception 'FALLÓ (k): un update sin cambio de estado dejó una fila';
  end if;
  update public.cuentas set estado = 'suspendida' where id = 'registro-a';
  update public.cuentas set estado = 'activa' where id = 'registro-a';
  if (select count(*) from public.estados_cuenta where cuenta_id = 'registro-a') <> 3
     or (select estado from public.estados_cuenta where cuenta_id = 'registro-a' order by id desc limit 1) <> 'activa' then
    raise exception 'FALLÓ (k): el historial de estados no registró los dos cambios';
  end if;
end $$;

-- ── Persona A (miembro de registro-a) ──────────────────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('registro.a'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_reserva bigint;
  v_ok boolean;
  v_antes timestamptz;
  v_despues timestamptz;
begin
  -- (a) registrar_error_ia inserta y normaliza datos raros.
  perform public.registrar_error_ia('registro-a', repeat('r', 100), 'tipo-raro', 99999, -5, repeat('m', 100));

  -- (c) un miembro NO lee errores_ia, hitos_cuenta ni estados_cuenta (RLS: ve 0 filas) y no puede escribir directo.
  if (select count(*) from public.errores_ia) <> 0 then
    raise exception 'FALLÓ (c): un miembro ve errores_ia';
  end if;
  if (select count(*) from public.estados_cuenta) <> 0 then
    raise exception 'FALLÓ (c): un miembro ve estados_cuenta';
  end if;
  v_ok := false;
  begin
    insert into public.errores_ia (ruta, tipo) values ('x', 'otro');
  exception when others then v_ok := true;
  end;
  if not v_ok then
    raise exception 'FALLÓ (c): un miembro pudo insertar directo en errores_ia';
  end if;

  -- (b) tope de 60 por hora y cuenta: 70 más, quedan 60 en total, sin error.
  for i in 1..70 loop
    perform public.registrar_error_ia('registro-a', 'api/generar', 'timeout', 504, 1000 + i, 'modelo-x');
  end loop;

  -- (e) cerrar_pedido con 6 argumentos (llamada vieja) y con 8.
  select reserva into v_reserva from public.reservar_pedido('registro-a', 'generar');
  if v_reserva is null then raise exception 'FALLÓ (e): no se pudo reservar'; end if;
  perform public.cerrar_pedido(v_reserva, 'modelo-a', 0.001, 10, 20, 0);
  select reserva into v_reserva from public.reservar_pedido('registro-a', 'generar');
  perform public.cerrar_pedido(v_reserva, 'modelo-b', 0.002, 10, 20, 0, 1234, 'gen-abc');
  select reserva into v_reserva from public.reservar_pedido('registro-a', 'generar');
  perform public.cerrar_pedido(v_reserva, 'modelo-c', 0.002, 1, 1, 0, 99999999, repeat('i', 100));

  -- (h) triggers de hitos sobre piezas (las escribe la persona; los triggers corren como dueño).
  insert into public.piezas (id, cuenta_id, formato, tema, fecha) values
    ('reg-p1', 'registro-a', 'post', 'uno', '2026-11-05');
  insert into public.piezas (id, cuenta_id, formato, tema, fecha) values
    ('reg-p2', 'registro-a', 'post', 'dos', '2026-11-20');
  update public.piezas set estado = 'aprobada' where id = 'reg-p1';
  update public.piezas set estado = 'publicada' where id = 'reg-p1';
  insert into public.piezas (id, cuenta_id, formato, tema, fecha) values
    ('reg-p3', 'registro-a', 'post', 'tres', '2026-12-03');

  if (select count(*) from public.hitos_cuenta) <> 0 then
    raise exception 'FALLÓ (c): un miembro ve hitos_cuenta';
  end if;

  -- (f) marcar_actividad.
  perform public.marcar_actividad('registro-a');
  select ultima_actividad into v_antes from public.cuentas where id = 'registro-a';
  if v_antes is null then
    raise exception 'FALLÓ (f): marcar_actividad no guardó nada para un miembro';
  end if;
  update public.cuentas set ultima_actividad = now() - interval '2 hours' where id = 'registro-a';
end $$;

-- salud_ia vacía para un no administrador.
do $$
begin
  if exists (select 1 from public.salud_ia(now() - interval '1 day')) then
    raise exception 'FALLÓ (j): salud_ia devolvió filas a un miembro';
  end if;
end $$;

-- Hace falta ver lo actualizado desde el rol de la base (A no puede mirar uso_ia ni hitos).
reset role;

do $$
declare
  v_ult timestamptz;
begin
  -- (a) normalización.
  if not exists (select 1 from public.errores_ia
                 where cuenta_id = 'registro-a' and tipo = 'otro' and length(ruta) = 60 and length(modelo) = 60
                   and estado is null and ms = 0 and usuario_id = current_setting('registro.a')::uuid) then
    raise exception 'FALLÓ (a): no normalizó ruta/modelo/tipo/estado/ms';
  end if;
  -- (b) tope.
  if (select count(*) from public.errores_ia where cuenta_id = 'registro-a') <> 60 then
    raise exception 'FALLÓ (b): esperaba 60 errores por hora, hay %',
      (select count(*) from public.errores_ia where cuenta_id = 'registro-a');
  end if;
  -- (e) duración e id.
  if not exists (select 1 from public.uso_ia where modelo = 'modelo-a' and duracion_ms is null and id_proveedor is null) then
    raise exception 'FALLÓ (e): la llamada de 6 argumentos no dejó duración/id en null';
  end if;
  if not exists (select 1 from public.uso_ia where modelo = 'modelo-b' and duracion_ms = 1234 and id_proveedor = 'gen-abc') then
    raise exception 'FALLÓ (e): la llamada de 8 argumentos no guardó duración/id';
  end if;
  if not exists (select 1 from public.uso_ia where modelo = 'modelo-c' and duracion_ms = 3600000 and length(id_proveedor) = 80) then
    raise exception 'FALLÓ (e): no acotó duración (3.600.000) / id (80)';
  end if;
  -- (h) hitos.
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-a' and hito = 'mes_armado') then
    raise exception 'FALLÓ (h): falta mes_armado';
  end if;
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-a' and hito = 'primera_aprobada') then
    raise exception 'FALLÓ (h): falta primera_aprobada';
  end if;
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-a' and hito = 'primera_publicada') then
    raise exception 'FALLÓ (h): falta primera_publicada';
  end if;
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-a' and hito = 'segundo_mes') then
    raise exception 'FALLÓ (h): falta segundo_mes (pieza en otro mes)';
  end if;
  if (select count(*) from public.hitos_cuenta where cuenta_id = 'registro-a') <> 4 then
    raise exception 'FALLÓ (h): hitos de más o repetidos en registro-a';
  end if;
  -- segundo_mes no aparece con dos piezas del mismo mes: registro-b.
  insert into public.piezas (id, cuenta_id, formato, tema, fecha) values
    ('reg-b1', 'registro-b', 'post', 'uno', '2026-11-05'),
    ('reg-b2', 'registro-b', 'post', 'dos', '2026-11-28');
  if exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-b' and hito = 'segundo_mes') then
    raise exception 'FALLÓ (h): segundo_mes con piezas del mismo mes';
  end if;
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-b' and hito = 'mes_armado') then
    raise exception 'FALLÓ (h): falta mes_armado en registro-b';
  end if;
  -- (i) primer_cobro: uno vencido no cuenta; uno pagado sí.
  insert into public.cobros (cuenta_id, estado) values ('registro-b', 'vencido');
  if exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-b' and hito = 'primer_cobro') then
    raise exception 'FALLÓ (i): un cobro vencido marcó primer_cobro';
  end if;
  update public.cobros set estado = 'pagado' where cuenta_id = 'registro-b';
  if not exists (select 1 from public.hitos_cuenta where cuenta_id = 'registro-b' and hito = 'primer_cobro') then
    raise exception 'FALLÓ (i): un cobro pagado no marcó primer_cobro';
  end if;
  -- (f) marcar_actividad: ya había pasado más de una hora → se actualizó dentro de la función; verificamos abajo.
  select ultima_actividad into v_ult from public.cuentas where id = 'registro-a';
  if v_ult > now() - interval '1 hour' then
    raise exception 'FALLÓ (f): preparación inesperada';
  end if;
end $$;

-- Datos para salud_ia: piezas con origen, un pedido colgado y un error de límite en registro-b.
update public.piezas set contenido = jsonb_build_object('meta', jsonb_build_object('origen', 'ia')) where id = 'reg-p1';
update public.piezas set contenido = jsonb_build_object('meta', jsonb_build_object('origen', 'respaldo')) where id = 'reg-p2';
insert into public.uso_ia (cuenta_id, operacion, modelo, fecha)
values ('registro-a', 'generar', 'pendiente', now() - interval '30 minutes');

-- ── (f) marcar_actividad como A: más de una hora → actualiza; 30 minutos → no; dos veces seguidas → igual ──
select set_config('request.jwt.claims', json_build_object('sub', current_setting('registro.a'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare v1 timestamptz; v2 timestamptz;
begin
  perform public.marcar_actividad('registro-a');
  select ultima_actividad into v1 from public.cuentas where id = 'registro-a';
  if v1 < now() - interval '1 minute' then
    raise exception 'FALLÓ (f): con la última actividad de hace 2 horas no se actualizó';
  end if;
end $$;
reset role;
update public.cuentas set ultima_actividad = now() - interval '30 minutes' where id = 'registro-a';
select set_config('request.jwt.claims', json_build_object('sub', current_setting('registro.a'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
begin
  perform public.marcar_actividad('registro-a');
  if (select ultima_actividad from public.cuentas where id = 'registro-a') > now() - interval '29 minutes' then
    raise exception 'FALLÓ (f): actualizó antes de pasar una hora';
  end if;
end $$;

-- ── Persona B (ajena a registro-a, miembro de registro-b) ──────────────────────────────────────
reset role;
update public.cuentas set ultima_actividad = null where id = 'registro-a';
select set_config('request.jwt.claims', json_build_object('sub', current_setting('registro.b'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare v_ok boolean := false;
begin
  -- (d) un no-miembro no puede registrar errores en una cuenta ajena.
  begin
    perform public.registrar_error_ia('registro-a', 'api/x', 'otro', 500, 10, 'm');
  exception when others then
    v_ok := sqlerrm = 'Sin acceso a esa cuenta';
  end;
  if not v_ok then
    raise exception 'FALLÓ (d): un no-miembro pudo registrar (o falló con otro mensaje)';
  end if;
  -- (f) tampoco cuenta actividad en cuenta ajena.
  perform public.marcar_actividad('registro-a');
  if (select ultima_actividad from public.cuentas where id = 'registro-a') is not null then
    raise exception 'FALLÓ (f): un no-miembro marcó actividad';
  end if;
  -- B sí registra en la suya (queda un error de límite para salud_ia).
  perform public.registrar_error_ia('registro-b', 'api/generar', 'limite', 429, 50, 'modelo-x');
end $$;

-- ── Administrador C (no es miembro de registro-a) ──────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('registro.c'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare
  v_errores int; v_timeouts int; v_limites int; v_pend int; v_ia int; v_resp int;
begin
  -- (c) el administrador sí lee.
  if (select count(*) from public.errores_ia) < 61 then
    raise exception 'FALLÓ (c): el administrador no ve errores_ia';
  end if;
  if (select count(*) from public.hitos_cuenta) < 5 then
    raise exception 'FALLÓ (c): el administrador no ve hitos_cuenta';
  end if;
  if (select count(*) from public.estados_cuenta) < 3 then
    raise exception 'FALLÓ (c): el administrador no ve estados_cuenta';
  end if;
  -- (d) el administrador puede registrar sin ser miembro.
  perform public.registrar_error_ia('registro-b', 'api/admin', 'servidor', 500, 10, null);
  -- (f) un administrador que no es miembro no cuenta como actividad.
  perform public.marcar_actividad('registro-a');
  if (select ultima_actividad from public.cuentas where id = 'registro-a') is not null then
    raise exception 'FALLÓ (f): un administrador no miembro marcó actividad';
  end if;
  -- (j) salud_ia: totales (>= por si la base de pruebas tiene datos propios).
  select sum(errores), sum(timeouts), sum(limites), sum(pendientes), sum(piezas_ia), sum(piezas_respaldo)
    into v_errores, v_timeouts, v_limites, v_pend, v_ia, v_resp
  from public.salud_ia(now() - interval '1 day');
  if v_errores < 62 or v_timeouts < 59 or v_limites < 1 or v_pend < 1 or v_ia < 1 or v_resp < 1 then
    raise exception 'FALLÓ (j): salud_ia % / % / % / % / % / %', v_errores, v_timeouts, v_limites, v_pend, v_ia, v_resp;
  end if;
end $$;

reset role;
select 'REGISTRO OK' as resultado;
rollback;
