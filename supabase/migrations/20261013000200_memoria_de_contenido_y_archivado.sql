-- Retención: las piezas con más de 3 meses salen del calendario pero NO se pierden del todo.
-- Quedan en `memoria` (tema, título, formato, área, fecha) para que el generador no repita
-- contenido de esa marca, y se borran de `piezas` y `eventos`. Corre el día 1 de cada mes.
create table public.memoria (
  id text primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  formato text not null check (formato in ('post', 'carrusel', 'historia', 'reel')),
  area text not null default '',
  tema text not null,
  titulo text not null default '',
  fecha date not null,
  estado text not null,
  archivada timestamptz not null default now()
);
create index memoria_cuenta_fecha_idx on public.memoria (cuenta_id, fecha desc);
alter table public.memoria enable row level security;
create policy "ver mi memoria" on public.memoria for select to authenticated
  using (privado.es_miembro(cuenta_id) or privado.es_admin());

create function public.archivar_piezas(meses int default 3) returns int
language plpgsql security definer set search_path = '' as $$
declare
  corte date := (current_date - make_interval(months => meses))::date;
  archivadas int;
begin
  insert into public.memoria (id, cuenta_id, formato, area, tema, titulo, fecha, estado)
  select p.id, p.cuenta_id, p.formato, p.area, p.tema, coalesce(p.contenido ->> 'titulo', ''), p.fecha, p.estado
  from public.piezas p
  where p.fecha < corte
  on conflict (id) do nothing;

  delete from public.piezas where fecha < corte;
  get diagnostics archivadas = row_count;
  delete from public.eventos where fecha < corte::timestamptz;
  return archivadas;
end $$;
revoke all on function public.archivar_piezas(int) from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('archivar-piezas', '0 6 1 * *', 'select public.archivar_piezas(3)');
