-- Pruebas de las invitaciones (migración 20261023000000_invitaciones.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) con un rol que pueda
-- escribir en auth.users y en public (postgres), con las migraciones aplicadas hasta 20261023000000.
-- Todo queda dentro de BEGIN … ROLLBACK: no deja nada. Si algo falla, corta con un RAISE EXCEPTION que
-- empieza con "FALLÓ (x)". Si llega al final: "INVITACIONES OK".
-- Se corre contra la base REAL: usa solo usuarios y cuentas con prefijo inv-, códigos que empiezan con
-- 'QQQQQ' y el origen 198.51.100.77 para el freno; no asume tablas vacías.

begin;

select set_config('inv.adm', 'd0d0d0d0-0000-4000-8000-0000000000a0', true),
       set_config('inv.u1', 'd0d0d0d0-0000-4000-8000-0000000000b1', true),
       set_config('inv.u2', 'd0d0d0d0-0000-4000-8000-0000000000b2', true),
       set_config('inv.u3', 'd0d0d0d0-0000-4000-8000-0000000000b3', true),
       set_config('inv.u4', 'd0d0d0d0-0000-4000-8000-0000000000b4', true),
       set_config('inv.u5', 'd0d0d0d0-0000-4000-8000-0000000000b5', true),
       set_config('inv.u6', 'd0d0d0d0-0000-4000-8000-0000000000b6', true),
       set_config('inv.u7', 'd0d0d0d0-0000-4000-8000-0000000000b7', true);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'inv-' || right(u::text, 2) || '@example.invalid', '', now(), now()
from unnest(array[current_setting('inv.adm')::uuid, current_setting('inv.u1')::uuid, current_setting('inv.u2')::uuid,
                  current_setting('inv.u3')::uuid, current_setting('inv.u4')::uuid, current_setting('inv.u5')::uuid,
                  current_setting('inv.u6')::uuid, current_setting('inv.u7')::uuid]) as u;
insert into public.administradores (usuario_id) values (current_setting('inv.adm')::uuid);

-- Registro cerrado y siete invitaciones armadas con el rol de la base.
update public.ajustes set registro_abierto = false where id = 1;
insert into public.invitaciones (codigo, plan, marcas, reel, dias_prueba, email, vence, estado, nota) values
  ('QQQQQAAAA2', 'avanzado', 4, true, 15, null, now() + interval '3 days', 'pendiente', 'nota secreta'),   -- buena
  ('QQQQQAAAA3', 'inicial', null, false, 30, null, now() - interval '1 hour', 'pendiente', null),          -- vencida
  ('QQQQQAAAA4', 'inicial', null, false, 30, null, now() + interval '3 days', 'revocada', null),           -- revocada
  ('QQQQQAAAA5', 'inicial', null, false, 30, 'otra@example.invalid', now() + interval '3 days', 'pendiente', null), -- atada a otro email
  ('QQQQQAAAA6', 'inicial', null, false, 20, 'inv-b3@example.invalid', now() + interval '3 days', 'pendiente', null), -- atada a u3
  ('QQQQQAAAA7', 'avanzado', null, false, 0, null, now() + interval '3 days', 'pendiente', null),          -- para u6 (abierto)
  ('QQQQQAAAA8', 'inicial', null, false, 30, null, now() + interval '3 days', 'pendiente', null);          -- para revocar

do $$
begin
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'crear_cuenta') <> 1 then
    raise exception 'FALLÓ (0): tiene que existir una sola crear_cuenta (sin sobrecarga de 3 parámetros)';
  end if;
end $$;

-- ── Persona 1: sin código y con códigos malos ──────────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u1'), 'role', 'authenticated',
  'email', 'inv-b1@example.invalid')::text, true);
set local role authenticated;

