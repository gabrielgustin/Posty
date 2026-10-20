-- Registro cerrado con invitaciones.
--
-- Hasta ahora cualquiera podía llamar auth.signUp y la rpc crear_cuenta con la clave pública y quedarse
-- con una cuenta. Esta migración cierra el alta EN LA BASE: crear_cuenta exige una invitación (código de
-- un solo uso que decide plan, marcas, reel y días de prueba) salvo que la administración abra el registro
-- (ajustes.registro_abierto) o quien llame sea administrador. signUp de Supabase Auth sigue existiendo:
-- puede nacer un usuario sin cuenta, pero sin invitación no puede crear nada (registros_sin_cuenta los cuenta).
--
-- Contenido: 1 ajustes.registro_abierto · 2 tabla invitaciones · 3 intentos fallidos · 4 generador de
-- códigos · 5 funciones de administración · 6 validar_invitacion (pública) · 7 crear_cuenta con invitación.

-- ── 1. Interruptor del registro abierto ─────────────────────────────────────────────────────────
alter table public.ajustes add column registro_abierto boolean not null default false;

-- ── 2. Invitaciones ─────────────────────────────────────────────────────────────────────────────
-- "Vencida" no se guarda como estado: es vence < now() mientras siga 'pendiente'.
create table public.invitaciones (
  id bigint generated always as identity primary key,
  -- 10 caracteres del alfabeto 23456789ABCDEFGHJKMNPQRSTUVWXYZ, mayúsculas, sin guiones.
  codigo text not null unique check (codigo ~ '^[2-9A-HJKMNP-Z]{10}$'),
  plan text not null check (plan in ('inicial', 'avanzado')),
  marcas int check (marcas is null or (plan = 'avanzado' and marcas between 3 and 10)),
  reel boolean not null default false,
  dias_prueba int not null default 30 check (dias_prueba between 0 and 90),
  email text check (email is null or email = lower(email)),
  vence timestamptz not null default now() + interval '7 days',
  nota text,
  creada timestamptz not null default now(),
  creada_por uuid default auth.uid(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'usada', 'revocada')),
  usada_en timestamptz,
  usada_por uuid,
  cuenta_id text references public.cuentas (id) on delete set null,
  revocada_en timestamptz
);
create index invitaciones_estado_idx on public.invitaciones (estado, vence);

alter table public.invitaciones enable row level security;
-- Solo la administración lee. Nadie escribe directo: se escribe únicamente por las funciones de abajo.
create policy "solo el dueño de Posty lee invitaciones" on public.invitaciones
  for select to authenticated using (privado.es_admin());
revoke all on public.invitaciones from public, anon, authenticated;
grant select on public.invitaciones to authenticated;

-- ── 3. Intentos fallidos (freno contra adivinar códigos) ────────────────────────────────────────
create table privado.intentos_invitacion (
  momento timestamptz not null default now(),
  origen text not null
);
create index intentos_invitacion_origen_idx on privado.intentos_invitacion (origen, momento);
create index intentos_invitacion_momento_idx on privado.intentos_invitacion (momento);
alter table privado.intentos_invitacion enable row level security;  -- sin políticas: solo las funciones definer
revoke all on privado.intentos_invitacion from public, anon, authenticated;

-- ── 4. Generador de códigos ─────────────────────────────────────────────────────────────────────
-- 10 caracteres del alfabeto de 31 símbolos (sin 0, 1, I, L, O). La aleatoriedad sale de gen_random_uuid()
-- (CSPRNG del servidor, sin pgcrypto). Sesgo: 256 no es múltiplo de 31, así que "byte % 31" favorecería a
-- los primeros símbolos; se descartan los bytes >= 248 (= 31 × 8) y con el resto "byte % 31" es uniforme
-- (rechazo de ~3 %). De cada uuid se usan solo bytes que son 100 % aleatorios: los bytes 6 y 8 llevan los
-- bits fijos de versión y variante y se saltean. Entropía: 31^10 ≈ 2^49,5.
create function privado.nuevo_codigo() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alfabeto constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  posiciones constant int[] := array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 15];
  resultado text := '';
  bytes bytea;
  b int;
  i int;
