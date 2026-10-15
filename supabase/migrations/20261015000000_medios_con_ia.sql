-- Medios generados con IA (plan Imparable): fondos de portada y clips de reel.
--
-- 1. El bucket "fotos" también guarda los clips (mp4) y admite archivos más grandes.
-- 2. Una función cuenta cuántos medios generó una cuenta en el mes, para ponerles un tope
--    propio (cuestan bastante más que un texto). Las llamadas de texto no se tocan.
--
-- Para revertir:
--   drop function public.uso_de_medios_del_mes(text, text[]);
--   update storage.buckets set file_size_limit = 8388608,
--     allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'fotos';

update storage.buckets
set file_size_limit = 31457280,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4']
where id = 'fotos';

create function public.uso_de_medios_del_mes(p_cuenta text, p_operaciones text[]) returns int
language sql stable security definer set search_path = '' as $$
  select case
    when privado.es_miembro(p_cuenta) or privado.es_admin()
      then (select count(*)::int from public.uso_ia
            where cuenta_id = p_cuenta
              and operacion = any (p_operaciones)
              and fecha >= date_trunc('month', now()))
    else null
  end;
$$;

revoke all on function public.uso_de_medios_del_mes(text, text[]) from public, anon;
grant execute on function public.uso_de_medios_del_mes(text, text[]) to authenticated;