do $$
declare
  v_msg text;
  v_perfil jsonb;
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  -- (a) Registro cerrado, sin código: rechaza (llamada de 3 argumentos con nombre: resuelve sin ambigüedad).
  begin
    perform public.crear_cuenta(p_slug => 'inv-u1', p_plan => 'inicial', p_perfil => '{}'::jsonb);
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Necesitás una invitación%' then
    raise exception 'FALLÓ (a): sin código con el registro cerrado debía rechazar y dio %', v_msg;
  end if;
  -- ... y la de 3 argumentos posicional también.
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb);
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Necesitás una invitación%' then
    raise exception 'FALLÓ (a): la llamada posicional de 3 argumentos dio %', v_msg;
  end if;

  -- (b) Código inexistente o mal formado.
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb, 'QQQQQ-ZZZZ9');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Código de invitación no válido%' then
    raise exception 'FALLÓ (b): código inexistente dio %', v_msg;
  end if;
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb, 'hola');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Código de invitación no válido%' then
    raise exception 'FALLÓ (b): código mal formado dio %', v_msg;
  end if;

  -- (e) Revocada y (d) vencida rechazan.
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb, 'QQQQQAAAA4');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Código de invitación no válido%' then
    raise exception 'FALLÓ (e): revocada dio %', v_msg;
  end if;
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb, 'QQQQQAAAA3');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'La invitación venció%' then
    raise exception 'FALLÓ (d): vencida dio %', v_msg;
  end if;

  -- (f) Atada a otro email rechaza.
  begin
    perform public.crear_cuenta('inv-u1', 'inicial', '{}'::jsonb, 'QQQQQAAAA5');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Esta invitación es para otro email%' then
    raise exception 'FALLÓ (f): email distinto dio %', v_msg;
  end if;

  -- (c) Código válido (en minúsculas, con espacios y guion): manda la invitación, no el navegador.
  perform public.crear_cuenta('inv-u1', 'inicial',
    jsonb_build_object('nombre', 'Inv 1', 'pruebaHasta', '2099-01-01', 'marcasContratadas', 9, 'reelMensual', false,
                       'estado', 'activa', 'grupo', 'otra'),
    ' qqqqq-aaaa2 ');
  select perfil into v_perfil from public.cuentas where id = 'inv-u1';
  if (select plan from public.cuentas where id = 'inv-u1') <> 'avanzado' then
    raise exception 'FALLÓ (c): el plan no vino de la invitación';
  end if;
  if (v_perfil ->> 'marcasContratadas')::int <> 4 or (v_perfil -> 'reelMensual') <> 'true'::jsonb then
    raise exception 'FALLÓ (c): marcas/reel no vinieron de la invitación: %', v_perfil;
  end if;
  if v_perfil ->> 'pruebaHasta' is distinct from to_char(v_hoy + 15, 'YYYY-MM-DD') then
    raise exception 'FALLÓ (c): pruebaHasta % (esperaba hoy + 15)', v_perfil ->> 'pruebaHasta';
  end if;
  if v_perfil ? 'grupo' or v_perfil ? 'estado' or (select estado from public.cuentas where id = 'inv-u1') <> 'prueba' then
    raise exception 'FALLÓ (c): quedaron campos del navegador o la cuenta no nació en prueba';
  end if;
end $$;
reset role;

do $$
begin
  if not exists (select 1 from public.invitaciones where codigo = 'QQQQQAAAA2' and estado = 'usada'
                 and usada_por = current_setting('inv.u1')::uuid and cuenta_id = 'inv-u1' and usada_en is not null) then
    raise exception 'FALLÓ (c): la invitación no quedó usada con usada_por y cuenta_id';
  end if;
  if exists (select 1 from public.invitaciones where codigo in ('QQQQQAAAA3', 'QQQQQAAAA4', 'QQQQQAAAA5') and estado = 'usada') then
    raise exception 'FALLÓ (d/e/f): un canje rechazado gastó la invitación';
  end if;
end $$;

-- ── Persona 2: segundo canje del mismo código; y persona 3 con email atado (mayúsculas distintas) ─
select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u2'), 'role', 'authenticated',
  'email', 'inv-b2@example.invalid')::text, true);
set local role authenticated;
do $$
declare v_msg text;
begin
  begin
    perform public.crear_cuenta('inv-u2', 'inicial', '{}'::jsonb, 'QQQQQAAAA2');
    v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'Esta invitación ya se usó%' then
    raise exception 'FALLÓ (g): el segundo canje debía rechazar y dio %', v_msg;
  end if;
  if exists (select 1 from public.cuentas where id = 'inv-u2') then
    raise exception 'FALLÓ (g): se creó la cuenta pese al rechazo';
  end if;
end $$;
reset role;

