-- S-01 (auditoría 2026-10-22): los colores del perfil se escriben tal cual dentro de un SVG que se inserta como HTML.
-- El código ya filtra (lib/fondos/registro.ts); esto lo exige también la base. NOT VALID: no revisa las cuentas que ya
-- existen (si alguna trae un color raro, el código usa un color de respaldo), solo las altas y cambios nuevos.
alter table public.cuentas
  add constraint cuentas_colores_hex check (
    perfil -> 'colores' is null
    or (
      coalesce(perfil -> 'colores' ->> 'primario', '#000') ~* '^#([0-9a-f]{3}|[0-9a-f]{6})$'
      and coalesce(perfil -> 'colores' ->> 'secundario', '#000') ~* '^#([0-9a-f]{3}|[0-9a-f]{6})$'
      and coalesce(perfil -> 'colores' ->> 'fondo', '#000') ~* '^#([0-9a-f]{3}|[0-9a-f]{6})$'
      and coalesce(perfil -> 'colores' ->> 'acento', '#000') ~* '^#([0-9a-f]{3}|[0-9a-f]{6})$'
    )
  ) not valid;

-- Para revertir:
--   alter table public.cuentas drop constraint cuentas_colores_hex;
