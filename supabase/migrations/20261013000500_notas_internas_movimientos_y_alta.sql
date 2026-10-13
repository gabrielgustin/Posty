-- La ficha del cliente en la consola del dueño: movimientos (altas, bajas, cambios) y fecha de alta.
alter table public.notas_internas
  add column movimientos jsonb not null default '[]'::jsonb,
  add column desde date;