select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u3'), 'role', 'authenticated',
  'email', 'INV-B3@Example.invalid')::text, true);
set local role authenticated;
do $$
declare v_perfil jsonb;
begin
  perform public.crear_cuenta('inv-u3', 'avanzado', '{}'::jsonb, 'QQQQQAAAA6');
  select perfil into v_perfil from public.cuentas where id = 'inv-u3';
  if (select plan from public.cuentas where id = 'inv-u3') <> 'inicial' then
    raise exception 'FALLÓ (h): el plan debía ser el de la invitación (inicial)';
  end if;
  if v_perfil ->> 'pruebaHasta' is distinct from to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date + 20, 'YYYY-MM-DD') then
    raise exception 'FALLÓ (h): pruebaHasta distinto de hoy + 20: %', v_perfil;
  end if;
end $$;
reset role;

-- ── Administrador: crea sin código y administra invitaciones ───────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.adm'), 'role', 'authenticated',
  'email', 'inv-a0@example.invalid')::text, true);
set local role authenticated;
do $$
declare
  v_codigo text;
  v_id bigint;
  v_msg text;
  v_n int;
begin
  -- (i) Admin sin código crea (registro cerrado).
  perform public.crear_cuenta('inv-adm1', 'inicial', '{}'::jsonb);
  if not exists (select 1 from public.cuentas where id = 'inv-adm1') then
    raise exception 'FALLÓ (i): el admin sin código no pudo crear';
  end if;

  -- (n) crear_invitacion: formato y alfabeto; la lee solo la administración.
  v_codigo := public.crear_invitacion('avanzado', 5, true, '  Alguien@Example.INVALID ', 10, 30, 'nota de prueba');
  if v_codigo !~ '^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$' then
    raise exception 'FALLÓ (n): formato inesperado: %', v_codigo;
  end if;
  select id into v_id from public.invitaciones where codigo = replace(v_codigo, '-', '');
  if v_id is null or (select email from public.invitaciones where id = v_id) <> 'alguien@example.invalid'
     or (select marcas from public.invitaciones where id = v_id) <> 5 then
    raise exception 'FALLÓ (n): la invitación no quedó como se pidió';
  end if;
  -- 50 códigos del generador: todos del alfabeto y de 10 caracteres.
  select count(*) into v_n from generate_series(1, 50) g where privado.nuevo_codigo() !~ '^[2-9A-HJKMNP-Z]{10}$';
  if v_n <> 0 then
    raise exception 'FALLÓ (n): nuevo_codigo devolvió % códigos fuera del alfabeto', v_n;
  end if;

  -- Rangos inválidos.
  begin perform public.crear_invitacion('inicial', 5, false, null, 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): marcas con plan inicial debía rechazar'; end if;
  begin perform public.crear_invitacion('avanzado', 2, false, null, 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): 2 marcas debía rechazar'; end if;
  begin perform public.crear_invitacion('inicial', null, false, null, 0, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): 0 días de validez debía rechazar'; end if;
  begin perform public.crear_invitacion('inicial', null, false, null, 61, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): 61 días de validez debía rechazar'; end if;
  begin perform public.crear_invitacion('inicial', null, false, null, 7, 91, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): 91 días de prueba debía rechazar'; end if;
  begin perform public.crear_invitacion('inicial', null, false, 'sin-arroba', 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): email sin arroba debía rechazar'; end if;
  begin perform public.crear_invitacion('gratis', null, false, null, 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'FALLÓ (o): plan inválido debía rechazar'; end if;

  -- Revocar: primera vez verdadero, segunda falso; la ya usada no se revoca.
  select id into v_id from public.invitaciones where codigo = 'QQQQQAAAA8';
  if public.revocar_invitacion(v_id) is not true then raise exception 'FALLÓ (p): no revocó la pendiente'; end if;
  if public.revocar_invitacion(v_id) is not false then raise exception 'FALLÓ (p): revocó dos veces'; end if;
  if public.revocar_invitacion((select id from public.invitaciones where codigo = 'QQQQQAAAA2')) is not false then
    raise exception 'FALLÓ (p): revocó una invitación ya usada';
  end if;
  if public.validar_invitacion('QQQQQAAAA8') ->> 'estado' <> 'invalida' then
    raise exception 'FALLÓ (p): una revocada debía validar como invalida';
  end if;

  -- El admin lee invitaciones y puede fijar el registro y contar registros sin cuenta.
  if (select count(*) from public.invitaciones where codigo like 'QQQQQ%') <> 7 then
    raise exception 'FALLÓ (q): el admin no ve las invitaciones';
  end if;
  perform public.fijar_registro_abierto(true);
  if not (select registro_abierto from public.ajustes where id = 1) then
    raise exception 'FALLÓ (q): fijar_registro_abierto(true) no tuvo efecto';
  end if;
  perform public.fijar_registro_abierto(false);
  if public.registros_sin_cuenta() < 3 then
    raise exception 'FALLÓ (q): registros_sin_cuenta debía contar al menos a los usuarios de prueba sin cuenta';
  end if;
end $$;
reset role;

-- ── Persona no admin sin cuenta (u4): no puede administrar ni leer ──────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u4'), 'role', 'authenticated',
  'email', 'inv-b4@example.invalid')::text, true);
