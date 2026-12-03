-- TRACKER XLIV · 029 derecho de acceso y de supresión · 03/12/2026
-- exporta_perfil: todos los datos de una persona en un JSON (para dárselos).
-- borra_perfil: borra a la persona y todo lo suyo de la base. Solo el gestor, nunca a sí mismo,
-- y con el nombre escrito como confirmación. No se puede deshacer.

create or replace function exporta_perfil(perfil uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare P uuid := exporta_perfil.perfil; out jsonb; r jsonb; t text;
begin
  if not es_gestor() and P is distinct from mi_perfil() then raise exception 'solo el gestor o la propia persona'; end if;
  if not exists (select 1 from perfiles where id = P) then raise exception 'perfil desconocido'; end if;
  out := jsonb_build_object('exportado_en', now(), 'perfil', (select to_jsonb(x) from perfiles x where x.id = P));
  foreach t in array array['ficha','consentimientos','medidas','objetivos','calculos','gimnasios','rutinas','dias','ejercicios',
                           'series_prescritas','sesiones','series','dietas','comidas','items','dia_dieta','consumo','alimentos','registro'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %I x where x.perfil_id = $1', t) into r using P;
    out := out || jsonb_build_object(t, r);
  end loop;
  return out;
end;
$$;

create or replace function borra_perfil(perfil uuid, nombre_confirma text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare P uuid := borra_perfil.perfil; nom text; n int;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if P = mi_perfil() then raise exception 'no puedes borrar tu propio perfil'; end if;
  select nombre into nom from perfiles where id = P;
  if nom is null then raise exception 'perfil desconocido'; end if;
  if lower(btrim(coalesce(nombre_confirma, ''))) <> lower(btrim(nom)) then raise exception 'el nombre no coincide'; end if;
  -- lo que no se borra solo con el perfil
  delete from consumo where perfil_id = P;
  delete from dia_dieta where perfil_id = P;
  delete from medidas where perfil_id = P;
  delete from objetivos where perfil_id = P;
  delete from perfiles where id = P;          -- el resto cae en cascada
  delete from registro where perfil_id = P;   -- y su historial de cambios
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'nombre', nom);
end;
$$;
revoke execute on function exporta_perfil(uuid) from public, anon;
revoke execute on function borra_perfil(uuid, text) from public, anon;
grant execute on function exporta_perfil(uuid) to authenticated;
grant execute on function borra_perfil(uuid, text) to authenticated;
