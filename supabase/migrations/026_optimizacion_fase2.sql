-- TRACKER XLIV · 026 optimización (fases 2 y 4) · 03/12/2026
-- 1) Las importaciones de hoja (importa_hoja) no llenan el registro de cambios:
--    borran y rehacen cientos de filas que el espejo no necesita.
-- 2) El registro se purga solo: lo de más de 30 días se borra de vez en cuando.
-- 3) serie_desde_hoja: cuando un móvil sin sesión en la base escribe en la hoja,
--    el script pasa a la base solo esa serie (o ese cardio), en vez de reimportar
--    la hoja entera. Así la base manda y la hoja queda de lectura.

-- 1 y 2
create or replace function anota_cambio()
returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb; a jsonb; pid uuid;
begin
  if current_setting('tracker.importando', true) = 'si' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then a := to_jsonb(old); v := null;
  elsif tg_op = 'UPDATE' then
    a := to_jsonb(old); v := to_jsonb(new);
    if a - 'actualizada_en' = v - 'actualizada_en' then return new; end if;
  else a := null; v := to_jsonb(new); end if;
  pid := nullif(coalesce(v, a) ->> 'perfil_id', '')::uuid;
  if tg_table_name = 'perfiles' then pid := nullif(coalesce(v, a) ->> 'id', '')::uuid; end if;
  insert into registro (tabla, op, fila, perfil_id, antes, despues)
  values (tg_table_name, tg_op, nullif(coalesce(v, a) ->> 'id', '')::uuid, pid, a, v);
  if random() < 0.01 then delete from registro where cuando < now() - interval '30 days'; end if;
  return coalesce(new, old);
end;
$$;

do $$
declare d text := pg_get_functiondef('importa_hoja(uuid, jsonb)'::regprocedure);
begin
  if position('tracker.importando' in d) = 0 then
    d := replace(d, E'begin\n  if not exists (select 1 from perfiles where id = P)',
                    E'begin\n  perform set_config(''tracker.importando'', ''si'', true);\n  if not exists (select 1 from perfiles where id = P)');
    if position('tracker.importando' in d) = 0 then raise exception 'importa_hoja: no encuentro dónde marcar la importación'; end if;
    execute d;
  end if;
end $$;

create index if not exists registro_tabla_cuando on registro (tabla, cuando);
delete from registro r where r.tabla in ('ejercicios', 'series_prescritas', 'dias', 'rutinas')
  and r.op in ('INSERT', 'DELETE');   -- restos de reimportaciones: el espejo no los usa

-- 3
-- j: { dia, ciclo, ej, ej_n, serie, v: [peso, reps, rir, ajuste], borrar,
--      etiqueta, fecha (aaaa-mm-dd), gim, cardio }
-- En v, null o '' = no tocar ese valor (como el script con la hoja).
create or replace function serie_desde_hoja(perfil uuid, j jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare P uuid := serie_desde_hoja.perfil; did uuid; eid uuid; spid uuid; sid uuid; gid uuid; xid uuid;
        cic int := (j->>'ciclo')::int; v jsonb := j->'v'; num text; hay boolean;
begin
  select d.id into did from dias d join rutinas r on r.id = d.rutina_id and r.activa
   where r.perfil_id = P and lower(d.nombre) = lower(j->>'dia') limit 1;
  if did is null then raise exception 'no existe el día % en la base', j->>'dia'; end if;
  if cic is null then raise exception 'falta el microciclo'; end if;

  select id into sid from sesiones where dia_id = did and ciclo = cic;
  if sid is null then
    if coalesce((j->>'borrar')::boolean, false) then return jsonb_build_object('ok', true, 'nada', true); end if;
    gid := (select id from gimnasios where perfil_id = P and lower(nombre) = lower(nullif(j->>'gim', '')));
    insert into sesiones (perfil_id, dia_id, ciclo, fecha, etiqueta, cardio, gimnasio_id, gimnasio_libre)
    values (P, did, cic, nullif(j->>'fecha', '')::date, nullif(j->>'etiqueta', ''), nullif(j->>'cardio', ''),
            coalesce(gid, case when nullif(j->>'gim', '') is null then (select id from gimnasios where perfil_id = P and habitual limit 1) end),
            case when gid is null then nullif(j->>'gim', '') end)
    returning id into sid;
  else
    update sesiones set
      etiqueta = coalesce(nullif(j->>'etiqueta', ''), etiqueta),
      fecha    = coalesce(nullif(j->>'fecha', '')::date, fecha),
      cardio   = case when j ? 'cardio' then nullif(j->>'cardio', '') else cardio end
     where id = sid;
  end if;

  if nullif(j->>'ej', '') is null then return jsonb_build_object('ok', true, 'sesion', sid); end if;

  select id into eid from ejercicios where dia_id = did and lower(nombre) = lower(j->>'ej')
   order by orden offset greatest(coalesce((j->>'ej_n')::int, 1) - 1, 0) limit 1;
  select id into spid from series_prescritas where ejercicio_id = eid and orden = (j->>'serie')::int;
  if spid is null then raise exception 'no encuentro % serie % en la base', j->>'ej', j->>'serie'; end if;

  select id into xid from series where sesion_id = sid and serie_prescrita_id = spid;
  if coalesce((j->>'borrar')::boolean, false) then
    delete from series where id = xid;
    return jsonb_build_object('ok', true, 'borrada', xid is not null);
  end if;

  hay := exists (select 1 from jsonb_array_elements_text(coalesce(v, '[]')) t where btrim(t) <> '');
  if not hay then return jsonb_build_object('ok', true, 'nada', true); end if;
  num := replace(btrim(coalesce(v->>0, '')), ',', '.');
  if xid is null then
    insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste)
    values (sid, spid, P, (j->>'serie')::int,
            case when num ~ '^-?\d+(\.\d+)?$' then num::numeric end,
            case when num ~ '^-?\d+(\.\d+)?$' then null else nullif(v->>0, '') end,
            nullif(v->>1, ''), nullif(v->>2, ''), nullif(v->>3, ''))
    returning id into xid;
  else
    update series set
      peso       = case when num = '' then peso when num ~ '^-?\d+(\.\d+)?$' then num::numeric else null end,
      peso_texto = case when num = '' then peso_texto when num ~ '^-?\d+(\.\d+)?$' then null else v->>0 end,
      reps   = coalesce(nullif(v->>1, ''), reps),
      rir    = coalesce(nullif(v->>2, ''), rir),
      ajuste = coalesce(nullif(v->>3, ''), ajuste)
     where id = xid;
  end if;
  return jsonb_build_object('ok', true, 'serie', xid);
end;
$$;
revoke execute on function serie_desde_hoja(uuid, jsonb) from public, anon, authenticated;