set local role authenticated;
do $$
declare v_msg text;
begin
  if (select count(*) from public.invitaciones) <> 0 then
    raise exception 'FALLÓ (r): un usuario no admin ve invitaciones';
  end if;
  begin perform public.crear_invitacion('inicial', null, false, null, 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'Sin permiso' then raise exception 'FALLÓ (r): crear_invitacion dio %', v_msg; end if;
  begin perform public.revocar_invitacion((select id from public.invitaciones limit 1)); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'Sin permiso' then raise exception 'FALLÓ (r): revocar_invitacion dio %', v_msg; end if;
  begin perform public.fijar_registro_abierto(true); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'Sin permiso' then raise exception 'FALLÓ (r): fijar_registro_abierto dio %', v_msg; end if;
  begin perform public.registros_sin_cuenta(); v_msg := null;
  exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'Sin permiso' then raise exception 'FALLÓ (r): registros_sin_cuenta dio %', v_msg; end if;
  -- No puede escribir directo en la tabla.
  begin insert into public.invitaciones (codigo, plan) values ('QQQQQZZZZ2', 'inicial'); v_msg := null;
  exception when others then v_msg := sqlstate; end;
  if v_msg is distinct from '42501' then raise exception 'FALLÓ (r): insert directo debía dar 42501 y dio %', v_msg; end if;
end $$;
reset role;

-- ── Registro abierto: sin código crea; con código manda la invitación ──────────────────────────
update public.ajustes set registro_abierto = true where id = 1;

select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u5'), 'role', 'authenticated',
  'email', 'inv-b5@example.invalid')::text, true);
set local role authenticated;
do $$
begin
  perform public.crear_cuenta('inv-u5', 'inicial', '{}'::jsonb);
  if (select plan from public.cuentas where id = 'inv-u5') <> 'inicial' then
    raise exception 'FALLÓ (j): con registro abierto y sin código no creó el plan pedido';
  end if;
end $$;
reset role;

select set_config('request.jwt.claims', json_build_object('sub', current_setting('inv.u6'), 'role', 'authenticated',
  'email', 'inv-b6@example.invalid')::text, true);
set local role authenticated;
do $$
declare v_perfil jsonb;
begin
  perform public.crear_cuenta('inv-u6', 'inicial', '{}'::jsonb, 'QQQQQAAAA7');
  select perfil into v_perfil from public.cuentas where id = 'inv-u6';
  if (select plan from public.cuentas where id = 'inv-u6') <> 'avanzado' then
    raise exception 'FALLÓ (k): con registro abierto y código debía mandar la invitación (avanzado)';
  end if;
  if v_perfil ->> 'pruebaHasta' is distinct from to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date, 'YYYY-MM-DD') then
    raise exception 'FALLÓ (k): 0 días de prueba debía dar pruebaHasta = hoy: %', v_perfil;
  end if;
end $$;
reset role;
update public.ajustes set registro_abierto = false where id = 1;

-- ── Anónimo: validar_invitacion, sin filtrar datos, con freno ──────────────────────────────────
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select set_config('request.headers', '{"x-forwarded-for": "198.51.100.77, 10.0.0.1"}', true);
set local role anon;
do $$
declare
  v_res jsonb;
  v_msg text;
  i int;
