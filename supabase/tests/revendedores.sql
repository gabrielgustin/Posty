-- Pruebas de revendedores (migración 20261028000000_revendedores.sql).
--
-- Cómo correrlo: pegar el archivo entero en el editor SQL de Supabase (o `psql -f`) como postgres, con las
-- migraciones aplicadas hasta 20261028000000. Todo queda dentro de BEGIN … ROLLBACK. Si algo falla, corta con
-- "FALLÓ (x)". Si llega al final: "REVENDEDORES OK". Usa solo el usuario y las cuentas con prefijo rev-.

begin;

select set_config('rev.u1', 'd0d0d0d0-0000-4000-8000-0000000000c1', true);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values (current_setting('rev.u1')::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'rev-c1@example.invalid', '', now(), now());
update public.ajustes set registro_abierto = true where id = 1;

-- Alta como la hace /admin (sin sesión de persona): el revendedor queda.
insert into public.cuentas (id, slug, plan, estado, perfil)
values ('rev-principal', 'rev-principal', 'avanzado', 'activa', '{"revendedor":"tucontenido","marcasContratadas":3}');
insert into public.miembros (cuenta_id, usuario_id, rol) values ('rev-principal', current_setting('rev.u1')::uuid, 'dueno');

select set_config('request.jwt.claims', json_build_object('sub', current_setting('rev.u1'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v text;
begin
  -- (a) La cuenta principal conserva el revendedor que puso la administración.
  select perfil->>'revendedor' into v from public.cuentas where id = 'rev-principal';
  if v is distinct from 'tucontenido' then raise exception 'FALLÓ (a): %', v; end if;

  -- (b) Una marca extra lo hereda aunque el navegador mande otro.
  perform public.agregar_marca('rev-principal', 'rev-extra', '{"revendedor":"otro"}'::jsonb);
  select perfil->>'revendedor' into v from public.cuentas where id = 'rev-extra';
  if v is distinct from 'tucontenido' then raise exception 'FALLÓ (b): %', v; end if;

  -- (c) La persona no puede sacárselo ni cambiarlo.
  begin
    update public.cuentas set perfil = perfil - 'revendedor' where id = 'rev-principal';
    raise exception 'FALLÓ (c): pudo sacar el revendedor';
  exception when others then
    if sqlerrm like 'FALLÓ%' then raise; end if;
  end;
end $$;

-- (d) Un alta propia no puede ponerse revendedor (otro usuario sin cuenta).
reset role;
select set_config('rev.u2', 'd0d0d0d0-0000-4000-8000-0000000000c2', true);
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values (current_setting('rev.u2')::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'rev-c2@example.invalid', '', now(), now());
select set_config('request.jwt.claims', json_build_object('sub', current_setting('rev.u2'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v text;
begin
  perform public.crear_cuenta('rev-propia', 'inicial', '{"revendedor":"tucontenido"}'::jsonb);
  select perfil->>'revendedor' into v from public.cuentas where id = 'rev-propia';
  if v is not null then raise exception 'FALLÓ (d): %', v; end if;
  raise notice 'REVENDEDORES OK';
end $$;

rollback;
