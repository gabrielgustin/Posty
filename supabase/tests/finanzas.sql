-- Pruebas de finanzas (migración 20261022000000_finanzas.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) con un rol que pueda
-- escribir en auth.users y en public (postgres), sobre una base de pruebas (rama de Supabase) con las
-- migraciones aplicadas hasta 20261022000000. Todo queda dentro de BEGIN … ROLLBACK: no deja nada.
-- Si algo falla, corta con un RAISE EXCEPTION que empieza con "FALLÓ (x)". Si llega al final: "FINANZAS OK".
-- Usa las cuentas fin-a y fin-b y dos usuarios nuevos (A miembro, C administrador).

begin;

select set_config('fin.a', 'a1a1a1a1-0000-4000-8000-0000000000f1', true),
       set_config('fin.c', 'c3c3c3c3-0000-4000-8000-0000000000f3', true);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'fin-' || left(u::text, 2) || '@example.invalid', '', now(), now()
from unnest(array[current_setting('fin.a')::uuid, current_setting('fin.c')::uuid]) as u;

insert into public.cuentas (id, slug, plan, estado, perfil) values
  ('fin-a', 'fin-a', 'avanzado', 'activa', '{}'::jsonb),
  ('fin-b', 'fin-b', 'avanzado', 'prueba', '{}'::jsonb);
insert into public.miembros (cuenta_id, usuario_id, rol) values ('fin-a', current_setting('fin.a')::uuid, 'dueno');
insert into public.administradores (usuario_id) values (current_setting('fin.c')::uuid);

-- Historial controlado: fin-a estuvo en prueba hasta el 10/09 y después activa; fin-b sin historial.
delete from public.estados_cuenta where cuenta_id in ('fin-a', 'fin-b');
insert into public.estados_cuenta (cuenta_id, estado, desde) values
  ('fin-a', 'prueba', '2026-07-01T00:00:00-03'), ('fin-a', 'activa', '2026-09-10T00:00:00-03');

-- Uso: dos filas de texto en agosto (una pasada la medianoche de Argentina cuenta como agosto), una foto en septiembre.
insert into public.uso_ia (cuenta_id, fecha, operacion, modelo, costo_usd) values
  ('fin-a', '2026-08-15T12:00:00Z', 'texto-post', 'm', 0.010),
  ('fin-a', '2026-09-01T01:00:00Z', 'texto-post', 'm', 0.020),
  ('fin-a', '2026-09-20T12:00:00Z', 'foto-1', 'm', 0.100),
  ('fin-b', '2026-09-05T12:00:00Z', 'texto-post', 'm', 0.500);

