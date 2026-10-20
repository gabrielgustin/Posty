-- Pruebas del blindaje (migración 20261020000000_blindaje_ia.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) con un rol que pueda
-- escribir en auth.users y en public (postgres). Todo queda dentro de BEGIN … ROLLBACK: no deja nada.
-- Si algo falla, corta con un RAISE EXCEPTION que empieza con "FALLÓ (x)". Si llega al final, imprime
-- "BLINDAJE OK". Conviene correrlo en una base de pruebas (una rama de Supabase) y no en producción.
--
-- Supuesto: se pueden insertar usuarios en auth.users. Si no se puede (permisos), reemplazá los dos UUID de
-- abajo por los de dos usuarios existentes SIN cuenta propia, y borrá el bloque "crear usuarios".
-- Las cuentas de prueba usan las direcciones blindaje-a y blindaje-b.

begin;

select set_config('blindaje.a', 'a1a1a1a1-0000-4000-8000-00000000000a', true),
       set_config('blindaje.b', 'b2b2b2b2-0000-4000-8000-00000000000b', true);

-- crear usuarios (bloque a borrar si se usan usuarios existentes)
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'blindaje-' || left(u::text, 2) || '@example.invalid', '', now(), now()
from unnest(array[current_setting('blindaje.a')::uuid, current_setting('blindaje.b')::uuid]) as u;

-- Desde 20261023000000_invitaciones el alta exige invitación salvo registro abierto: acá se abre (dentro del
-- BEGIN, se deshace con el ROLLBACK) para probar el resto del alta tal como era. Las invitaciones tienen su prueba.
update public.ajustes set registro_abierto = true where id = 1;

-- ── Persona A: alta Multimarcas sin reel ───────────────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.a'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_perfil jsonb;
  v_ok boolean;
  v_esperada text := to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date + 30, 'YYYY-MM-DD');
begin
  -- (e) El navegador manda pruebaHasta, grupo, fotos y estado: la base los ignora o los pisa.
  perform public.crear_cuenta('blindaje-a', 'avanzado', jsonb_build_object(
    'nombre', 'Prueba A', 'pruebaHasta', '2099-01-01', 'grupo', 'otra-cuenta', 'bajaSolicitada', '2026-01-01',
    'fotos', jsonb_build_array('x'), 'estado', 'activa', 'marcasContratadas', 3, 'reelMensual', false
  ));
  select perfil into v_perfil from public.cuentas where id = 'blindaje-a';
  if v_perfil ->> 'pruebaHasta' is distinct from v_esperada then
    raise exception 'FALLÓ (e): pruebaHasta es %, esperaba %', v_perfil ->> 'pruebaHasta', v_esperada;
  end if;
  if v_perfil ? 'grupo' or v_perfil ? 'bajaSolicitada' or v_perfil ? 'fotos' or v_perfil ? 'estado' then
    raise exception 'FALLÓ (e): quedaron campos que decide la base: %', v_perfil;
  end if;
  if (v_perfil ->> 'marcasContratadas')::int <> 3 or (v_perfil -> 'reelMensual') <> 'false'::jsonb then
    raise exception 'FALLÓ (e): marcasContratadas / reelMensual: %', v_perfil;
  end if;
  if (select estado from public.cuentas where id = 'blindaje-a') <> 'prueba' then
    raise exception 'FALLÓ (e): la cuenta nueva no nació en prueba';
  end if;

  -- (d) Una segunda cuenta de la misma persona se rechaza.
  v_ok := false;
  begin
    perform public.crear_cuenta('blindaje-a2', 'inicial', '{}'::jsonb);
  exception when others then
    v_ok := sqlerrm = 'Ya tenés una cuenta en Posty';
  end;
  if not v_ok then
    raise exception 'FALLÓ (d): la segunda cuenta de la misma persona no se rechazó con el mensaje esperado';
  end if;

  -- (b) Multimarcas sin reel y en prueba: 0 videos.
  if (select tope from public.topes_del_mes('blindaje-a') where categoria = 'video') <> 0 then
    raise exception 'FALLÓ (b): una cuenta en prueba debería tener tope de video 0';
  end if;
  if public.reservar_video('blindaje-a') is not null then
    raise exception 'FALLÓ (b): una cuenta en prueba reservó un video';
  end if;
  if (select tope from public.topes_del_mes('blindaje-a') where categoria = 'texto') <> 200 then
    raise exception 'FALLÓ (b): el texto en prueba debería tener tope 200 (plan avanzado)';
  end if;
