-- Colores extra y tipografías propias de la marca (campos opcionales dentro de cuentas.perfil).
-- El código ya valida todo al dibujar (lib/marca.ts, lib/fuentes-propias.ts); esto lo exige también la base.
-- NOT VALID: no revisa las cuentas que ya existen, solo las altas y cambios nuevos.
-- SIN APLICAR: se aplica con la herramienta de Supabase después del OK de Gabriel. (La sintaxis de las expresiones jsonpath se
-- comprobó con select jsonb_path_exists sobre datos de ejemplo; el alter table no se probó.)

alter table public.cuentas
  add constraint cuentas_colores_extra check (
    perfil -> 'coloresExtra' is null
    or (
      jsonb_typeof(perfil -> 'coloresExtra') = 'array'
      and jsonb_array_length(perfil -> 'coloresExtra') <= 6
      and not jsonb_path_exists(perfil, '$.coloresExtra[*] ? (!(@ like_regex "^#[0-9a-fA-F]{6}$"))')
    )
  ) not valid,
  add constraint cuentas_tipografias_propias check (
    perfil -> 'fuentesPropias' is null
    or (
      jsonb_typeof(perfil -> 'fuentesPropias') = 'array'
      and jsonb_array_length(perfil -> 'fuentesPropias') <= 3
      and not jsonb_path_exists(perfil, '$.fuentesPropias[*] ? (!(@.id like_regex "^[a-z0-9]{4,12}$") || !(@.datos like_regex "^data:font/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/]+={0,2}$"))')
    )
  ) not valid;

-- Para revertir:
--   alter table public.cuentas drop constraint cuentas_colores_extra, drop constraint cuentas_tipografias_propias;