begin
  -- Un código pendiente (hay que crear uno nuevo: los de arriba se gastaron).
  -- (Se lo prepara fuera del rol anon: ver bloque siguiente.) Acá se prueban los estados que ya existen.
  v_res := public.validar_invitacion('QQQQQ-AAAA2');
  if v_res ->> 'estado' <> 'usada' or v_res ? 'plan' or v_res ? 'nota' or v_res ? 'usada_por' then
    raise exception 'FALLÓ (l): una usada debía dar solo estado y registro_abierto: %', v_res;
  end if;
  if public.validar_invitacion('QQQQQAAAA3') ->> 'estado' <> 'vencida' then
    raise exception 'FALLÓ (l): estado vencida';
  end if;
  if public.validar_invitacion('zzz') ->> 'estado' <> 'invalida' then
    raise exception 'FALLÓ (l): estado invalida';
  end if;
  -- Hasta acá van 3 fallos de este origen (la revocada del admin no cuenta: otro origen/transacción).
  -- No puede leer la tabla ni llamar a las funciones de administración.
  begin perform count(*) from public.invitaciones; v_msg := null;
  exception when others then v_msg := sqlstate; end;
  if v_msg is distinct from '42501' then raise exception 'FALLÓ (m): anon leyó invitaciones (%)', v_msg; end if;
  begin perform public.crear_invitacion('inicial', null, false, null, 7, 30, null); v_msg := null;
  exception when others then v_msg := sqlstate; end;
  if v_msg is distinct from '42501' then raise exception 'FALLÓ (m): anon ejecutó crear_invitacion (%)', v_msg; end if;
  begin perform public.revocar_invitacion(1); v_msg := null;
  exception when others then v_msg := sqlstate; end;
  if v_msg is distinct from '42501' then raise exception 'FALLÓ (m): anon ejecutó revocar_invitacion (%)', v_msg; end if;
  begin perform public.crear_cuenta('inv-anon', 'inicial', '{}'::jsonb); v_msg := null;
  exception when others then v_msg := sqlstate; end;
  if v_msg is distinct from '42501' then raise exception 'FALLÓ (m): anon ejecutó crear_cuenta (%)', v_msg; end if;

  -- Freno: llevamos 3 fallos; 7 más suman 10 y el siguiente (el 11.º) da 'pausa'.
  for i in 1..7 loop
    if public.validar_invitacion('QQQQQ-ZZZ' || i) ->> 'estado' = 'pausa' then
      raise exception 'FALLÓ (s): pausa antes de tiempo en el fallo %', i + 3;
    end if;
  end loop;
  v_res := public.validar_invitacion('QQQQQ-ZZZZ8');
  if v_res ->> 'estado' <> 'pausa' then
    raise exception 'FALLÓ (s): el fallo 11 debía dar pausa y dio %', v_res;
  end if;
end $$;
reset role;

-- Desde otro origen (y con un código válido) sigue andando; desde el origen frenado, ni el válido pasa.
do $$
declare
  v_codigo text;
  v_res jsonb;
begin
  insert into public.invitaciones (codigo, plan, marcas, reel, dias_prueba, nota)
  values ('QQQQQBBBB2', 'avanzado', 3, false, 10, 'no debe verse');

  perform set_config('request.headers', '{"x-forwarded-for": "198.51.100.88"}', true);
  v_res := public.validar_invitacion('qqqqq bbbb2');
  if v_res ->> 'estado' <> 'valida' or v_res ->> 'plan' <> 'avanzado' or (v_res ->> 'marcas')::int <> 3
     or (v_res ->> 'dias_prueba')::int <> 10 or (v_res -> 'reel') <> 'false'::jsonb or v_res ? 'nota'
     or v_res ? 'creada_por' or v_res ? 'usada_por' or not (v_res ? 'email_fijo') or not (v_res ? 'registro_abierto') then
    raise exception 'FALLÓ (t): validar de una pendiente: %', v_res;
  end if;

  perform set_config('request.headers', '{"x-forwarded-for": "198.51.100.77"}', true);
  if public.validar_invitacion('QQQQQBBBB2') ->> 'estado' <> 'pausa' then
    raise exception 'FALLÓ (t): el origen frenado debía seguir en pausa aun con un código válido';
  end if;
end $$;

select 'INVITACIONES OK' as resultado;

rollback;
