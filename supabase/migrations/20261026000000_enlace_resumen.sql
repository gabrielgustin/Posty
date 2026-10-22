-- Enlace secreto para compartir el Resumen de una cuenta (/compartido/<enlace>).
--
-- Quien tiene el enlace ve el plan de contenido (todo menos las piezas descartadas) sin iniciar sesión. El enlace es
-- un identificador aleatorio (122 bits): no se puede adivinar. Se puede apagar (borrar) o cambiar (nuevo enlace; el
-- anterior deja de andar). La página pública la arma el servidor con la clave secreta, buscando por enlace: esta tabla
-- no se lee desde el navegador de otra persona.
--
-- Contenido: 1 tabla · 2 funciones (crear o cambiar, apagar).

create table public.enlaces_resumen (
  cuenta_id text primary key references public.cuentas (id) on delete cascade,
  token text not null unique check (token ~ '^[0-9a-f]{32}$'),
  creado timestamptz not null default now()
);
alter table public.enlaces_resumen enable row level security;
-- Cada miembro ve el enlace de su cuenta (para mostrarlo); nadie escribe directo: se escribe por las funciones de abajo.
create policy "ver el enlace de mi cuenta" on public.enlaces_resumen
  for select to authenticated using (privado.es_miembro(cuenta_id) or privado.es_admin());
revoke all on public.enlaces_resumen from public, anon, authenticated;
grant select on public.enlaces_resumen to authenticated;

-- Crea el enlace de la cuenta o, si ya hay uno, lo cambia por otro nuevo. Solo la persona dueña, el editor o la administración.
create function public.crear_enlace_resumen(p_cuenta text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  nuevo text := replace(gen_random_uuid()::text, '-', '');
begin
  if not (privado.es_miembro(p_cuenta, array['dueno', 'editor']) or privado.es_admin()) then
    raise exception 'No podés compartir esta cuenta';
  end if;
  insert into public.enlaces_resumen (cuenta_id, token) values (p_cuenta, nuevo)
  on conflict (cuenta_id) do update set token = excluded.token, creado = now();
  return nuevo;
end $$;

-- Apaga el enlace: deja de funcionar enseguida.
create function public.apagar_enlace_resumen(p_cuenta text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (privado.es_miembro(p_cuenta, array['dueno', 'editor']) or privado.es_admin()) then
    raise exception 'No podés compartir esta cuenta';
  end if;
  delete from public.enlaces_resumen where cuenta_id = p_cuenta;
end $$;

revoke all on function public.crear_enlace_resumen(text) from public, anon;
revoke all on function public.apagar_enlace_resumen(text) from public, anon;
grant execute on function public.crear_enlace_resumen(text) to authenticated;
grant execute on function public.apagar_enlace_resumen(text) to authenticated;

-- Para revertir:
--   drop function public.apagar_enlace_resumen(text);
--   drop function public.crear_enlace_resumen(text);
--   drop table public.enlaces_resumen;
