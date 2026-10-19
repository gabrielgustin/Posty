-- Blindaje antes de cobrar: topes atómicos por tipo de medio, límite por minuto, cuentas nuevas en prueba,
-- una cuenta por persona, trabajos de video con estado propio y tope de archivos subidos por mes.
--
-- Decisiones (Gabriel):
--   · Texto, video, fondos con IA y fotos NO se descuentan entre sí: cada categoría tiene su tope propio,
--     contado dentro de la base con la cuenta bloqueada (no en el servidor de Next).
--   · Las cuentas NUEVAS nacen en estado 'prueba': texto sí; video, fondos con IA y fotos no, hasta que la
--     administración las pase a 'activa'. Las cuentas existentes siguen como están.
--   · Una cuenta por persona (salvo administradores y marcas agregadas con agregar_marca).
--   · Única fuente de verdad de los topes: privado.tope(). El código TypeScript solo los muestra
--     (public.topes_del_mes) y nunca los decide.
--
-- Antes de aplicar, comprobar que ninguna fila existente supera los límites de tamaño del punto 9
-- (el CHECK queda NOT VALID: no revisa lo ya guardado, pero sí cualquier fila que se vuelva a escribir):
--   select id, octet_length(perfil::text) from public.cuentas order by 2 desc limit 5;
--   select id, octet_length(contenido::text) from public.piezas order by 2 desc limit 5;
--
-- Para revertir: al final de este archivo.

-- ── 1. uso_ia: quién lo pidió y de qué categoría es ─────────────────────────────────────────────
alter table public.uso_ia
  add column usuario_id uuid default auth.uid(),
  add column categoria text generated always as (
    case
      when operacion like 'fondo-ia%' then 'fondo'
      when operacion like 'video%' then 'video'
      when operacion like 'foto-%' then 'foto'
      else 'texto'
    end
  ) stored;

create index uso_ia_cuenta_categoria_fecha_idx on public.uso_ia (cuenta_id, categoria, fecha desc);
create index uso_ia_usuario_fecha_idx on public.uso_ia (usuario_id, fecha desc);

-- ── 2. Topes mensuales: la única fuente de verdad ───────────────────────────────────────────────
-- texto: 200 en Imparable (avanzado), 100 en Constante. Todo lo demás es solo del plan avanzado, y no en
-- 'prueba'. foto: 400 (describir al subir + elegir en cada "Completar el mes"). video: 2 (el reel y un
-- reintento); en Multimarcas (perfil con marcasContratadas) solo si contrataron el reel. fondo: 20 aceptados.
create function privado.tope(p_plan text, p_estado text, p_perfil jsonb, p_cat text) returns int
language sql immutable set search_path = '' as $$
  select case
    when p_cat = 'texto' then case when p_plan = 'avanzado' then 200 else 100 end
    when p_plan is distinct from 'avanzado' then 0
    when p_estado in ('prueba', 'suspendida') then 0
    when p_cat = 'foto' then 400
    when p_cat = 'video' and p_perfil ? 'marcasContratadas'
         and (p_perfil -> 'reelMensual') is distinct from 'true'::jsonb then 0
    when p_cat = 'video' then 2
    when p_cat = 'fondo' then 20
    else 0
  end;
$$;
revoke all on function privado.tope(text, text, jsonb, text) from public, anon;

-- Lo que ve la pantalla: tope y usados del mes por categoría. En 'fondo' los usados son los aceptados.
create function public.topes_del_mes(p_cuenta text) returns table (categoria text, tope int, usados int)
language sql stable security definer set search_path = '' as $$
  select c.categoria,
         privado.tope(cu.plan, cu.estado, cu.perfil, c.categoria),
         (select count(*)::int from public.uso_ia u
          where u.cuenta_id = cu.id
            and u.categoria = c.categoria
            and (c.categoria <> 'fondo' or u.operacion = 'fondo-ia')
            and u.fecha >= date_trunc('month', now()))
  from public.cuentas cu
  cross join (values ('texto'), ('foto'), ('video'), ('fondo')) as c (categoria)
  where cu.id = p_cuenta and (privado.es_miembro(cu.id) or privado.es_admin());
$$;
revoke all on function public.topes_del_mes(text) from public, anon;
grant execute on function public.topes_del_mes(text) to authenticated;

