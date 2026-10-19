-- Registro de datos que después no se pueden reconstruir, para el panel de administración:
-- errores de la IA, duración y id del proveedor por pedido, última actividad de cada cuenta,
-- hitos del ciclo de vida de la cuenta, historial de estados y la vista diaria de salud de la IA.
--
-- Todo lo nuevo es de SOLO lectura para la administración (privado.es_admin()). Lo único que escriben las
-- personas son tres funciones controladas: registrar_error_ia, marcar_actividad y cerrar_pedido.
--
-- Decisiones y supuestos:
--   · piezas no tenía fecha de creación (solo `fecha`, la del calendario, y `actualizada`): se agrega
--     piezas.creada, que vale null en las piezas viejas (no se inventa) y now() en las nuevas.
--   · Los días de salud_ia se cuentan en hora de Argentina.
--   · marcar_actividad toca cuentas.actualizada (lo hace el trigger privado.proteger_cuenta en todo update).
--   · El BACKFILL de hitos es best-effort: usa eventos.fecha cuando hay y, si no, piezas.actualizada
--     (que es la última modificación, o sea una cota, no la fecha exacta). 'segundo_mes' no se reconstruye.
--
-- Para revertir: al final de este archivo.

-- ── 1. errores_ia ───────────────────────────────────────────────────────────────────────────────
create table public.errores_ia (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  cuenta_id text,
  usuario_id uuid default auth.uid(),
  ruta text not null,
  tipo text not null check (tipo in ('timeout', 'limite', 'proveedor', 'invalida', 'servidor', 'otro')),
  estado int,
  ms int,
  modelo text
);
create index errores_ia_fecha_idx on public.errores_ia (fecha desc);
create index errores_ia_cuenta_fecha_idx on public.errores_ia (cuenta_id, fecha desc);
alter table public.errores_ia enable row level security;
create policy "la administración ve los errores" on public.errores_ia for select to authenticated
  using (privado.es_admin());
revoke all on public.errores_ia from anon;
revoke insert, update, delete, truncate on public.errores_ia from authenticated;

