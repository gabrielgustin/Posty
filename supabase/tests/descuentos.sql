-- Pruebas de los códigos de descuento (migración 20261029000000_descuentos.sql).
-- Pegar entero en el editor SQL de Supabase como postgres. Queda dentro de BEGIN … ROLLBACK.
-- Si algo falla corta con "FALLÓ (x)"; si llega al final avisa "DESCUENTOS OK".
begin;

insert into public.descuentos (codigo, porcentaje, meses, usos_max, vence) values
  ('ZZTEST10', 10, 3, 1, null),
  ('ZZVENCIDO', 10, 3, null, current_date - 1);
insert into public.descuentos (codigo, porcentaje, meses, activo) values ('ZZAPAGADO', 10, 3, false);

do $$
declare r record; msg text;
begin
  -- (a) Canje válido, sin importar mayúsculas ni guiones.
  select * into r from public.canjear_descuento('zz-test10');
  if r.porcentaje <> 10 or r.meses <> 3 then raise exception 'FALLÓ (a): %', r; end if;
  if (select usos from public.descuentos where codigo = 'ZZTEST10') <> 1 then raise exception 'FALLÓ (a2): no gastó el uso'; end if;

  -- (b) Sin usos disponibles.
  begin perform public.canjear_descuento('ZZTEST10'); raise exception 'FALLÓ (b)';
  exception when others then if sqlerrm like 'FALLÓ%' then raise; end if; end;

  -- (c) Devolver el uso lo deja canjear de nuevo.
  perform public.devolver_descuento(r.id);
  perform public.canjear_descuento('ZZTEST10');

  -- (d) Vencido, apagado e inexistente.
  begin perform public.canjear_descuento('ZZVENCIDO'); raise exception 'FALLÓ (d1)';
  exception when others then if sqlerrm like 'FALLÓ%' then raise; end if; end;
  begin perform public.canjear_descuento('ZZAPAGADO'); raise exception 'FALLÓ (d2)';
  exception when others then if sqlerrm like 'FALLÓ%' then raise; end if; end;
  begin perform public.canjear_descuento('NOEXISTE9'); raise exception 'FALLÓ (d3)';
  exception when others then if sqlerrm like 'FALLÓ%' then raise; end if; end;

  -- (e) Un porcentaje fuera de rango no entra.
  begin insert into public.descuentos (codigo, porcentaje, meses) values ('ZZMUCHO', 100, 1); raise exception 'FALLÓ (e)';
  exception when check_violation then null; end;

  raise notice 'DESCUENTOS OK';
end $$;

-- (f) El navegador no puede leer ni canjear.
set local role authenticated;
do $$
begin
  if exists (select 1 from public.descuentos) then raise exception 'FALLÓ (f1): leyó la tabla'; end if;
  begin perform public.canjear_descuento('ZZTEST10'); raise exception 'FALLÓ (f2): pudo canjear';
  exception when insufficient_privilege then null; end;
end $$;

rollback;
