-- Fotos propias de las marcas (plan Imparable): un bucket público con una carpeta por cuenta.
-- Público porque son fotos pensadas para publicarse y las piezas las muestran por dirección;
-- los nombres son aleatorios. Subir y borrar solo puede quien es miembro de esa cuenta
-- (dueño o editor) y únicamente si la cuenta tiene el plan Imparable. La administración puede todo.
--
-- Para revertir:
--   drop policy "subir fotos de mi cuenta" on storage.objects;
--   drop policy "borrar fotos de mi cuenta" on storage.objects;
--   delete from storage.objects where bucket_id = 'fotos';
--   delete from storage.buckets where id = 'fotos';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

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
      )
    )
  );

create policy "borrar fotos de mi cuenta" on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos'
    and (privado.es_admin() or privado.es_miembro((storage.foldername(name))[1], array['dueno', 'editor']))
  );