-- ── 3. Pedidos de texto y fotos: reservar antes, cerrar después ─────────────────────────────────
-- Reserva atómica (con la cuenta y la persona bloqueadas): valida el tope del mes de la categoría y el
-- ritmo (30 pedidos por minuto por cuenta y 60 por persona) y deja una fila 'pendiente'. Motivos de rechazo:
-- 'suspendida', 'tope', 'minuto', y 'plan' / 'prueba' cuando la categoría no está habilitada para la cuenta.
-- Los pedidos por minuto cuentan solo texto y fotos; video y fondos tienen su propio tope mensual.
create function public.reservar_pedido(p_cuenta text, p_operacion text)
returns table (reserva bigint, motivo text)
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := (select auth.uid());
  v_cuenta public.cuentas%rowtype;
  v_cat text;
  v_tope int;
  v_usados int;
  v_min_cuenta int;
  v_min_persona int;
  v_id bigint;
begin
  if v_usuario is null then
    raise exception 'Tenés que iniciar sesión';
  end if;
  if p_operacion is null or p_operacion not in
     ('generar', 'conversar', 'ajustar', 'planificar', 'foto-describir', 'foto-elegir') then
    raise exception 'Operación desconocida';
  end if;
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  select * into v_cuenta from public.cuentas where id = p_cuenta;
  if not found then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  if v_cuenta.estado = 'suspendida' then
    return query select null::bigint, 'suspendida'::text;
    return;
  end if;

  v_cat := case when p_operacion like 'foto-%' then 'foto' else 'texto' end;

  -- Siempre en este orden (persona, después cuenta) para que dos pedidos cruzados no se traben entre sí.
  perform pg_advisory_xact_lock(hashtext('persona:' || v_usuario::text));
  perform pg_advisory_xact_lock(hashtext('pedido:' || p_cuenta));

  v_tope := privado.tope(v_cuenta.plan, v_cuenta.estado, v_cuenta.perfil, v_cat);
  select count(*)::int into v_usados
  from public.uso_ia
  where cuenta_id = p_cuenta and categoria = v_cat and fecha >= date_trunc('month', now());
  if v_usados >= v_tope then
    return query select null::bigint,
      case
        when v_cat <> 'texto' and v_tope = 0 and v_cuenta.plan <> 'avanzado' then 'plan'
        when v_cat <> 'texto' and v_tope = 0 and v_cuenta.estado = 'prueba' then 'prueba'
        else 'tope'
      end;
    return;
  end if;

  select count(*) filter (where cuenta_id = p_cuenta)::int,
         count(*) filter (where usuario_id = v_usuario)::int
    into v_min_cuenta, v_min_persona
  from public.uso_ia
  where fecha >= now() - interval '1 minute'
    and categoria in ('texto', 'foto')
    and (cuenta_id = p_cuenta or usuario_id = v_usuario);
  if v_min_cuenta >= 30 or v_min_persona >= 60 then
    return query select null::bigint, 'minuto'::text;
    return;
  end if;

  insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, costo_usd)
  values (p_cuenta, v_usuario, p_operacion, 'pendiente', 0)
  returning id into v_id;
  return query select v_id, null::text;
end $$;

