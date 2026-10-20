-- Cobro con Mercado Pago (Tanda 4).
--
-- La tabla suscripciones y cobros ya existían; acá se completan para el cobro automático y se suma el registro
-- de avisos (eventos_cobro). Todo lo escribe el servidor con la clave secreta (rol service_role): los miembros
-- solo leen su propia suscripción y nadie con sesión puede escribir en estas tablas.
--
-- Contenido: 1 suscripciones · 2 eventos_cobro · 3 registrar_cobro_mp (idempotente por pago).

-- ── 1. Suscripciones ────────────────────────────────────────────────────────────────────────────
-- estado propio de Posty: pendiente (todavía no autorizó), autorizada, pausada, cancelada.
alter table public.suscripciones
  add column monto numeric(12, 2),
  add column email_pagador text,
  add column enlace_pago text,
  add column actualizada timestamptz not null default now();
alter table public.suscripciones alter column estado set default 'pendiente';
alter table public.suscripciones add constraint suscripciones_estado_valido
  check (estado in ('pendiente', 'autorizada', 'pausada', 'cancelada')) not valid;

-- Un mismo id de Mercado Pago no se repite, y cada cuenta tiene a lo sumo una suscripción viva.
create unique index suscripciones_externo_uk on public.suscripciones (proveedor, id_externo) where id_externo is not null;
create unique index suscripciones_viva_uk on public.suscripciones (cuenta_id)
  where estado in ('pendiente', 'autorizada', 'pausada');

-- ── 2. Avisos recibidos (webhook) ───────────────────────────────────────────────────────────────
-- Solo registro para diagnosticar: el estado real siempre se vuelve a pedir a Mercado Pago.
create table public.eventos_cobro (
  id bigint generated always as identity primary key,
  proveedor text not null default 'mercadopago',
  tipo text not null,
  id_recurso text not null,
  recibido timestamptz not null default now(),
  procesado timestamptz,
  error text
);
create index eventos_cobro_recibido_idx on public.eventos_cobro (recibido desc);
alter table public.eventos_cobro enable row level security;
create policy "la administración ve los avisos de cobro" on public.eventos_cobro
  for select to authenticated using (privado.es_admin());
revoke all on public.eventos_cobro from anon;
revoke insert, update, delete, truncate on public.eventos_cobro from authenticated;

-- ── 3. Cobro de Mercado Pago, una sola fila por pago ────────────────────────────────────────────
-- referencia = 'mp-<id del pago>'. Un pago rechazado que luego se aprueba (reintento) pasa de vencido a pagado;
-- un pago ya pagado no vuelve atrás.
create unique index cobros_mp_uk on public.cobros (referencia) where referencia like 'mp-%';

create function public.registrar_cobro_mp(p_cuenta text, p_pago text, p_monto numeric, p_estado text, p_fecha date)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_estado not in ('pagado', 'vencido') then
    raise exception 'Estado de cobro inválido: %', p_estado;
  end if;
  insert into public.cobros (cuenta_id, fecha, monto, referencia, estado)
  values (p_cuenta, p_fecha, p_monto, 'mp-' || p_pago, p_estado)
  on conflict (referencia) where referencia like 'mp-%'
  do update set estado = excluded.estado, monto = excluded.monto, fecha = excluded.fecha
  where public.cobros.estado <> 'pagado';
end $$;
revoke all on function public.registrar_cobro_mp(text, text, numeric, text, date) from public, anon, authenticated;
grant execute on function public.registrar_cobro_mp(text, text, numeric, text, date) to service_role;

-- Para revertir:
--   drop function public.registrar_cobro_mp(text, text, numeric, text, date);
--   drop index public.cobros_mp_uk;
--   drop table public.eventos_cobro;
--   drop index public.suscripciones_viva_uk; drop index public.suscripciones_externo_uk;
--   alter table public.suscripciones drop constraint suscripciones_estado_valido;
--   alter table public.suscripciones alter column estado set default 'activa';
--   alter table public.suscripciones drop column monto, drop column email_pagador, drop column enlace_pago, drop column actualizada;
