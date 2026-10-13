-- Esquema inicial de Posty. Una sola base para todas las cuentas; cada fila lleva su cuenta
-- y la seguridad por fila (RLS) decide quién la ve. Ver docs/ARQUITECTURA.md.
-- Las escrituras sensibles (alta, cobros, uso de IA) las hace el servidor con la clave de servicio.

-- Funciones de apoyo, en un esquema no expuesto por la API.
create schema if not exists privado;
grant usage on schema privado to authenticated;

create table public.administradores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado timestamptz not null default now()
);
alter table public.administradores enable row level security;
create policy "ver mi propia fila de administrador" on public.administradores
  for select to authenticated using (usuario_id = (select auth.uid()));

create function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.administradores a where a.usuario_id = (select auth.uid()));
$$;

-- Cuentas (cada una es una marca). El id es la dirección: /<id>/…
create table public.cuentas (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  slug text not null unique,
  plan text not null check (plan in ('inicial', 'avanzado')),
  estado text not null default 'activa' check (estado in ('prueba', 'activa', 'suspendida')),
  perfil jsonb not null default '{}'::jsonb,
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now()
);
alter table public.cuentas enable row level security;

create table public.miembros (
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('dueno', 'editor', 'aprobador')),
  primary key (cuenta_id, usuario_id)
);
create index miembros_usuario_idx on public.miembros (usuario_id);
alter table public.miembros enable row level security;

create function privado.es_miembro(cuenta text, roles text[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.miembros m
    where m.cuenta_id = cuenta
      and m.usuario_id = (select auth.uid())
      and (roles is null or m.rol = any (roles))
  );
$$;
revoke all on function privado.es_admin() from public, anon;
revoke all on function privado.es_miembro(text, text[]) from public, anon;
grant execute on function privado.es_admin() to authenticated;
grant execute on function privado.es_miembro(text, text[]) to authenticated;

create policy "ver mi cuenta" on public.cuentas for select to authenticated
  using (privado.es_miembro(id) or privado.es_admin());
create policy "editar mi cuenta" on public.cuentas for update to authenticated
  using (privado.es_miembro(id, array['dueno', 'editor']) or privado.es_admin())
  with check (privado.es_miembro(id, array['dueno', 'editor']) or privado.es_admin());
create policy "el dueño elimina su cuenta" on public.cuentas for delete to authenticated
  using (privado.es_miembro(id, array['dueno']) or privado.es_admin());

create policy "ver mis membresías" on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.es_admin());

-- Quien edita el perfil no puede cambiar el plan, el estado ni la dirección: eso es del dueño de Posty.
create function privado.proteger_cuenta() returns trigger language plpgsql as $$
begin
  new.actualizada = now();
  if current_user in ('authenticated', 'anon') and not privado.es_admin()
     and (new.slug, new.plan, new.estado) is distinct from (old.slug, old.plan, old.estado) then
    raise exception 'Solo la administración puede cambiar el plan, el estado o la dirección de una cuenta';
  end if;
  return new;
end $$;
create trigger proteger_cuenta before update on public.cuentas
  for each row execute function privado.proteger_cuenta();

-- Piezas del calendario.
create table public.piezas (
  id text primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  formato text not null check (formato in ('post', 'carrusel', 'historia', 'reel')),
  area text not null default '',
  tema text not null,
  fecha date not null,
  hora text not null default '10:00',
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'aprobada', 'cambios', 'descartada', 'publicada')),
  comentario text,
  version int not null default 1,
  actualizada timestamptz not null default now(),
  contenido jsonb not null default '{}'::jsonb
);
create index piezas_cuenta_fecha_idx on public.piezas (cuenta_id, fecha);
alter table public.piezas enable row level security;
create policy "mis piezas" on public.piezas for all to authenticated
  using (privado.es_miembro(cuenta_id) or privado.es_admin())
  with check (privado.es_miembro(cuenta_id) or privado.es_admin());

-- Historial de acciones sobre las piezas (solo se agrega).
create table public.eventos (
  id text primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  pieza_id text not null,
  tema text not null,
  formato text not null check (formato in ('post', 'carrusel', 'historia', 'reel')),
  accion text not null check (accion in
    ('generada', 'planificada', 'editada', 'aprobada', 'cambios', 'descartada', 'publicada', 'reprogramada', 'descargada')),
  detalle text,
  fecha timestamptz not null default now()
);
create index eventos_cuenta_fecha_idx on public.eventos (cuenta_id, fecha desc);
alter table public.eventos enable row level security;
create policy "ver mi historial" on public.eventos for select to authenticated
  using (privado.es_miembro(cuenta_id) or privado.es_admin());
create policy "anotar en mi historial" on public.eventos for insert to authenticated
  with check (privado.es_miembro(cuenta_id) or privado.es_admin());

-- Consumo real de IA: lo escribe solo el servidor; lo ve solo el dueño de Posty.
create table public.uso_ia (
  id bigint generated always as identity primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  fecha timestamptz not null default now(),
  operacion text not null,
  modelo text not null,
  tokens_entrada int not null default 0,
  tokens_salida int not null default 0,
  tokens_cache int not null default 0,
  costo_usd numeric(10, 6) not null default 0
);
create index uso_ia_cuenta_fecha_idx on public.uso_ia (cuenta_id, fecha desc);
alter table public.uso_ia enable row level security;
create policy "el dueño de Posty ve el uso" on public.uso_ia for select to authenticated
  using (privado.es_admin());

-- Suscripción con el proveedor de cobro (Mercado Pago). La escribe el servidor.
create table public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  proveedor text not null default 'mercadopago',
  id_externo text,
  plan text not null check (plan in ('inicial', 'avanzado')),
  estado text not null default 'activa',
  vigente_hasta date,
  creada timestamptz not null default now()
);
create index suscripciones_cuenta_idx on public.suscripciones (cuenta_id);
alter table public.suscripciones enable row level security;
create policy "ver mi suscripción" on public.suscripciones for select to authenticated
  using (privado.es_miembro(cuenta_id) or privado.es_admin());

-- Lo que anota el dueño de Posty: cobros manuales, notas y sus propios ajustes.
create table public.cobros (
  id uuid primary key default gen_random_uuid(),
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  fecha date not null default current_date,
  monto numeric(12, 2),
  referencia text not null default 'manual',
  estado text not null default 'pagado' check (estado in ('pagado', 'vencido'))
);
create index cobros_cuenta_fecha_idx on public.cobros (cuenta_id, fecha desc);
alter table public.cobros enable row level security;
create policy "solo el dueño de Posty" on public.cobros for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

create table public.notas_internas (
  cuenta_id text primary key references public.cuentas (id) on delete cascade,
  nota text not null default '',
  actualizada timestamptz not null default now()
);
alter table public.notas_internas enable row level security;
create policy "solo el dueño de Posty" on public.notas_internas for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

create table public.ajustes (
  id int primary key default 1 check (id = 1),
  precios jsonb not null default '{"inicial": null, "avanzado": null}'::jsonb,
  cotizacion numeric(12, 2),
  comision numeric(5, 2) not null default 0,
  margen_minimo numeric(5, 2) not null default 60
);
alter table public.ajustes enable row level security;
create policy "solo el dueño de Posty" on public.ajustes for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
insert into public.ajustes (id) values (1);
