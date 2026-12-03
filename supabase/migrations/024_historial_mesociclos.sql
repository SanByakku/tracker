-- TRACKER XLIV · 024 no perder historial al cambiar de mesociclo · 03/12/2026
--
-- Antes: importa_hoja borraba la rutina activa y la rehacía desde la hoja, así que
-- al activar un mesociclo nuevo se perdía en la base todo lo registrado del anterior.
-- Ahora la rutina guarda de qué hoja sale (rutinas.hoja):
--   · misma hoja (espejo cada 15 min, recuperación) o j.modo = 'editar' → se sustituye, como antes;
--   · otra hoja (mesociclo nuevo) → la rutina en curso pasa a archivada (activa = false)
--     con sus sesiones y series, y se crea la nueva.
-- j.hoja y j.modo los manda el script (v38). Sin j.hoja se comporta como antes.

alter table rutinas add column if not exists hoja text;

create or replace function importa_hoja(perfil uuid, j jsonb)
returns jsonb language plpgsql set search_path = public as $q$
declare P uuid := importa_hoja.perfil; rid uuid; did uuid; eid uuid; spid uuid; sid uuid;
        ant uuid; ant_hoja text; hoja_n text := nullif(j->>'hoja', ''); modo text := coalesce(j->>'modo', ''); archivada boolean := false;
        d jsonb; e jsonb; s jsonb; g jsonb; x jsonb; io int := 0; eo int; so int; num text;
        nom text; des date; nser int := 0; nses int := 0;
begin
  if not exists (select 1 from perfiles where id = P) then raise exception 'perfil desconocido'; end if;
  select id, nombre, desde, hoja into ant, nom, des, ant_hoja from rutinas where perfil_id = P and activa;
  -- Mesociclo nuevo (otra hoja y no es una edición): la rutina en curso se archiva con todo
  -- lo registrado. Si es la misma hoja (espejo, recuperación) o una edición, se sustituye.
  if ant is not null and modo <> 'editar' and hoja_n is not null and ant_hoja is not null and hoja_n <> ant_hoja then
    update rutinas set activa = false where id = ant;
    archivada := true;
    nom := coalesce(nullif(j->>'r', ''), 'Mesociclo desde ' || to_char(current_date, 'DD/MM/YYYY'));
    des := coalesce((j->>'desde')::date, current_date);
  else
    nom := coalesce(nullif(j->>'r', ''), nom, 'Rutina');
    des := coalesce((j->>'desde')::date, des);
    delete from rutinas where perfil_id = P and activa;
  end if;
  insert into rutinas (perfil_id, nombre, activa, desde, leyenda, hoja)
  values (P, nom, true, des, case when jsonb_typeof(j->'ley') = 'array' then j->'ley' end, hoja_n)
  returning id into rid;
  for d in select * from jsonb_array_elements(j->'dias') loop
    io := io + 1;
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    values (rid, P, d->>'n', io, coalesce((d->>'d')::int, 0) = 1) returning id into did;
    if coalesce((d->>'d')::int, 0) = 1 then continue; end if;
    create temp table if not exists _ses (ciclo int, id uuid) on commit drop; delete from _ses where true;   -- la API exige WHERE en los DELETE
    for g in select * from jsonb_array_elements(coalesce(d->'ses', '[]')) loop
      insert into sesiones (perfil_id, dia_id, ciclo, fecha, etiqueta, cardio, gimnasio_id, gimnasio_libre)
      values (P, did, (g->>0)::int, (g->>1)::date, g->>3, nullif(g->>4, ''),
        coalesce((select id from gimnasios where perfil_id = P and lower(nombre) = lower(g->>2)),
                 case when g->>2 is null then (select id from gimnasios where perfil_id = P and habitual) end),
        case when g->>2 is not null and not exists (select 1 from gimnasios where perfil_id = P and lower(nombre) = lower(g->>2)) then g->>2 end)
      returning id into sid;
      insert into _ses values ((g->>0)::int, sid); nses := nses + 1;
    end loop;
    eo := 0;
    for e in select * from jsonb_array_elements(d->'ej') loop
      eo := eo + 1;
      insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, enlace)
      values (did, P, eo, e->>'b', e->>'a', e->>'n', e->>'c', e->>'l') returning id into eid;
      so := 0;
      for s in select * from jsonb_array_elements(e->'s') loop
        so := so + 1;
        insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, notas)
        values (eid, P, so, s->>0, s->>1, (s->>2)::int, s->>3) returning id into spid;
        for x in select * from jsonb_array_elements(s->4) loop
          num := replace(btrim(x->>1), ',', '.');
          insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste)
          values ((select id from _ses where ciclo = (x->>0)::int), spid, P, so,
            case when num ~ '^-?\d+(\.\d+)?$' then num::numeric end,
            case when num ~ '^-?\d+(\.\d+)?$' then null else nullif(x->>1, '') end,
            nullif(x->>2, ''), nullif(x->>3, ''), nullif(x->>4, ''));
          nser := nser + 1;
        end loop;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('dias', io, 'sesiones', nses, 'series', nser, 'archivada', archivada);
end;
$q$;

revoke execute on function importa_hoja(uuid, jsonb) from public, anon, authenticated;
grant  execute on function importa_hoja(uuid, jsonb) to service_role;
