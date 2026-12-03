/* 021 — Plantillas de dieta y comidas guardadas
   Viven en «dietas» con tipo 'plantilla' o 'comida', a nombre del gestor y
   nunca activas. guarda_plantilla() solo la puede usar el gestor. */
alter table dietas add column if not exists tipo text not null default 'dieta' check (tipo in ('dieta','plantilla','comida'));
alter table dietas add column if not exists nombre text;
alter table dietas add column if not exists kcal_origen jsonb;

create or replace function guarda_plantilla(tipo_ text, nombre_ text, j jsonb, kcal jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; yo uuid := mi_perfil(); n_it int := 0;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if tipo_ not in ('plantilla','comida') then raise exception 'tipo no válido'; end if;
  if coalesce(trim(nombre_),'') = '' then raise exception 'falta el nombre'; end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, tipo, nombre, kcal_origen)
  values (yo, current_date, false, nullif(j ->> 'notas', ''), 'gestor', tipo_, trim(nombre_), kcal) returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_prot, obj_hc, obj_grasa, bloqueada)
    values (d_id, yo, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric, coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, yo, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric, coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia, coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('id', d_id, 'items', n_it);
end $f$;
revoke execute on function guarda_plantilla(text, text, jsonb, jsonb) from public, anon;
grant execute on function guarda_plantilla(text, text, jsonb, jsonb) to authenticated;