end $$;

-- La administración la pasa a 'activa' (se hace con el rol de la base, no como la persona).
reset role;
update public.cuentas set estado = 'activa' where id = 'blindaje-a';

select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.a'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
begin
  -- (b) Activa pero Multimarcas sin reel contratado: sigue en 0 videos.
  if (select tope from public.topes_del_mes('blindaje-a') where categoria = 'video') <> 0 then
    raise exception 'FALLÓ (b): Multimarcas sin reel debería tener tope de video 0';
  end if;
  if public.reservar_video('blindaje-a') is not null then
    raise exception 'FALLÓ (b): Multimarcas sin reel reservó un video';
  end if;
end $$;

reset role;
update public.cuentas set perfil = jsonb_set(perfil, '{reelMensual}', 'true') where id = 'blindaje-a';
select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.a'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v1 bigint; v2 bigint; v3 bigint;
  v_pedido uuid := gen_random_uuid();
  v_fila record;
  v_texto_antes int;
  v_cierre bigint;
  v_url text := 'https://x.supabase.co/storage/v1/object/public/fotos/blindaje-a/ia-1.mp4';
begin
  v_texto_antes := public.uso_del_mes('blindaje-a');

  -- (a) Dos videos agotan el tope de 2; el tercero devuelve null.
  v1 := public.reservar_video('blindaje-a');
  v2 := public.reservar_video('blindaje-a');
  v3 := public.reservar_video('blindaje-a');
  if v1 is null or v2 is null then
    raise exception 'FALLÓ (a): los dos primeros videos debían reservarse (%, %)', v1, v2;
  end if;
  if v3 is not null then
    raise exception 'FALLÓ (a): el tercer video debía devolver null y devolvió %', v3;
  end if;

  -- Ciclo de vida de un trabajo: reservado → enviado → guardando (una sola consulta) → listo.
  if not public.marcar_video(v1, 'enviado', v_pedido, 0.35, null, 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video') then
    raise exception 'FALLÓ (a): reservado → enviado';
  end if;
  if public.marcar_video(v1, 'enviado', gen_random_uuid()) then
    raise exception 'FALLÓ (a): un trabajo ya enviado no puede volver a enviarse';
  end if;
  select * into v_fila from public.tomar_video('blindaje-a', v_pedido);
  if v_fila.r_estado <> 'guardar' then
    raise exception 'FALLÓ (a): la primera consulta debía recibir guardar y recibió %', v_fila.r_estado;
  end if;
  select * into v_fila from public.tomar_video('blindaje-a', v_pedido);
  if v_fila.r_estado <> 'guardando' then
    raise exception 'FALLÓ (a): la segunda consulta debía recibir guardando y recibió %', v_fila.r_estado;
  end if;
  if public.marcar_video(v1, 'listo', null, 0, 'https://x.supabase.co/storage/v1/object/public/fotos/otra-cuenta/ia-1.mp4') then
    raise exception 'FALLÓ (a): una dirección de otra cuenta no puede quedar como url del video';
  end if;
  if not public.marcar_video(v1, 'listo', null, 0, v_url) then
    raise exception 'FALLÓ (a): guardando → listo con la dirección de la cuenta';
  end if;
  select * into v_fila from public.tomar_video('blindaje-a', v_pedido);
  if v_fila.r_estado <> 'listo' or v_fila.r_url <> v_url then
    raise exception 'FALLÓ (a): un trabajo listo debía devolver su url (%, %)', v_fila.r_estado, v_fila.r_url;
  end if;
  -- Un pedido de otra cuenta o inexistente no devuelve nada.
  if exists (select 1 from public.tomar_video('blindaje-a', gen_random_uuid())) then
    raise exception 'FALLÓ (a): tomar_video devolvió algo para un pedido que no existe';
  end if;

  -- (f) El texto no cuenta video ni fondo (y los fondos tampoco cuentan video ni texto).
  if public.reservar_fondo_ia('blindaje-a', 20, 60) is null or public.reservar_fondo_ia('blindaje-a', 20, 60) is null then
    raise exception 'FALLÓ (f): los fondos debían poder reservarse en una cuenta activa avanzada';
  end if;
  if public.uso_del_mes('blindaje-a') is distinct from v_texto_antes then
    raise exception 'FALLÓ (f): el uso de texto cambió por video o fondos (% → %)', v_texto_antes, public.uso_del_mes('blindaje-a');
  end if;
  if (select usados from public.topes_del_mes('blindaje-a') where categoria = 'texto') <> v_texto_antes then
    raise exception 'FALLÓ (f): topes_del_mes cuenta video o fondos como texto';
  end if;
  -- El fondo respeta el tope de la base aunque el servidor pida más.
  if (select tope from public.topes_del_mes('blindaje-a') where categoria = 'fondo') <> 20 then
    raise exception 'FALLÓ (f): el tope de fondos debía ser 20';
  end if;

  -- Texto: reserva y cierre con tokens.
  select reserva into v_cierre from public.reservar_pedido('blindaje-a', 'generar');
  if v_cierre is null then
    raise exception 'FALLÓ (f): no se pudo reservar un pedido de texto';
  end if;
  perform public.cerrar_pedido(v_cierre, 'modelo-prueba', 0.0123, 1000, 200, 300);
  perform set_config('blindaje.cierre', v_cierre::text, true);
  begin
    perform public.cerrar_pedido(v_cierre, 'otra-vez', 1);
    raise exception 'FALLÓ: cerrar dos veces el mismo pedido debía rechazarse';
  exception when others then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  if public.uso_del_mes('blindaje-a') <> v_texto_antes + 1 then
    raise exception 'FALLÓ (f): el pedido de texto debía sumar uno al uso del mes';
  end if;
end $$;

-- Lo que anotó la base (uso_ia solo lo ve la administración, así que se mira con el rol de la base).
reset role;
do $$
begin
  if not exists (select 1 from public.uso_ia where id = current_setting('blindaje.cierre')::bigint
                 and modelo = 'modelo-prueba' and tokens_entrada = 1000 and tokens_salida = 200 and tokens_cache = 300
                 and usuario_id = current_setting('blindaje.a')::uuid and categoria = 'texto') then
    raise exception 'FALLÓ: cerrar_pedido no guardó modelo, tokens y persona';
  end if;
  if (select count(*) from public.uso_ia u join public.trabajos_video t on t.uso_id = u.id
      where u.cuenta_id = 'blindaje-a' and u.operacion = 'video' and u.costo_usd = 0.35 and t.estado = 'listo') <> 1 then
    raise exception 'FALLÓ (a): el uso del video debía quedar como operación video con su costo';
  end if;
  if (select count(*) from public.uso_ia where cuenta_id = 'blindaje-a' and categoria = 'video') <> 2
     or (select count(*) from public.uso_ia where cuenta_id = 'blindaje-a' and categoria = 'fondo') <> 2 then
    raise exception 'FALLÓ (f): categorías mal asignadas en uso_ia';
  end if;
end $$;

-- ── Persona B: cuenta Constante en prueba, ritmo, tope y suspensión ────────────────────────────
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.b'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_motivo text;
  v_reserva bigint;
  n int;
  v_ok boolean;
begin
  -- Marcas fuera de rango en el alta se rechazan.
  v_ok := false;
  begin
    perform public.crear_cuenta('blindaje-b0', 'avanzado', '{"marcasContratadas": 99}'::jsonb);
  exception when others then
    v_ok := sqlerrm = 'La cantidad de marcas no es válida';
  end;
  if not v_ok then
    raise exception 'FALLÓ: 99 marcas contratadas debía rechazarse';
  end if;
  -- Una dirección inválida también.
  v_ok := false;
  begin
    perform public.crear_cuenta('Mala Dirección', 'inicial', '{}'::jsonb);
  exception when others then
    v_ok := sqlerrm = 'Esa dirección no es válida';
  end;
  if not v_ok then
    raise exception 'FALLÓ: la dirección inválida debía rechazarse';
  end if;

  perform public.crear_cuenta('blindaje-b', 'inicial', '{}'::jsonb);

  -- Constante en prueba: el texto anda, las fotos no (plan).
  select reserva, motivo into v_reserva, v_motivo from public.reservar_pedido('blindaje-b', 'foto-describir');
  if v_reserva is not null or v_motivo <> 'plan' then
    raise exception 'FALLÓ: fotos en plan Constante debía dar motivo plan y dio %', v_motivo;
  end if;

  -- (c) 30 pedidos en el mismo minuto pasan; el 31 recibe 'minuto'.
  for n in 1..30 loop
    select reserva, motivo into v_reserva, v_motivo from public.reservar_pedido('blindaje-b', 'generar');
    if v_reserva is null then
      raise exception 'FALLÓ (c): el pedido % debía pasar y dio %', n, v_motivo;
    end if;
  end loop;
  select reserva, motivo into v_reserva, v_motivo from public.reservar_pedido('blindaje-b', 'generar');
  if v_reserva is not null or v_motivo <> 'minuto' then
    raise exception 'FALLÓ (c): el pedido 31 debía dar minuto y dio % / %', v_reserva, v_motivo;
  end if;
end $$;

-- Tope mensual: 100 pedidos de texto de hace más de un minuto (se cargan con el rol de la base).
reset role;
delete from public.uso_ia where cuenta_id = 'blindaje-b';
insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, fecha)
select 'blindaje-b', current_setting('blindaje.b')::uuid, 'generar', 'prueba', date_trunc('month', now())
from generate_series(1, 100);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.b'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_reserva bigint;
  v_motivo text;