-- Anota un error de la IA. Quien no es miembro de la cuenta (ni administrador) recibe un error de acceso;
-- con datos raros NUNCA falla (normaliza), y pasadas las 60 anotaciones por cuenta y hora sale sin insertar.
create function public.registrar_error_ia(
  p_cuenta text, p_ruta text, p_tipo text, p_estado int, p_ms int, p_modelo text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  begin
    if (select count(*) from public.errores_ia
        where cuenta_id is not distinct from p_cuenta and fecha > now() - interval '1 hour') >= 60 then
      return;
    end if;
    insert into public.errores_ia (cuenta_id, ruta, tipo, estado, ms, modelo)
    values (
      p_cuenta,
      left(coalesce(nullif(p_ruta, ''), 'desconocida'), 60),
      case when p_tipo in ('timeout', 'limite', 'proveedor', 'invalida', 'servidor') then p_tipo else 'otro' end,
      case when p_estado between 100 and 599 then p_estado else null end,
      case when p_ms is null then null else least(greatest(p_ms, 0), 3600000) end,
      left(nullif(p_modelo, ''), 60)
    );
  exception when others then
    null; -- registrar un error nunca debe romper la respuesta
  end;
end $$;
revoke all on function public.registrar_error_ia(text, text, text, int, int, text) from public, anon;
grant execute on function public.registrar_error_ia(text, text, text, int, int, text) to authenticated;

-- ── 2. uso_ia: duración e id del proveedor; cerrar_pedido con dos parámetros opcionales ─────────
alter table public.uso_ia
  add column duracion_ms int,
  add column id_proveedor text;

-- La firma vieja (6 argumentos) se reemplaza: las llamadas de 6 argumentos siguen funcionando por los defaults.
drop function public.cerrar_pedido(bigint, text, numeric, int, int, int);
create function public.cerrar_pedido(
  p_id bigint, p_modelo text, p_costo numeric,
  p_tokens_entrada int default 0, p_tokens_salida int default 0, p_tokens_cache int default 0,
  p_duracion_ms int default null, p_id_proveedor text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_filas int;
begin
  update public.uso_ia u
  set modelo = left(coalesce(nullif(p_modelo, ''), 'desconocido'), 60),
      costo_usd = least(greatest(coalesce(p_costo, 0), 0), 9999),
      tokens_entrada = least(greatest(coalesce(p_tokens_entrada, 0), 0), 100000000),
      tokens_salida = least(greatest(coalesce(p_tokens_salida, 0), 0), 100000000),
      tokens_cache = least(greatest(coalesce(p_tokens_cache, 0), 0), 100000000),
      duracion_ms = case when p_duracion_ms is null then null else least(greatest(p_duracion_ms, 0), 3600000) end,
      id_proveedor = left(nullif(p_id_proveedor, ''), 80)
  where u.id = p_id
    and u.modelo = 'pendiente'
    and u.categoria in ('texto', 'foto')
    and u.fecha > now() - interval '15 minutes'
    and (privado.es_miembro(u.cuenta_id) or privado.es_admin());
  get diagnostics v_filas = row_count;
  if v_filas = 0 then
    raise exception 'No hay un pedido pendiente para cerrar';
  end if;
end $$;
revoke all on function public.cerrar_pedido(bigint, text, numeric, int, int, int, int, text) from public, anon;
grant execute on function public.cerrar_pedido(bigint, text, numeric, int, int, int, int, text) to authenticated;

-- ── 3. Última actividad de la cuenta ────────────────────────────────────────────────────────────
alter table public.cuentas add column ultima_actividad timestamptz;

-- Solo cuenta si entra un miembro (no un administrador ajeno) y se guarda como mucho una vez por hora.
-- Corre como dueño, así que privado.proteger_cuenta no la frena (solo vigila a 'authenticated' y 'anon').
create function public.marcar_actividad(p_cuenta text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_miembro(p_cuenta) then
    return;
  end if;
  update public.cuentas
  set ultima_actividad = now()
  where id = p_cuenta
    and (ultima_actividad is null or ultima_actividad < now() - interval '1 hour');
end $$;
revoke all on function public.marcar_actividad(text) from public, anon;
grant execute on function public.marcar_actividad(text) to authenticated;

-- ── 4. Hitos de la cuenta ───────────────────────────────────────────────────────────────────────
alter table public.piezas add column creada timestamptz;
alter table public.piezas alter column creada set default now();

create table public.hitos_cuenta (
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  hito text not null check (hito in ('mes_armado', 'primera_aprobada', 'primera_publicada', 'segundo_mes', 'primer_cobro')),
  fecha timestamptz not null default now(),
  primary key (cuenta_id, hito)
);
alter table public.hitos_cuenta enable row level security;
create policy "la administración ve los hitos" on public.hitos_cuenta for select to authenticated
  using (privado.es_admin());
revoke all on public.hitos_cuenta from anon;
revoke insert, update, delete, truncate on public.hitos_cuenta from authenticated;

create function privado.hito_pieza_nueva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.hitos_cuenta (cuenta_id, hito) values (new.cuenta_id, 'mes_armado')
  on conflict do nothing;
  if exists (
    select 1 from public.piezas p
    where p.cuenta_id = new.cuenta_id and p.id <> new.id
      and date_trunc('month', p.fecha) <> date_trunc('month', new.fecha)
  ) then
    insert into public.hitos_cuenta (cuenta_id, hito) values (new.cuenta_id, 'segundo_mes')
    on conflict do nothing;
  end if;
  return null;
end $$;
create trigger hito_pieza_nueva after insert on public.piezas
  for each row execute function privado.hito_pieza_nueva();

create function privado.hito_pieza_estado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado is distinct from old.estado then
    if new.estado = 'aprobada' then
      insert into public.hitos_cuenta (cuenta_id, hito) values (new.cuenta_id, 'primera_aprobada')
      on conflict do nothing;
    elsif new.estado = 'publicada' then
      insert into public.hitos_cuenta (cuenta_id, hito) values (new.cuenta_id, 'primera_publicada')
      on conflict do nothing;
    end if;
  end if;
  return null;
end $$;
create trigger hito_pieza_estado after update of estado on public.piezas
  for each row execute function privado.hito_pieza_estado();

create function privado.hito_cobro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'pagado' then
    insert into public.hitos_cuenta (cuenta_id, hito) values (new.cuenta_id, 'primer_cobro')
    on conflict do nothing;
  end if;
  return null;
end $$;
create trigger hito_cobro after insert or update on public.cobros
  for each row execute function privado.hito_cobro();

revoke all on function privado.hito_pieza_nueva() from public, anon, authenticated;
revoke all on function privado.hito_pieza_estado() from public, anon, authenticated;
revoke all on function privado.hito_cobro() from public, anon, authenticated;

-- Backfill (best-effort, sin inventar): primera fecha real en eventos; si no hay, la última modificación de la pieza.
insert into public.hitos_cuenta (cuenta_id, hito, fecha)
select cuenta_id, 'mes_armado', min(f) from (
  select cuenta_id, fecha as f from public.eventos where accion in ('generada', 'planificada')
  union all
  select cuenta_id, actualizada from public.piezas
) t group by cuenta_id
on conflict do nothing;

insert into public.hitos_cuenta (cuenta_id, hito, fecha)
select cuenta_id, 'primera_aprobada', min(f) from (
  select cuenta_id, fecha as f from public.eventos where accion = 'aprobada'
  union all
  select cuenta_id, actualizada from public.piezas where estado in ('aprobada', 'publicada')
) t group by cuenta_id
on conflict do nothing;

insert into public.hitos_cuenta (cuenta_id, hito, fecha)
select cuenta_id, 'primera_publicada', min(f) from (
  select cuenta_id, fecha as f from public.eventos where accion = 'publicada'
  union all
  select cuenta_id, actualizada from public.piezas where estado = 'publicada'
) t group by cuenta_id
on conflict do nothing;

insert into public.hitos_cuenta (cuenta_id, hito, fecha)
select cuenta_id, 'primer_cobro', min(fecha)::timestamptz
from public.cobros where estado = 'pagado' group by cuenta_id
on conflict do nothing;

-- ── 5. Historial de estados de la cuenta ────────────────────────────────────────────────────────
create table public.estados_cuenta (
  id bigint generated always as identity primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  estado text not null,
  desde timestamptz not null default now(),
  cambiado_por uuid
);
create index estados_cuenta_cuenta_desde_idx on public.estados_cuenta (cuenta_id, desde desc);
alter table public.estados_cuenta enable row level security;
create policy "la administración ve los estados" on public.estados_cuenta for select to authenticated
  using (privado.es_admin());
revoke all on public.estados_cuenta from anon;
revoke insert, update, delete, truncate on public.estados_cuenta from authenticated;

create function privado.registrar_estado_cuenta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    insert into public.estados_cuenta (cuenta_id, estado, cambiado_por)
    values (new.id, new.estado, auth.uid());
  end if;
  return null;
end $$;
revoke all on function privado.registrar_estado_cuenta() from public, anon, authenticated;
create trigger registrar_estado_cuenta after insert or update of estado on public.cuentas
  for each row execute function privado.registrar_estado_cuenta();

-- Backfill: el estado actual de cada cuenta, desde que se creó.
insert into public.estados_cuenta (cuenta_id, estado, desde)
select id, estado, coalesce(creada, now()) from public.cuentas;

-- ── 6. Salud de la IA por día (solo administración) ─────────────────────────────────────────────
create function public.salud_ia(p_desde timestamptz)
returns table (dia date, errores int, timeouts int, limites int, pendientes int, piezas_ia int, piezas_respaldo int)
language sql stable security definer set search_path = '' as $$
  with e as (
    select (fecha at time zone 'America/Argentina/Buenos_Aires')::date as d,
           count(*)::int as n,
           (count(*) filter (where tipo = 'timeout'))::int as t,
           (count(*) filter (where tipo = 'limite'))::int as l
    from public.errores_ia where fecha >= p_desde group by 1
  ), p as (
    select (fecha at time zone 'America/Argentina/Buenos_Aires')::date as d, count(*)::int as n
    from public.uso_ia
    where modelo = 'pendiente' and fecha >= p_desde and fecha < now() - interval '15 minutes' group by 1
  ), z as (
    select (creada at time zone 'America/Argentina/Buenos_Aires')::date as d,
           (count(*) filter (where contenido -> 'meta' ->> 'origen' = 'ia'))::int as ia,
           (count(*) filter (where contenido -> 'meta' ->> 'origen' = 'respaldo'))::int as resp
    from public.piezas where creada >= p_desde group by 1
  ), dias as (
    select d from e union select d from p union select d from z
  )
  select dias.d, coalesce(e.n, 0), coalesce(e.t, 0), coalesce(e.l, 0), coalesce(p.n, 0),
         coalesce(z.ia, 0), coalesce(z.resp, 0)
  from dias
  left join e on e.d = dias.d
  left join p on p.d = dias.d
  left join z on z.d = dias.d
  where privado.es_admin()
  order by dias.d;
$$;
revoke all on function public.salud_ia(timestamptz) from public, anon;
grant execute on function public.salud_ia(timestamptz) to authenticated;

-- Para revertir:
--   drop function public.salud_ia(timestamptz);
--   drop trigger registrar_estado_cuenta on public.cuentas;
--   drop function privado.registrar_estado_cuenta();
--   drop table public.estados_cuenta;
--   drop trigger hito_cobro on public.cobros;
--   drop trigger hito_pieza_estado on public.piezas;
--   drop trigger hito_pieza_nueva on public.piezas;
--   drop function privado.hito_cobro();
--   drop function privado.hito_pieza_estado();
--   drop function privado.hito_pieza_nueva();
--   drop table public.hitos_cuenta;
--   alter table public.piezas drop column creada;
--   drop function public.marcar_actividad(text);
--   alter table public.cuentas drop column ultima_actividad;
--   drop function public.cerrar_pedido(bigint, text, numeric, int, int, int, int, text);
--   create function public.cerrar_pedido(
--     p_id bigint, p_modelo text, p_costo numeric,
--     p_tokens_entrada int default 0, p_tokens_salida int default 0, p_tokens_cache int default 0
--   ) returns void ...   -- cuerpo de 20261020000000_blindaje_ia.sql (sección 3), más:
--   revoke all on function public.cerrar_pedido(bigint, text, numeric, int, int, int) from public, anon;
--   grant execute on function public.cerrar_pedido(bigint, text, numeric, int, int, int) to authenticated;
--   alter table public.uso_ia drop column id_proveedor, drop column duracion_ms;
--   drop function public.registrar_error_ia(text, text, text, int, int, text);
--   drop table public.errores_ia;
