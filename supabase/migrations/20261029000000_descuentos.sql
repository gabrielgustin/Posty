-- Códigos de descuento sobre el plan. Los crea la administración (/admin/descuentos) y los canjea quien se suscribe
-- (/api/mp/suscribir). Todo corre en el servidor con la clave secreta: nadie desde el navegador lee ni cambia estas
-- tablas (RLS activada y sin políticas). El descuento dura `meses` cobros desde el primero; después un aviso diario
-- (api/cron/suscripciones) vuelve el monto de Mercado Pago al precio completo.

create table public.descuentos (
  id bigint generated always as identity primary key,
  codigo text not null unique check (codigo ~ '^[A-Z0-9]{3,20}$'),
  porcentaje int not null check (porcentaje between 1 and 90),
  meses int not null check (meses between 1 and 24),
  vence date,
  usos_max int check (usos_max is null or usos_max > 0),
  usos int not null default 0 check (usos >= 0),
  activo boolean not null default true,
  nota text,
  creada timestamptz not null default now()
);
alter table public.descuentos enable row level security;

alter table public.suscripciones
  add column descuento_id bigint references public.descuentos (id) on delete set null,
  add column monto_lleno numeric(12, 2),
  add column descuento_hasta date,
  add column descuento_restaurado boolean not null default false;

-- Canje atómico: valida y gasta un uso en un solo paso (dos personas no se llevan el último uso).
create function public.canjear_descuento(p_codigo text)
returns table (id bigint, porcentaje int, meses int)
language plpgsql security definer set search_path = '' as $$
declare
  d public.descuentos%rowtype;
begin
  select * into d from public.descuentos
  where codigo = upper(regexp_replace(left(coalesce(p_codigo, ''), 40), '[^A-Za-z0-9]', '', 'g'))
  for update;
  if not found or not d.activo then
    raise exception 'Ese código no existe o ya no está disponible';
  end if;
  if d.vence is not null and d.vence < (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'Ese código venció';
  end if;
  if d.usos_max is not null and d.usos >= d.usos_max then
    raise exception 'Ese código ya se usó el máximo de veces';
  end if;
  update public.descuentos set usos = usos + 1 where public.descuentos.id = d.id;
  return query select d.id, d.porcentaje, d.meses;
end $$;

-- Si el cobro no llegó a crearse, el uso se devuelve.
create function public.devolver_descuento(p_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.descuentos set usos = greatest(usos - 1, 0) where id = p_id;
$$;

revoke all on function public.canjear_descuento(text), public.devolver_descuento(bigint) from public, anon, authenticated;
grant execute on function public.canjear_descuento(text), public.devolver_descuento(bigint) to service_role;

-- ── Para revertir ───────────────────────────────────────────────────────────────────────────────
--   drop function public.canjear_descuento(text);
--   drop function public.devolver_descuento(bigint);
--   alter table public.suscripciones drop column descuento_id, drop column monto_lleno,
--     drop column descuento_hasta, drop column descuento_restaurado;
--   drop table public.descuentos;
