-- TRACKER XLIV · 010 espejo base → hoja · 02/12/2026
--
-- El script de Google copia en la hoja de cada persona lo que está en la
-- base, para que RESUMEN y GRÁFICAS sigan funcionando y haya copia diaria.
-- Lo llama con la clave secreta del proyecto (guardada en las propiedades
-- del script, nunca en el repositorio): solo service_role puede ejecutarlo.
--
-- ej_n: qué aparición es de ese nombre dentro del día (1 = la primera).
-- Una fila por serie registrada de la rutina activa de cada perfil con hoja,
-- más una fila por sesión con etiqueta aunque no tenga series (fecha puesta
-- antes de empezar).

drop function if exists espejo(timestamptz);
create or replace function espejo(desde timestamptz default null)
returns table (perfil text, hoja text, dia text, ciclo int, etiqueta text,
               ejercicio text, ej_orden int, ej_n int, serie int,
               peso text, reps text, rir text, ajuste text, cambiado timestamptz)
language sql stable set search_path = public as $q$
  select p.nombre, p.hoja, d.nombre, s.ciclo, s.etiqueta,
         e.nombre, e.orden,
         (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden),
         sp.orden,
         coalesce(nullif(x.peso_texto, ''), replace(trim(trailing '.' from trim(trailing '0' from x.peso::text)), '.', ',')),
         x.reps, x.rir, x.ajuste, greatest(x.actualizada_en, s.creada_en)
    from perfiles p
    join rutinas r  on r.perfil_id = p.id and r.activa
    join dias d     on d.rutina_id = r.id
    join sesiones s on s.dia_id = d.id
    left join series x            on x.sesion_id = s.id
    left join series_prescritas sp on sp.id = x.serie_prescrita_id
    left join ejercicios e        on e.id = sp.ejercicio_id
   where p.hoja is not null
     and (desde is null or greatest(x.actualizada_en, s.creada_en) >= desde)
   order by p.nombre, d.orden, s.ciclo, e.orden nulls first, sp.orden;
$q$;

revoke execute on function espejo(timestamptz) from public, anon, authenticated;
grant  execute on function espejo(timestamptz) to service_role;