-- ── Persona A (miembro, no administradora) ─────────────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('fin.a'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare n int;
begin
  select count(*) into n from public.costos_fijos; if n <> 0 then raise exception 'FALLÓ (a): un miembro ve costos_fijos'; end if;
  select count(*) into n from public.impuestos; if n <> 0 then raise exception 'FALLÓ (a): un miembro ve impuestos'; end if;
  select count(*) into n from public.cotizaciones; if n <> 0 then raise exception 'FALLÓ (a): un miembro ve cotizaciones'; end if;
  begin
    insert into public.costos_fijos (concepto, monto, moneda, desde) values ('x', 1, 'USD', '2026-01');
    raise exception 'FALLÓ (b): un miembro escribió costos_fijos';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.impuestos (concepto, porcentaje, desde) values ('x', 1, '2026-01');
    raise exception 'FALLÓ (b): un miembro escribió impuestos';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.cotizaciones (mes, pesos_por_usd) values ('2026-01', 1000);
    raise exception 'FALLÓ (b): un miembro escribió cotizaciones';
  exception when insufficient_privilege then null; end;
  select count(*) into n from public.resumen_uso_ia_mensual('2000-01-01'); if n <> 0 then raise exception 'FALLÓ (c): un miembro ve el resumen de uso'; end if;
end $$;

reset role;

-- ── Persona C (administradora) ─────────────────────────────────────────────────────────────────
select set_config('request.jwt.claims', json_build_object('sub', current_setting('fin.c'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare n int; r record;
begin
  insert into public.costos_fijos (concepto, monto, moneda, desde, hasta) values ('Vercel', 20, 'USD', '2026-01', null), ('Monotributo', 85000, 'ARS', '2026-01', '2026-12');
  insert into public.impuestos (concepto, porcentaje, desde) values ('IIBB', 3.5, '2026-01');
  insert into public.cotizaciones (mes, pesos_por_usd) values ('2026-09', 1450.5);
  select count(*) into n from public.costos_fijos; if n <> 2 then raise exception 'FALLÓ (d): el admin no lee costos_fijos'; end if;
  if (select tipo from public.cotizaciones where mes = '2026-09') <> 'tarjeta' then raise exception 'FALLÓ (d): tipo por defecto'; end if;
  update public.cotizaciones set pesos_por_usd = 1500 where mes = '2026-09';

  -- validaciones
  begin insert into public.costos_fijos (concepto, monto, moneda, desde) values ('x', -1, 'USD', '2026-01'); raise exception 'FALLÓ (e): monto negativo'; exception when check_violation then null; end;
  begin insert into public.costos_fijos (concepto, monto, moneda, desde) values ('x', 1, 'EUR', '2026-01'); raise exception 'FALLÓ (e): moneda EUR'; exception when check_violation then null; end;
  begin insert into public.costos_fijos (concepto, monto, moneda, desde) values ('x', 1, 'USD', '2026-1'); raise exception 'FALLÓ (e): desde mal formado'; exception when check_violation then null; end;
  begin insert into public.costos_fijos (concepto, monto, moneda, desde, hasta) values ('x', 1, 'USD', '2026-01', 'enero'); raise exception 'FALLÓ (e): hasta mal formado'; exception when check_violation then null; end;
  begin insert into public.impuestos (concepto, porcentaje, desde) values ('x', 100.5, '2026-01'); raise exception 'FALLÓ (e): porcentaje > 100'; exception when check_violation then null; end;
  begin insert into public.impuestos (concepto, porcentaje, desde) values ('x', -1, '2026-01'); raise exception 'FALLÓ (e): porcentaje < 0'; exception when check_violation then null; end;
  begin insert into public.cotizaciones (mes, pesos_por_usd) values ('2026-10', 0); raise exception 'FALLÓ (e): cotización 0'; exception when check_violation then null; end;
  begin insert into public.cotizaciones (mes, pesos_por_usd) values ('octubre', 10); raise exception 'FALLÓ (e): mes mal formado'; exception when check_violation then null; end;

  -- resumen de uso mensual
  select count(*) into n from public.resumen_uso_ia_mensual('2026-01-01');
  if n <> 3 then raise exception 'FALLÓ (f): se esperaban 3 filas y hay %', n; end if;
  select * into r from public.resumen_uso_ia_mensual('2026-01-01') where cuenta_id = 'fin-a' and mes = '2026-08' and categoria = 'texto';
  if r.pedidos <> 2 or r.costo_usd <> 0.030 then raise exception 'FALLÓ (g): agosto de fin-a (pedidos %, costo %)', r.pedidos, r.costo_usd; end if;
  if r.en_prueba is not true then raise exception 'FALLÓ (h): fin-a en agosto estaba en prueba'; end if;
  select * into r from public.resumen_uso_ia_mensual('2026-01-01') where cuenta_id = 'fin-a' and mes = '2026-09' and categoria = 'foto';
  if r.costo_usd <> 0.100 or r.en_prueba is not false then raise exception 'FALLÓ (i): fin-a en septiembre estaba activa'; end if;
  select * into r from public.resumen_uso_ia_mensual('2026-01-01') where cuenta_id = 'fin-b';
  if r.en_prueba is not true then raise exception 'FALLÓ (j): fin-b sin historial usa el estado actual (prueba)'; end if;
  select count(*) into n from public.resumen_uso_ia_mensual('2026-09-01T03:00:00Z');
  if n <> 2 then raise exception 'FALLÓ (k): p_desde no filtra (hay %)', n; end if;

  -- comisión, impuestos y neto en cobros
  insert into public.cobros (cuenta_id, monto, comision, impuestos, neto) values ('fin-a', 1000, 50, 20, 930);
  if (select neto from public.cobros where cuenta_id = 'fin-a') <> 930 then raise exception 'FALLÓ (l): columnas de cobros'; end if;
end $$;

reset role;

select 'FINANZAS OK' as resultado;

rollback;