begin
  while length(resultado) < 10 loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    foreach i in array posiciones loop
      b := get_byte(bytes, i);
      if b < 248 and length(resultado) < 10 then
        resultado := resultado || substr(alfabeto, (b % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  return resultado;
end $$;
revoke all on function privado.nuevo_codigo() from public, anon;
grant execute on function privado.nuevo_codigo() to authenticated;

-- ── 5. Funciones de administración ──────────────────────────────────────────────────────────────
-- Crea una invitación y devuelve el código listo para mandar: 'K7QMP-3XR9T'.
create function public.crear_invitacion(
  p_plan text, p_marcas int, p_reel boolean, p_email text, p_dias_validez int, p_dias_prueba int, p_nota text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(nullif(btrim(coalesce(p_email, '')), ''));
  v_codigo text;
  v_reel boolean;
  intento int := 0;
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso';
  end if;
  if p_plan is null or p_plan not in ('inicial', 'avanzado') then
    raise exception 'Plan inválido';
  end if;
  if p_marcas is not null and (p_plan <> 'avanzado' or p_marcas < 3 or p_marcas > 10) then
    raise exception 'La cantidad de marcas no es válida';
  end if;
  if p_dias_validez is null or p_dias_validez < 1 or p_dias_validez > 60 then
    raise exception 'Los días de validez van de 1 a 60';
  end if;
  if p_dias_prueba is null or p_dias_prueba < 0 or p_dias_prueba > 90 then
    raise exception 'Los días de prueba van de 0 a 90';
  end if;
  if v_email is not null and (length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'El email no es válido';
  end if;
  -- El reel mensual solo existe en Multimarcas (con cantidad de marcas): si no, se guarda en falso.
  v_reel := coalesce(p_reel, false) and p_marcas is not null;

  loop
    intento := intento + 1;
    v_codigo := privado.nuevo_codigo();
    begin
      insert into public.invitaciones (codigo, plan, marcas, reel, dias_prueba, email, vence, nota)
      values (v_codigo, p_plan, p_marcas, v_reel, p_dias_prueba, v_email,
              now() + make_interval(days => p_dias_validez), left(p_nota, 500));
      exit;
    exception when unique_violation then
      if intento >= 5 then
        raise exception 'No se pudo generar un código, probá de nuevo';
      end if;
    end;
  end loop;
  return substr(v_codigo, 1, 5) || '-' || substr(v_codigo, 6, 5);
end $$;
revoke all on function public.crear_invitacion(text, int, boolean, text, int, int, text) from public, anon;
grant execute on function public.crear_invitacion(text, int, boolean, text, int, int, text) to authenticated;

-- Revoca una invitación pendiente. Devuelve falso si no existe o ya no estaba pendiente.
create function public.revocar_invitacion(p_id bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso';
  end if;
  update public.invitaciones set estado = 'revocada', revocada_en = now()
  where id = p_id and estado = 'pendiente';
  return found;
end $$;
revoke all on function public.revocar_invitacion(bigint) from public, anon;
grant execute on function public.revocar_invitacion(bigint) to authenticated;

-- Abre o cierra el registro para cualquiera.
create function public.fijar_registro_abierto(p_abierto boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso';
  end if;
  if p_abierto is null then
    raise exception 'Valor inválido';
  end if;
  update public.ajustes set registro_abierto = p_abierto where id = 1;
end $$;
revoke all on function public.fijar_registro_abierto(boolean) from public, anon;
grant execute on function public.fijar_registro_abierto(boolean) to authenticated;

-- Usuarios registrados (auth.users) que todavía no pertenecen a ninguna cuenta.
create function public.registros_sin_cuenta() returns int
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.es_admin() then
    raise exception 'Sin permiso';
  end if;
  return (select count(*)::int from auth.users u
          where not exists (select 1 from public.miembros m where m.usuario_id = u.id));
end $$;
revoke all on function public.registros_sin_cuenta() from public, anon;
grant execute on function public.registros_sin_cuenta() to authenticated;

-- ── 6. Validar una invitación (pública, a prueba de enumeración) ────────────────────────────────
-- No lanza error en los fallos: así la fila del intento queda guardada. Devuelve siempre el mismo molde
-- para lo que no es válido (solo estado y registro_abierto); los datos del plan solo si es 'valida'.
-- Nunca devuelve nota, quién la creó ni quién la usó. Freno: más de 10 fallos en 10 minutos desde el mismo
-- origen (primera IP de x-forwarded-for), o 100 en total, y responde 'pausa' sin consultar.
create function public.validar_invitacion(p_codigo text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_codigo text := upper(regexp_replace(left(coalesce(p_codigo, ''), 100), '[^A-Za-z0-9]', '', 'g'));
  v_abierto boolean := coalesce((select a.registro_abierto from public.ajustes a where a.id = 1), false);
  v_cabeceras json;
  v_origen text;
  v_estado text;
  inv public.invitaciones%rowtype;
  v_hallada boolean := false;
begin
  begin
    v_cabeceras := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    v_cabeceras := null;
  end;
  v_origen := left(coalesce(nullif(btrim(split_part(coalesce(v_cabeceras ->> 'x-forwarded-for', ''), ',', 1)), ''), 'global'), 64);

  if (select count(*) from privado.intentos_invitacion i
      where i.origen = v_origen and i.momento > now() - interval '10 minutes') >= 10
     or (select count(*) from privado.intentos_invitacion i
         where i.momento > now() - interval '10 minutes') >= 100 then
    return jsonb_build_object('estado', 'pausa', 'registro_abierto', v_abierto);
  end if;

  if v_codigo ~ '^[2-9A-HJKMNP-Z]{10}$' then
    select * into inv from public.invitaciones where codigo = v_codigo;
    v_hallada := found;
  end if;

  if not v_hallada or inv.estado = 'revocada' then
    v_estado := 'invalida';
  elsif inv.estado = 'usada' then
    v_estado := 'usada';
  elsif inv.vence < now() then
    v_estado := 'vencida';
  else
    v_estado := 'valida';
  end if;

  if v_estado <> 'valida' then
    insert into privado.intentos_invitacion (origen) values (v_origen);
    delete from privado.intentos_invitacion where momento < now() - interval '1 day';
    return jsonb_build_object('estado', v_estado, 'registro_abierto', v_abierto);
  end if;

  return jsonb_build_object(
    'estado', 'valida', 'plan', inv.plan, 'marcas', inv.marcas, 'reel', inv.reel,
    'dias_prueba', inv.dias_prueba, 'email_fijo', inv.email, 'registro_abierto', v_abierto
  );
end $$;
revoke all on function public.validar_invitacion(text) from public;
grant execute on function public.validar_invitacion(text) to anon, authenticated;

-- ── 7. Alta de cuentas con invitación ───────────────────────────────────────────────────────────
-- Se reemplaza la de 3 parámetros por una de 4 (el cuarto con valor por defecto). Si la vieja siguiera viva,
-- las llamadas con 3 argumentos irían a ella y se saltearían la invitación.
drop function public.crear_cuenta(text, text, jsonb);

create function public.crear_cuenta(p_slug text, p_plan text, p_perfil jsonb, p_invitacion text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := (select auth.uid());
  reservadas text[] := array['alta','api','ingresar','precios','ayuda','admin','app','panel','planes','contacto','terminos','privacidad','_next','marca','aliados'];
  entrada jsonb := case when jsonb_typeof(p_perfil) = 'object' then p_perfil else '{}'::jsonb end;
  es_adm boolean;
  abierto boolean;
  con_codigo boolean := nullif(btrim(coalesce(p_invitacion, '')), '') is not null;
  v_codigo text := upper(regexp_replace(left(coalesce(p_invitacion, ''), 100), '[^A-Za-z0-9]', '', 'g'));
  inv public.invitaciones%rowtype;
  v_plan text := p_plan;
  v_dias int := 30;
  perfil_nuevo jsonb;
  marcas int;
begin
  if usuario is null then
    raise exception 'Tenés que iniciar sesión para crear una cuenta';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then
    raise exception 'Esa dirección no es válida';
  end if;
  if p_slug = any (reservadas) then
    raise exception 'Esa dirección no está disponible';
  end if;

  -- Dos altas simultáneas de la misma persona no pasan las dos.
  perform pg_advisory_xact_lock(hashtext('crear_cuenta:' || usuario::text));
  es_adm := privado.es_admin();
  if not es_adm
     and exists (select 1 from public.miembros m where m.usuario_id = usuario and m.rol = 'dueno') then
    raise exception 'Ya tenés una cuenta en Posty';
  end if;

  -- Invitación: con el registro cerrado y sin ser administrador es obligatoria. Con código, manda la
  -- invitación aunque el registro esté abierto. Se bloquea la fila: de dos canjes simultáneos, el segundo
  -- espera y la ve ya 'usada'.
  abierto := coalesce((select a.registro_abierto from public.ajustes a where a.id = 1), false);
  if not con_codigo and not es_adm and not abierto then
    raise exception 'Necesitás una invitación para crear una cuenta';
  end if;
  if con_codigo then
    if v_codigo !~ '^[2-9A-HJKMNP-Z]{10}$' then
      raise exception 'Código de invitación no válido';
    end if;
    select * into inv from public.invitaciones where codigo = v_codigo for update;
    if not found or inv.estado = 'revocada' then
      raise exception 'Código de invitación no válido';
    end if;
    if inv.estado = 'usada' then
      raise exception 'Esta invitación ya se usó';
    end if;
    if inv.vence < now() then
      raise exception 'La invitación venció';
    end if;
    if inv.email is not null
       and lower(coalesce((select auth.jwt()) ->> 'email', '')) <> inv.email then
      raise exception 'Esta invitación es para otro email';
    end if;
    -- El plan, las marcas, el reel y la prueba los decide la invitación; lo del navegador se ignora.
    v_plan := inv.plan;
    v_dias := inv.dias_prueba;
  elsif p_plan is null or p_plan not in ('inicial', 'avanzado') then
    raise exception 'Plan inválido';
  end if;

  -- Del navegador solo se toma lo que es de la marca. Lo que decide la base se fija acá.
  perfil_nuevo := entrada - 'pruebaHasta' - 'grupo' - 'bajaSolicitada' - 'fotos'
                  - 'marcasContratadas' - 'reelMensual' - 'estado';

  if con_codigo then
    if inv.marcas is not null then
      perfil_nuevo := perfil_nuevo || jsonb_build_object('marcasContratadas', inv.marcas, 'reelMensual', inv.reel);
    end if;
  elsif v_plan = 'avanzado' and entrada ? 'marcasContratadas' then
    -- Multimarcas sin invitación (administrador o registro abierto): de 3 a 10 marcas, como lib/precios.ts.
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

  -- Prueba: días contados desde hoy en la Argentina (30 por defecto, DIAS_DE_PRUEBA en lib/precios.ts).
  perfil_nuevo := perfil_nuevo || jsonb_build_object(
    'pruebaHasta',
    to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date + v_dias, 'YYYY-MM-DD')
  );

  -- Cuenta, miembro y gasto de la invitación van en la misma transacción: si algo falla, no se gasta.
  begin
    insert into public.cuentas (id, slug, plan, estado, perfil)
    values (p_slug, p_slug, v_plan, 'prueba', perfil_nuevo);
  exception when unique_violation then
    raise exception 'Esa dirección ya está en uso';
  end;
  insert into public.miembros (cuenta_id, usuario_id, rol) values (p_slug, usuario, 'dueno');
  if con_codigo then
    update public.invitaciones
    set estado = 'usada', usada_en = now(), usada_por = usuario, cuenta_id = p_slug
    where id = inv.id;
  end if;
  return p_slug;
end $$;
revoke all on function public.crear_cuenta(text, text, jsonb, text) from public, anon;
grant execute on function public.crear_cuenta(text, text, jsonb, text) to authenticated;

-- ── Para revertir ───────────────────────────────────────────────────────────────────────────────
--   drop function public.crear_cuenta(text, text, jsonb, text);
--   -- y recrear la de 3 parámetros con el texto de la sección 8 de 20261020000000_blindaje_ia.sql, más:
--   --   revoke all on function public.crear_cuenta(text, text, jsonb) from public, anon;
--   --   grant execute on function public.crear_cuenta(text, text, jsonb) to authenticated;
--   drop function public.validar_invitacion(text);
--   drop function public.registros_sin_cuenta();
--   drop function public.fijar_registro_abierto(boolean);
--   drop function public.revocar_invitacion(bigint);
--   drop function public.crear_invitacion(text, int, boolean, text, int, int, text);
--   drop function privado.nuevo_codigo();
--   drop table privado.intentos_invitacion;
--   drop table public.invitaciones;
--   alter table public.ajustes drop column registro_abierto;