-- Cierra una reserva con lo que costó de verdad. Solo sobre filas 'pendiente' de hace menos de 15 minutos,
-- de texto o fotos, y de una cuenta de la que la persona es miembro (o administradora).
create function public.cerrar_pedido(
  p_id bigint, p_modelo text, p_costo numeric,
  p_tokens_entrada int default 0, p_tokens_salida int default 0, p_tokens_cache int default 0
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
      tokens_cache = least(greatest(coalesce(p_tokens_cache, 0), 0), 100000000)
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

revoke all on function public.reservar_pedido(text, text) from public, anon;
revoke all on function public.cerrar_pedido(bigint, text, numeric, int, int, int) from public, anon;
grant execute on function public.reservar_pedido(text, text) to authenticated;
grant execute on function public.cerrar_pedido(bigint, text, numeric, int, int, int) to authenticated;

-- ── 4. uso_del_mes cuenta solo texto; registrar_uso guarda tokens ───────────────────────────────
create or replace function public.uso_del_mes(p_cuenta text) returns int
language sql stable security definer set search_path = '' as $$
  select case
    when privado.es_miembro(p_cuenta) or privado.es_admin()
      then (select count(*)::int from public.uso_ia
            where cuenta_id = p_cuenta and categoria = 'texto' and fecha >= date_trunc('month', now()))
    else null
  end;
$$;

drop function public.registrar_uso(text, text, text, numeric);
create function public.registrar_uso(
  p_cuenta text, p_operacion text, p_modelo text, p_costo numeric,
  p_tokens_entrada int default 0, p_tokens_salida int default 0, p_tokens_cache int default 0
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, costo_usd, tokens_entrada, tokens_salida, tokens_cache)
  values (
    p_cuenta, (select auth.uid()), left(p_operacion, 40), left(p_modelo, 60), greatest(p_costo, 0),
    greatest(coalesce(p_tokens_entrada, 0), 0), greatest(coalesce(p_tokens_salida, 0), 0), greatest(coalesce(p_tokens_cache, 0), 0)
  );
end $$;
revoke all on function public.registrar_uso(text, text, text, numeric, int, int, int) from public, anon;
grant execute on function public.registrar_uso(text, text, text, numeric, int, int, int) to authenticated;

-- ── 5. Video: un trabajo por pedido, con estado y una sola subida del mp4 ───────────────────────
-- reservado (cupo tomado) → enviado (fal.ai lo aceptó) → guardando (una consulta sube el mp4) → listo.
-- Desde cualquier estado previo a 'listo' se puede pasar a 'fallo'. Un trabajo que falla sigue contando
-- en el tope del mes (la persona no puede devolverse el cupo desde el navegador).
create table public.trabajos_video (
  id bigint generated always as identity primary key,
  cuenta_id text not null references public.cuentas (id) on delete cascade,
  uso_id bigint references public.uso_ia (id) on delete cascade,
  pedido_fal uuid unique,
  estado text not null default 'reservado'
    check (estado in ('reservado', 'enviado', 'guardando', 'listo', 'fallo')),
  url text,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index trabajos_video_cuenta_idx on public.trabajos_video (cuenta_id, creado desc);
alter table public.trabajos_video enable row level security;
create policy "ver los videos de mi cuenta" on public.trabajos_video for select to authenticated
  using (privado.es_miembro(cuenta_id) or privado.es_admin());
-- Sin políticas de escritura: solo se cambia con las funciones de abajo.
revoke all on public.trabajos_video from anon;
revoke insert, update, delete, truncate on public.trabajos_video from authenticated;

-- Reserva un video. Devuelve el id del trabajo, o null si no hay cupo (tope del mes, plan sin reel,
-- cuenta en prueba o suspendida). Para saber el motivo exacto: public.topes_del_mes.
create function public.reservar_video(p_cuenta text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario uuid := (select auth.uid());
  v_cuenta public.cuentas%rowtype;
  v_usados int;
  v_uso bigint;
  v_trabajo bigint;
begin
  if v_usuario is null then
    raise exception 'Tenés que iniciar sesión';
  end if;
  if not (privado.es_miembro(p_cuenta, array['dueno', 'editor']) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  select * into v_cuenta from public.cuentas where id = p_cuenta;
  if not found then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  if v_cuenta.estado = 'suspendida' then
    return null;
  end if;

  perform pg_advisory_xact_lock(hashtext('video:' || p_cuenta));

  select count(*)::int into v_usados
  from public.uso_ia
  where cuenta_id = p_cuenta and categoria = 'video' and fecha >= date_trunc('month', now());
  if v_usados >= privado.tope(v_cuenta.plan, v_cuenta.estado, v_cuenta.perfil, 'video') then
    return null;
  end if;

  insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, costo_usd)
  values (p_cuenta, v_usuario, 'video-reservado', 'pendiente', 0)
  returning id into v_uso;
  insert into public.trabajos_video (cuenta_id, uso_id, estado)
  values (p_cuenta, v_uso, 'reservado')
  returning id into v_trabajo;
  return v_trabajo;
end $$;

-- Pasa un trabajo de estado. Devuelve true si aplicó la transición y false si no corresponde
-- (por ejemplo, guardar una dirección que no es de la carpeta de la cuenta).
create function public.marcar_video(
  p_trabajo bigint, p_estado text, p_pedido_fal uuid default null,
  p_costo numeric default 0, p_url text default null, p_modelo text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.trabajos_video%rowtype;
begin
  select * into v_t from public.trabajos_video where id = p_trabajo for update;
  if not found or not (privado.es_miembro(v_t.cuenta_id, array['dueno', 'editor']) or privado.es_admin()) then
    raise exception 'Sin acceso a ese trabajo';
  end if;

  if p_estado = 'enviado' and v_t.estado = 'reservado' and p_pedido_fal is not null then
    update public.trabajos_video set estado = 'enviado', pedido_fal = p_pedido_fal, actualizado = now()
    where id = p_trabajo;
    update public.uso_ia
    set operacion = 'video',
        modelo = left(coalesce(nullif(p_modelo, ''), 'fal'), 60),
        costo_usd = least(greatest(coalesce(p_costo, 0), 0), 999)
    where id = v_t.uso_id;
    return true;
  elsif p_estado = 'fallo' and v_t.estado in ('reservado', 'enviado', 'guardando') then
    update public.trabajos_video set estado = 'fallo', actualizado = now() where id = p_trabajo;
    update public.uso_ia set operacion = 'video-fallo' where id = v_t.uso_id and operacion = 'video-reservado';
    return true;
  elsif p_estado = 'listo' and v_t.estado = 'guardando'
        and p_url ~ ('^https://[^/]+/storage/v1/object/public/fotos/' || v_t.cuenta_id || '/[^/]+$') then
    update public.trabajos_video set estado = 'listo', url = p_url, actualizado = now() where id = p_trabajo;
    return true;
  end if;
  return false;
end $$;

-- Para consultar un trabajo ya enviado. Si fal.ai ya lo terminó y nadie lo está guardando, lo pasa a
-- 'guardando' y devuelve 'guardar': esa única consulta baja y sube el mp4. Si otra consulta lo tiene hace
-- menos de 2 minutos, devuelve 'guardando'. Sin fila (otro pedido, otra cuenta) no devuelve nada.
create function public.tomar_video(p_cuenta text, p_pedido_fal uuid)
returns table (r_trabajo bigint, r_estado text, r_url text)
language plpgsql security definer set search_path = '' as $$
declare
  v_t public.trabajos_video%rowtype;
begin
  if not (privado.es_miembro(p_cuenta, array['dueno', 'editor']) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  select * into v_t from public.trabajos_video
  where cuenta_id = p_cuenta and pedido_fal = p_pedido_fal
  for update;
  if not found then
    return;
  end if;
  if v_t.estado = 'enviado' or (v_t.estado = 'guardando' and v_t.actualizado < now() - interval '2 minutes') then
    update public.trabajos_video set estado = 'guardando', actualizado = now() where id = v_t.id;
    return query select v_t.id, 'guardar'::text, null::text;
  else
    return query select v_t.id, v_t.estado, v_t.url;
  end if;
end $$;

revoke all on function public.reservar_video(text) from public, anon;
revoke all on function public.marcar_video(bigint, text, uuid, numeric, text, text) from public, anon;
revoke all on function public.tomar_video(text, uuid) from public, anon;
grant execute on function public.reservar_video(text) to authenticated;
grant execute on function public.marcar_video(bigint, text, uuid, numeric, text, text) to authenticated;
grant execute on function public.tomar_video(text, uuid) to authenticated;

-- ── 6. Fondos con IA: el tope sale de privado.tope ──────────────────────────────────────────────
-- Misma firma y retorno. El tope que manda el servidor solo puede bajar el de la base; el techo de
-- intentos es ese tope × 3. Las cuentas en prueba no pueden.
create or replace function public.reservar_fondo_ia(p_cuenta text, p_tope int, p_techo int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_cuenta public.cuentas%rowtype;
  v_tope int;
  v_techo int;
  v_aceptados int;
  v_intentos int;
  v_id bigint;
begin
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  select * into v_cuenta from public.cuentas where id = p_cuenta;
  if not found then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  if v_cuenta.estado = 'suspendida' then
    raise exception 'La cuenta está suspendida';
  end if;
  if v_cuenta.plan <> 'avanzado' then
    raise exception 'El fondo con IA es del plan Imparable';
  end if;
  if v_cuenta.estado = 'prueba' then
    raise exception 'Los fondos con IA se habilitan cuando la cuenta se active';
  end if;

  v_tope := least(p_tope, privado.tope(v_cuenta.plan, v_cuenta.estado, v_cuenta.perfil, 'fondo'));
  v_techo := least(p_techo, v_tope * 3);

  perform pg_advisory_xact_lock(hashtext('fondo-ia:' || p_cuenta));

  select count(*) filter (where operacion = 'fondo-ia')::int, count(*)::int
    into v_aceptados, v_intentos
  from public.uso_ia
  where cuenta_id = p_cuenta
    and operacion like 'fondo-ia%'
    and fecha >= date_trunc('month', now());

  if v_aceptados >= v_tope or v_intentos >= v_techo then
    return null;
  end if;

  insert into public.uso_ia (cuenta_id, usuario_id, operacion, modelo, costo_usd)
  values (p_cuenta, (select auth.uid()), 'fondo-ia-intento', 'fal-ai/z-image/turbo', 0)
  returning id into v_id;
  return v_id;
end $$;

-- ── 7. Storage: hasta 80 archivos nuevos por cuenta por mes en el bucket 'fotos' ────────────────
-- Cuenta fotos, fondos y clips subidos desde el primer día del mes. Los borrados no devuelven cupo
-- (cuenta lo que existe), así que borrar y volver a subir no lo esquiva dentro del mes.
create function privado.archivos_del_mes(p_cuenta text) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects
  where bucket_id = 'fotos'
    and starts_with(name, p_cuenta || '/')
    and created_at >= date_trunc('month', now());
$$;
revoke all on function privado.archivos_del_mes(text) from public, anon;
grant execute on function privado.archivos_del_mes(text) to authenticated;

drop policy "subir fotos de mi cuenta" on storage.objects;
create policy "subir fotos de mi cuenta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (
      privado.es_admin()
      or (
        privado.es_miembro((storage.foldername(name))[1], array['dueno', 'editor'])
        and exists (
          select 1 from public.cuentas c
          where c.id = (storage.foldername(name))[1] and c.plan = 'avanzado' and c.estado <> 'suspendida'
        )
        and privado.archivos_del_mes((storage.foldername(name))[1]) < 80
      )
    )
  );

-- ── 8. Alta de cuentas ──────────────────────────────────────────────────────────────────────────
-- Una cuenta por persona (salvo administradores), dirección válida, y lo que decide la base (fin de la
-- prueba, estado, cupo de marcas) ya no se acepta del navegador. Nace en 'prueba'.
create or replace function public.crear_cuenta(p_slug text, p_plan text, p_perfil jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := (select auth.uid());
  reservadas text[] := array['alta','api','ingresar','precios','ayuda','admin','app','panel','planes','contacto','terminos','privacidad','_next','marca','aliados'];
  entrada jsonb := case when jsonb_typeof(p_perfil) = 'object' then p_perfil else '{}'::jsonb end;
  perfil_nuevo jsonb;
  marcas int;
begin
  if usuario is null then
    raise exception 'Tenés que iniciar sesión para crear una cuenta';
  end if;
  if p_plan is null or p_plan not in ('inicial', 'avanzado') then
    raise exception 'Plan inválido';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then
    raise exception 'Esa dirección no es válida';
  end if;
  if p_slug = any (reservadas) then
    raise exception 'Esa dirección no está disponible';
  end if;

  -- Dos altas simultáneas de la misma persona no pasan las dos.
  perform pg_advisory_xact_lock(hashtext('crear_cuenta:' || usuario::text));
  if not privado.es_admin()
     and exists (select 1 from public.miembros m where m.usuario_id = usuario and m.rol = 'dueno') then
    raise exception 'Ya tenés una cuenta en Posty';
  end if;

  -- Del navegador solo se toma lo que es de la marca. Lo que decide la base se fija acá.
  perfil_nuevo := entrada - 'pruebaHasta' - 'grupo' - 'bajaSolicitada' - 'fotos'
                  - 'marcasContratadas' - 'reelMensual' - 'estado';

  -- Multimarcas: el alta usa el plan avanzado para la primera marca y declara cuántas marcas y si lleva
  -- reel (de 3 a 10 marcas, como lib/precios.ts). La administración lo ve y lo cobra a mano.
  if p_plan = 'avanzado' and entrada ? 'marcasContratadas' then
    if jsonb_typeof(entrada -> 'marcasContratadas') <> 'number'
       or (entrada ->> 'marcasContratadas') !~ '^[0-9]+$' then
      raise exception 'La cantidad de marcas no es válida';
    end if;
    marcas := (entrada ->> 'marcasContratadas')::int;
    if marcas < 3 or marcas > 10 then
      raise exception 'La cantidad de marcas no es válida';
    end if;
    perfil_nuevo := perfil_nuevo || jsonb_build_object(
      'marcasContratadas', marcas,
      'reelMensual', coalesce((entrada -> 'reelMensual') = 'true'::jsonb, false)
    );
  end if;

  -- Primer mes gratis: 30 días contados desde hoy en la Argentina (DIAS_DE_PRUEBA en lib/precios.ts).
  perfil_nuevo := perfil_nuevo || jsonb_build_object(
    'pruebaHasta',
    to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date + 30, 'YYYY-MM-DD')
  );

  begin
    insert into public.cuentas (id, slug, plan, estado, perfil)
    values (p_slug, p_slug, p_plan, 'prueba', perfil_nuevo);
  exception when unique_violation then
    raise exception 'Esa dirección ya está en uso';
  end;
  insert into public.miembros (cuenta_id, usuario_id, rol) values (p_slug, usuario, 'dueno');
  return p_slug;
end $$;

-- agregar_marca: igual que antes, y la marca nueva hereda el estado 'prueba' de la cuenta de origen.
create or replace function public.agregar_marca(p_cuenta_origen text, p_slug text, p_perfil jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := (select auth.uid());
  reservadas text[] := array['alta','api','ingresar','precios','ayuda','admin','app','panel','planes','contacto','terminos','privacidad','_next','marca','aliados'];
  origen public.cuentas%rowtype;
  grupo_id text;
  contratadas int;
  usadas int;
  perfil_nuevo jsonb;
begin
  if usuario is null then
    raise exception 'Tenés que iniciar sesión para agregar una marca';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then
    raise exception 'Esa dirección no es válida';
  end if;
  if p_slug = any (reservadas) then
    raise exception 'Esa dirección no está disponible';
  end if;

  select * into origen from public.cuentas where id = p_cuenta_origen;
  if not found or not privado.es_miembro(p_cuenta_origen, array['dueno']) then
    raise exception 'No podés agregar marcas desde esa cuenta';
  end if;
  if origen.estado = 'suspendida' then
    raise exception 'La cuenta está suspendida';
  end if;
  if origen.perfil->>'marcasContratadas' is null
     or (origen.perfil->>'marcasContratadas') !~ '^[0-9]+$' then
    raise exception 'Tu plan no incluye varias marcas';
  end if;
  contratadas := (origen.perfil->>'marcasContratadas')::int;
  grupo_id := coalesce(nullif(origen.perfil->>'grupo', ''), origen.id);

  -- Un solo alta a la vez por agencia, para que dos pedidos simultáneos no pasen el cupo.
  perform pg_advisory_xact_lock(hashtext('agregar_marca:' || usuario::text || ':' || grupo_id));

  select count(*) into usadas
  from public.cuentas c
  join public.miembros m on m.cuenta_id = c.id and m.usuario_id = usuario
  where c.perfil->>'marcasContratadas' is not null
    and (c.id = grupo_id or c.perfil->>'grupo' = grupo_id);
  if usadas >= contratadas then
    raise exception 'Tu plan incluye % marcas y ya usás todas. Escribinos para sumar más.', contratadas;
  end if;

  -- Lo que viene del navegador, sin lo que solo la base puede decidir; lo demás se copia de la cuenta de origen.
  perfil_nuevo := coalesce(p_perfil, '{}'::jsonb) - 'bajaSolicitada' - 'fotos' - 'reelMensual' - 'pruebaHasta' - 'estado';
  perfil_nuevo := perfil_nuevo || jsonb_build_object('marcasContratadas', contratadas, 'grupo', grupo_id);
  if origen.perfil ? 'reelMensual' then
    perfil_nuevo := perfil_nuevo || jsonb_build_object('reelMensual', origen.perfil->'reelMensual');
  end if;
  if origen.perfil ? 'pruebaHasta' then
    perfil_nuevo := perfil_nuevo || jsonb_build_object('pruebaHasta', origen.perfil->'pruebaHasta');
  end if;

  begin
    insert into public.cuentas (id, slug, plan, estado, perfil)
    values (p_slug, p_slug, origen.plan, case when origen.estado = 'prueba' then 'prueba' else 'activa' end, perfil_nuevo);
  exception when unique_violation then
    raise exception 'Esa dirección ya está en uso';
  end;
  insert into public.miembros (cuenta_id, usuario_id, rol) values (p_slug, usuario, 'dueno');
  return p_slug;
end $$;

-- ── 9. Tamaño máximo de lo que se guarda ────────────────────────────────────────────────────────
-- NOT VALID: no revisa las filas que ya existen, pero sí toda fila que se inserte o se vuelva a escribir.
alter table public.cuentas add constraint cuentas_perfil_tamano
  check (octet_length(perfil::text) < 3000000) not valid;
alter table public.piezas add constraint piezas_contenido_tamano
  check (octet_length(contenido::text) < 300000) not valid;

-- ── 10. Resumen de consumo para la administración ───────────────────────────────────────────────
create function public.resumen_uso_ia(p_desde timestamptz)
returns table (
  cuenta_id text, categoria text, pedidos bigint, costo_usd numeric,
  tokens_entrada bigint, tokens_salida bigint, tokens_cache bigint
)
language sql stable security definer set search_path = '' as $$
  select u.cuenta_id, u.categoria, count(*), coalesce(sum(u.costo_usd), 0),
         coalesce(sum(u.tokens_entrada), 0)::bigint, coalesce(sum(u.tokens_salida), 0)::bigint,
         coalesce(sum(u.tokens_cache), 0)::bigint
  from public.uso_ia u
  where privado.es_admin() and u.fecha >= p_desde
  group by u.cuenta_id, u.categoria
  order by u.cuenta_id, u.categoria;
$$;
revoke all on function public.resumen_uso_ia(timestamptz) from public, anon;
grant execute on function public.resumen_uso_ia(timestamptz) to authenticated;

-- ── Para revertir ───────────────────────────────────────────────────────────────────────────────
--   drop function public.resumen_uso_ia(timestamptz);
--   alter table public.piezas drop constraint piezas_contenido_tamano;
--   alter table public.cuentas drop constraint cuentas_perfil_tamano;
--   -- crear_cuenta y agregar_marca: volver a las versiones de 20261013000300_crear_cuenta.sql y
--   -- 20261016000100_agregar_marca.sql (create or replace con ese texto).
--   drop policy "subir fotos de mi cuenta" on storage.objects;
--   -- y recrearla como en 20261014000000_fotos_propias.sql (sin la condición de archivos_del_mes).
--   drop function privado.archivos_del_mes(text);
--   -- reservar_fondo_ia: volver a la versión de 20261016000000_fondos_ia.sql (create or replace).
--   drop function public.tomar_video(text, uuid);
--   drop function public.marcar_video(bigint, text, uuid, numeric, text, text);
--   drop function public.reservar_video(text);
--   drop table public.trabajos_video;
--   drop function public.registrar_uso(text, text, text, numeric, int, int, int);
--   create function public.registrar_uso(p_cuenta text, p_operacion text, p_modelo text, p_costo numeric)
--     returns void language plpgsql security definer set search_path = '' as $f$
--     begin
--       if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then raise exception 'Sin acceso a esa cuenta'; end if;
--       insert into public.uso_ia (cuenta_id, operacion, modelo, costo_usd)
--       values (p_cuenta, left(p_operacion, 40), left(p_modelo, 60), greatest(p_costo, 0));
--     end $f$;
--   revoke all on function public.registrar_uso(text, text, text, numeric) from public, anon;
--   grant execute on function public.registrar_uso(text, text, text, numeric) to authenticated;
--   -- uso_del_mes: volver a la versión de 20261013000400_uso_ia_funciones.sql (cuenta todo).
--   drop function public.cerrar_pedido(bigint, text, numeric, int, int, int);
--   drop function public.reservar_pedido(text, text);
--   drop function public.topes_del_mes(text);
--   drop function privado.tope(text, text, jsonb, text);
--   drop index public.uso_ia_usuario_fecha_idx;
--   drop index public.uso_ia_cuenta_categoria_fecha_idx;
--   alter table public.uso_ia drop column categoria, drop column usuario_id;
--   -- Las cuentas creadas en 'prueba' siguen en 'prueba' hasta que la administración las pase a 'activa':
--   --   update public.cuentas set estado = 'activa' where estado = 'prueba';
