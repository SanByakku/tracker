-- TRACKER XLIV · 013 cardio hecho por sesión · 02/12/2026
--
-- Al final de cada día la app deja marcar qué cardio se ha hecho (cinta,
-- paseo, bici, elíptica, escaleras; uno o varios, «Cinta + Bici»). Va en la
-- sesión (día + microciclo). En la hoja, en la cabecera del microciclo, junto
-- a la fecha: «Cardio: Cinta».
--   · sesiones.cardio y sesiones.actualizada_en (para que el espejo vea el
--     cambio aunque no se toque ninguna serie).
--   · espejo() devuelve además «cardio».
--   · Arreglo: dentro de espejo() el parámetro «desde» se confundía con la
--     columna rutinas.desde (fecha de inicio de la rutina), así que la pasada
--     completa también salía «exacta» y la parcial devolvía casi todo. Ahora
--     se nombra como espejo.desde.

alter table sesiones add column if not exists cardio text
  check (cardio is null or char_length(cardio) between 1 and 60);
alter table sesiones add column if not exists actualizada_en timestamptz;
update sesiones set actualizada_en = creada_en where actualizada_en is null;
alter table sesiones alter column actualizada_en set default now();
drop trigger if exists sesiones_actualizada on sesiones;
create trigger sesiones_actualizada before update on sesiones
  for each row execute function toca_actualizada();

drop function if exists espejo(timestamptz);
create or replace function espejo(desde timestamptz default null)
returns table (perfil text, hoja text, dia text, ciclo int, etiqueta text,
               ejercicio text, ej_orden int, ej_n int, serie int,
               peso text, reps text, rir text, ajuste text, cambiado timestamptz,
               exacto boolean, borrar boolean, cardio text)
language sql stable set search_path = public as $q$
  with b as (                          -- series borradas desde «desde»
    select distinct on (rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id')
           (rg.antes ->> 'sesion_id')::uuid ses, (rg.antes ->> 'serie_prescrita_id')::uuid sp, rg.cuando
      from registro rg
     where espejo.desde is not null and rg.tabla = 'series' and rg.op = 'DELETE' and rg.cuando >= espejo.desde
     order by rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id', rg.cuando desc
  ), sb as (                           -- sesiones borradas desde «desde»
    select (rg.antes ->> 'id')::uuid id, (rg.antes ->> 'dia_id')::uuid dia_id,
           (rg.antes ->> 'ciclo')::int ciclo, rg.cuando
      from registro rg
     where espejo.desde is not null and rg.tabla = 'sesiones' and rg.op = 'DELETE' and rg.cuando >= espejo.desde
  ), filas as (
    -- 1. lo que hay ahora (en la pasada parcial, solo lo cambiado)
    select 2 as o, p.nombre perfil, p.hoja, d.nombre dia, d.orden dorden, s.ciclo, s.etiqueta,
           e.nombre ejercicio, e.orden ej_orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden) ej_n,
           sp.orden serie,
           coalesce(nullif(x.peso_texto, ''), replace(trim(trailing '.' from trim(trailing '0' from x.peso::text)), '.', ',')) peso,
           x.reps, x.rir, x.ajuste, greatest(x.actualizada_en, s.creada_en, s.actualizada_en) cambiado,
           espejo.desde is not null as exacto, false as borrar, s.cardio
      from perfiles p
      join rutinas r  on r.perfil_id = p.id and r.activa
      join dias d     on d.rutina_id = r.id
      join sesiones s on s.dia_id = d.id
      left join series x             on x.sesion_id = s.id
      left join series_prescritas sp on sp.id = x.serie_prescrita_id
      left join ejercicios e         on e.id = sp.ejercicio_id
     where p.hoja is not null
       and (espejo.desde is null or greatest(x.actualizada_en, s.creada_en, s.actualizada_en) >= espejo.desde)
    union all
    -- 2. series borradas (y que no se han vuelto a apuntar)
    select 1, p.nombre, p.hoja, d.nombre, d.orden, coalesce(s.ciclo, sb.ciclo), null,
           e.nombre, e.orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden),
           sp.orden, null, null, null, null, b.cuando, true, true, s.cardio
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
           null, null, null, null, null, null, null, null, sb.cuando, true, true, null::text
      from sb
      join dias d on d.id = sb.dia_id
      join rutinas r on r.id = d.rutina_id and r.activa
      join perfiles p on p.id = r.perfil_id and p.hoja is not null
     where not exists (select 1 from sesiones s where s.dia_id = sb.dia_id and s.ciclo = sb.ciclo)
  )
  select perfil, hoja, dia, ciclo, etiqueta, ejercicio, ej_orden, ej_n, serie,
         peso, reps, rir, ajuste, cambiado, exacto, borrar, cardio
    from filas
   order by perfil, dorden, ciclo, o, ej_orden nulls first, serie;
$q$;

revoke execute on function espejo(timestamptz) from public, anon, authenticated;
grant  execute on function espejo(timestamptz) to service_role;
