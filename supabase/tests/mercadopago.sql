-- Pruebas del cobro con Mercado Pago (migración 20261024000000_mercadopago.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) con el rol postgres, con las
-- migraciones aplicadas hasta 20261024000000. Todo queda dentro de BEGIN … ROLLBACK: no deja nada.
-- Si algo falla, corta con un RAISE EXCEPTION que empieza con "FALLÓ (x)". Si llega al final: "MERCADOPAGO OK".

begin;

insert into public.cuentas (id, slug, plan, estado, perfil) values ('mp-a', 'mp-a', 'avanzado', 'prueba', '{}'::jsonb);

do $$
declare n int; est text; h int;
begin
  -- (a) un cobro aprobado crea una fila y dispara el hito primer_cobro
  perform public.registrar_cobro_mp('mp-a', '111', 45000, 'pagado', current_date);
  select count(*) into n from public.cobros where cuenta_id = 'mp-a' and referencia = 'mp-111';
  if n <> 1 then raise exception 'FALLÓ (a): esperaba 1 cobro, hay %', n; end if;
  select count(*) into h from public.hitos_cuenta where cuenta_id = 'mp-a' and hito = 'primer_cobro';
  if h <> 1 then raise exception 'FALLÓ (a2): falta el hito primer_cobro'; end if;

  -- (b) repetir el mismo aviso no duplica
  perform public.registrar_cobro_mp('mp-a', '111', 45000, 'pagado', current_date);
  select count(*) into n from public.cobros where referencia = 'mp-111';
  if n <> 1 then raise exception 'FALLÓ (b): se duplicó el cobro (%)', n; end if;

  -- (c) un pagado no vuelve a vencido
  perform public.registrar_cobro_mp('mp-a', '111', 45000, 'vencido', current_date);
  select estado into est from public.cobros where referencia = 'mp-111';
  if est <> 'pagado' then raise exception 'FALLÓ (c): un cobro pagado pasó a %', est; end if;

  -- (d) un rechazado que luego se aprueba pasa a pagado
  perform public.registrar_cobro_mp('mp-a', '222', 45000, 'vencido', current_date);
  perform public.registrar_cobro_mp('mp-a', '222', 45000, 'pagado', current_date);
  select estado into est from public.cobros where referencia = 'mp-222';
  if est <> 'pagado' then raise exception 'FALLÓ (d): el reintento no quedó pagado (%)', est; end if;

  -- (e) estado inválido
  begin
    perform public.registrar_cobro_mp('mp-a', '333', 1, 'raro', current_date);
    raise exception 'FALLÓ (e): aceptó un estado inválido';
  exception when raise_exception then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;

  -- (f) una sola suscripción viva por cuenta, y un solo id de Mercado Pago
  insert into public.suscripciones (cuenta_id, plan, id_externo, estado) values ('mp-a', 'avanzado', 'pre-1', 'pendiente');
  begin
    insert into public.suscripciones (cuenta_id, plan, id_externo, estado) values ('mp-a', 'avanzado', 'pre-2', 'autorizada');
    raise exception 'FALLÓ (f): permitió dos suscripciones vivas';
  exception when unique_violation then null;
  end;
  update public.suscripciones set estado = 'cancelada' where id_externo = 'pre-1';
  insert into public.suscripciones (cuenta_id, plan, id_externo, estado) values ('mp-a', 'avanzado', 'pre-2', 'autorizada');

  -- (g) estado fuera de la lista
  begin
    insert into public.suscripciones (cuenta_id, plan, id_externo, estado) values ('mp-a', 'avanzado', 'pre-3', 'rara');
    raise exception 'FALLÓ (g): aceptó un estado de suscripción inválido';
  exception when check_violation then null;
  end;

  -- (h) con sesión nadie escribe cobros de Mercado Pago ni lee avisos
  set local role authenticated;
  begin
    perform public.registrar_cobro_mp('mp-a', '444', 1, 'pagado', current_date);
    raise exception 'FALLÓ (h): un usuario con sesión pudo registrar un cobro';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;

select 'MERCADOPAGO OK' as resultado;
rollback;