begin
  select reserva, motivo into v_reserva, v_motivo from public.reservar_pedido('blindaje-b', 'planificar');
  if v_reserva is not null or v_motivo <> 'tope' then
    raise exception 'FALLÓ: con 100 pedidos de texto en el mes debía dar tope y dio %', v_motivo;
  end if;
  -- Una operación inventada se rechaza.
  begin
    perform public.reservar_pedido('blindaje-b', 'video');
    raise exception 'FALLÓ: una operación desconocida debía rechazarse';
  exception when others then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
  -- Una cuenta ajena se rechaza.
  begin
    perform public.reservar_pedido('blindaje-a', 'generar');
    raise exception 'FALLÓ: pedir sobre una cuenta ajena debía rechazarse';
  exception when others then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
end $$;

reset role;
update public.cuentas set estado = 'suspendida' where id = 'blindaje-b';
select set_config('request.jwt.claims', json_build_object('sub', current_setting('blindaje.b'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_reserva bigint;
  v_motivo text;
begin
  select reserva, motivo into v_reserva, v_motivo from public.reservar_pedido('blindaje-b', 'generar');
  if v_reserva is not null or v_motivo <> 'suspendida' then
    raise exception 'FALLÓ: una cuenta suspendida debía dar suspendida y dio %', v_motivo;
  end if;
end $$;

reset role;
select 'BLINDAJE OK' as resultado;
rollback;
