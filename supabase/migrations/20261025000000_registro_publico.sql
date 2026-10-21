-- Registro abierto visible para la pantalla de alta.
--
-- crear_cuenta ya deja crear cuentas sin invitación cuando ajustes.registro_abierto está en verdadero, pero la pantalla
-- /alta no podía saberlo sin un código (ajustes es solo para la administración). Esta función pública devuelve únicamente
-- ese dato: no expone ningún otro ajuste.

create function public.registro_esta_abierto() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select a.registro_abierto from public.ajustes a where a.id = 1), false);
$$;
revoke all on function public.registro_esta_abierto() from public;
grant execute on function public.registro_esta_abierto() to anon, authenticated;

-- Para revertir:
--   drop function public.registro_esta_abierto();
