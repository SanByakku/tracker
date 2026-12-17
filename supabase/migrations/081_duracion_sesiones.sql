-- 081 · Duración de las sesiones: de la primera a la última serie registrada.
-- Solo lee. Corre con los permisos de quien llama (security invoker), así que
-- cada uno ve las suyas y el gestor las de sus asesorados, por las reglas de cada tabla.
create or replace function public.duracion_sesiones(p_perfil uuid, p_n integer default 40)
returns table(sesion_id uuid, dia text, ciclo integer, fecha date, minutos integer, series integer)
language sql stable security invoker set search_path = public as $$
  select s.id, d.nombre, s.ciclo, s.fecha,
         case when count(x.id) >= 2 then round(extract(epoch from (max(x.registrada_en) - min(x.registrada_en))) / 60)::int end,
         count(x.id)::int
    from sesiones s
    join dias d on d.id = s.dia_id
    join series x on x.sesion_id = s.id
   where s.perfil_id = p_perfil
   group by s.id, d.nombre, s.ciclo, s.fecha
   order by max(x.registrada_en) desc
   limit greatest(1, least(coalesce(p_n, 40), 200));
$$;
revoke execute on function public.duracion_sesiones(uuid, integer) from public, anon;
grant execute on function public.duracion_sesiones(uuid, integer) to authenticated, service_role;
