-- Control de uso de la IA: cuántas llamadas hizo una cuenta en el mes y registro de cada una.
-- Las llama el servidor con la sesión de la persona; la base verifica que sea de esa cuenta.
create function public.uso_del_mes(p_cuenta text) returns int
language sql stable security definer set search_path = '' as $$
  select case
    when privado.es_miembro(p_cuenta) or privado.es_admin()
      then (select count(*)::int from public.uso_ia
            where cuenta_id = p_cuenta and fecha >= date_trunc('month', now()))
    else null
  end;
$$;

create function public.registrar_uso(p_cuenta text, p_operacion text, p_modelo text, p_costo numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (privado.es_miembro(p_cuenta) or privado.es_admin()) then
    raise exception 'Sin acceso a esa cuenta';
  end if;
  insert into public.uso_ia (cuenta_id, operacion, modelo, costo_usd)
  values (p_cuenta, left(p_operacion, 40), left(p_modelo, 60), greatest(p_costo, 0));
end $$;

revoke all on function public.uso_del_mes(text) from public, anon;
revoke all on function public.registrar_uso(text, text, text, numeric) from public, anon;
grant execute on function public.uso_del_mes(text) to authenticated;
grant execute on function public.registrar_uso(text, text, text, numeric) to authenticated;
