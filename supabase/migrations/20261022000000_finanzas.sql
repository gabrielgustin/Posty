-- Finanzas del negocio (ganancia neta real) para el panel de administración:
-- costos fijos, impuestos con vigencia, cotización mensual del dólar de la tarjeta, comisión/impuestos/neto
-- de cada cobro y el resumen mensual de uso de IA por cuenta.
--
-- Todo es de uso EXCLUSIVO de la administración (privado.es_admin()).
-- Supuestos: los meses se guardan como texto 'AAAA-MM'; el mes de uso_ia se cuenta en hora de Argentina;
-- cobros.comision/impuestos/neto quedan en null hasta que se cargan a mano (el cálculo usa el % de ajustes).
--
-- Para revertir: al final de este archivo.

-- ── 1. costos_fijos ─────────────────────────────────────────────────────────────────────────────
create table public.costos_fijos (
  id uuid primary key default gen_random_uuid(),
  concepto text not null,
  monto numeric(14, 2) not null check (monto >= 0),
  moneda text not null check (moneda in ('USD', 'ARS')),
  desde text not null check (desde ~ '^\d{4}-\d{2}$'),
  hasta text check (hasta ~ '^\d{4}-\d{2}$'),
  nota text
);
alter table public.costos_fijos enable row level security;
create policy "solo la administración" on public.costos_fijos for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
revoke all on public.costos_fijos from anon;

-- ── 2. impuestos ────────────────────────────────────────────────────────────────────────────────
create table public.impuestos (
  id uuid primary key default gen_random_uuid(),
  concepto text not null,
  porcentaje numeric(6, 3) not null check (porcentaje between 0 and 100),
  desde text not null check (desde ~ '^\d{4}-\d{2}$'),
  hasta text check (hasta ~ '^\d{4}-\d{2}$'),
  nota text
);
alter table public.impuestos enable row level security;
create policy "solo la administración" on public.impuestos for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
revoke all on public.impuestos from anon;

-- ── 3. cotizaciones (una por mes, dólar de la tarjeta) ──────────────────────────────────────────
create table public.cotizaciones (
  mes text primary key check (mes ~ '^\d{4}-\d{2}$'),
  pesos_por_usd numeric(14, 4) not null check (pesos_por_usd > 0),
  tipo text not null default 'tarjeta'
);
alter table public.cotizaciones enable row level security;
create policy "solo la administración" on public.cotizaciones for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
revoke all on public.cotizaciones from anon;

-- ── 4. cobros: comisión, impuestos y neto reales (opcionales) ───────────────────────────────────
alter table public.cobros
  add column comision numeric(14, 2),
  add column impuestos numeric(14, 2),
  add column neto numeric(14, 2);

-- ── 5. Uso de IA por mes, cuenta y categoría (solo administración) ──────────────────────────────
create function public.resumen_uso_ia_mensual(p_desde timestamptz)
returns table (
  mes text, cuenta_id text, categoria text, pedidos bigint, costo_usd numeric, en_prueba boolean
)
language sql stable security definer set search_path = '' as $$
  select g.mes, g.cuenta_id, g.categoria, g.pedidos, g.costo_usd,
         coalesce(
           (select e.estado from public.estados_cuenta e
            where e.cuenta_id = g.cuenta_id and e.desde <= g.fin_mes
            order by e.desde desc, e.id desc limit 1),
           c.estado
         ) = 'prueba' as en_prueba
  from (
    select to_char(u.fecha at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM') as mes,
           u.cuenta_id, u.categoria, count(*) as pedidos,
           coalesce(sum(u.costo_usd), 0) as costo_usd,
           ((date_trunc('month', u.fecha at time zone 'America/Argentina/Buenos_Aires') + interval '1 month')
              at time zone 'America/Argentina/Buenos_Aires') as fin_mes
    from public.uso_ia u
    where privado.es_admin() and u.fecha >= p_desde
    group by 1, 2, 3, 6
  ) g
  join public.cuentas c on c.id = g.cuenta_id
  order by g.mes, g.cuenta_id, g.categoria;
$$;
revoke all on function public.resumen_uso_ia_mensual(timestamptz) from public, anon;
grant execute on function public.resumen_uso_ia_mensual(timestamptz) to authenticated;

-- ── Para revertir ───────────────────────────────────────────────────────────────────────────────
--   drop function public.resumen_uso_ia_mensual(timestamptz);
--   alter table public.cobros drop column comision, drop column impuestos, drop column neto;
--   drop table public.cotizaciones;
--   drop table public.impuestos;
--   drop table public.costos_fijos;
