-- TRACKER XLIV · 012 espejo: también lo borrado y lo vaciado · 02/12/2026
--
-- Hasta ahora el espejo solo escribía en la hoja lo que la base tenía con
-- valor. Ahora, en las pasadas de cada rato (con «desde»):
--   · una serie cambiada desde entonces se copia EXACTA, con sus vacíos: si
--     en la app borras el ajuste o el RIR, se borra también en la hoja;
--   · una serie borrada desde entonces vacía sus 4 celdas en la hoja;
--   · un microciclo borrado entero vacía también su fecha.
-- Lo borrado sale del registro de cambios (011). La pasada completa de
-- madrugada (sin «desde») sigue sin borrar nada: solo rellena.

drop function if exists espejo(timestamptz);
create or replace function espejo(desde timestamptz default null)
returns table (perfil text, hoja text, dia text, ciclo int, etiqueta text,
               ejercicio text, ej_orden int, ej_n int, serie int,
               peso text, reps text, rir text, ajuste text, cambiado timestamptz,
               exacto boolean, borrar boolean)
language sql stable set search_path = public as $q$
  with b as (                          -- series borradas desde «desde»
    select distinct on (rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id')
           (rg.antes ->> 'sesion_id')::uuid ses, (rg.antes ->> 'serie_prescrita_id')::uuid sp, rg.cuando
      from registro rg
     where desde is not null and rg.tabla = 'series' and rg.op = 'DELETE' and rg.cuando >= desde
     order by rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id', rg.cuando desc
  ), sb as (                           -- sesiones borradas desde «desde»
    select (rg.antes ->> 'id')::uuid id, (rg.antes ->> 'dia_id')::uuid dia_id,
           (rg.antes ->> 'ciclo')::int ciclo, rg.cuando
      from registro rg
     where desde is not null and rg.tabla = 'sesiones' and rg.op = 'DELETE' and rg.cuando >= desde
  ), filas as (
    -- 1. lo que hay ahora (en la pasada parcial, solo lo cambiado)
    select 2 as o, p.nombre perfil, p.hoja, d.nombre dia, d.orden dorden, s.ciclo, s.etiqueta,
           e.nombre ejercicio, e.orden ej_orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden) ej_n,
           sp.orden serie,
           coalesce(nullif(x.peso_texto, ''), replace(trim(trailing '.' from trim(trailing '0' from x.peso::text)), '.', ',')) peso,
           x.reps, x.rir, x.ajuste, greatest(x.actualizada_en, s.creada_en) cambiado,
           desde is not null as exacto, false as borrar
      from perfiles p
      join rutinas r  on r.perfil_id = p.id and r.activa
      join dias d     on d.rutina_id = r.id
      join sesiones s on s.dia_id = d.id
      left join series x             on x.sesion_id = s.id
      left join series_prescritas sp on sp.id = x.serie_prescrita_id
      left join ejercicios e         on e.id = sp.ejercicio_id
     where p.hoja is not null
       and (desde is null or greatest(x.actualizada_en, s.creada_en) >= desde)
    union all
    -- 2. series borradas (y que no se han vuelto a apuntar)
    select 1, p.nombre, p.hoja, d.nombre, d.orden, coalesce(s.ciclo, sb.ciclo), null,
           e.nombre, e.orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden),
           sp.orden, null, null, null, null, b.cuando, true, true
      from b
      join series_prescritas sp on sp.id = b.sp
      join ejercicios e on e.id = sp.ejercicio_id
      join dias d on d.id = e.dia_id
      join rutinas r on r.id = d.rutina_id and r.activa
      join perfiles p on p.id = r.perfil_id and p.hoja is not null
      left join sesiones s on s.id = b.ses
      left join sb on sb.id = b.ses
     where coalesce(s.ciclo, sb.ciclo) is not null
       and not exists (select 1 from series x where x.sesion_id = b.ses and x.serie_prescrita_id = b.sp)
    union all
    -- 3. microciclos borrados enteros: se vacía su fecha (si no se ha vuelto a crear)
    select 0, p.nombre, p.hoja, d.nombre, d.orden, sb.ciclo, null,
           null, null, null, null, null, null, null, null, sb.cuando, true, true
      from sb
      join dias d on d.id = sb.dia_id
      join rutinas r on r.id = d.rutina_id and r.activa
      join perfiles p on p.id = r.perfil_id and p.hoja is not null
     where not exists (select 1 from sesiones s where s.dia_id = sb.dia_id and s.ciclo = sb.ciclo)
  )
  select perfil, hoja, dia, ciclo, etiqueta, ejercicio, ej_orden, ej_n, serie,
         peso, reps, rir, ajuste, cambiado, exacto, borrar
    from filas
   order by perfil, dorden, ciclo, o, ej_orden nulls first, serie;
$q$;

revoke execute on function espejo(timestamptz) from public, anon, authenticated;
grant  execute on function espejo(timestamptz) to service_role;
