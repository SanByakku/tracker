/* 020 — Dietas hechas en el gestor
   -------------------------------------------------------------
   El editor nuevo guarda la dieta en la base (alimento_id + cantidad), no en
   la hoja. Cada guardado crea una dieta NUEVA y jubila la anterior (igual que
   importa_dieta): es la base de las «versiones».
   · comidas: objetivo de la comida y candado.
   · dietas.origen: 'hoja' (importada) o 'gestor' (hecha en el editor).
   · guarda_dieta(perfil, j): solo el gestor.
   Solo añade: no cambia ni borra datos. */

alter table comidas add column if not exists obj_kcal  numeric;
alter table comidas add column if not exists obj_prot  numeric;
alter table comidas add column if not exists obj_hc    numeric;
alter table comidas add column if not exists obj_grasa numeric;
alter table comidas add column if not exists bloqueada boolean not null default false;
alter table dietas  add column if not exists origen    text not null default 'hoja';
alter table dietas  add column if not exists creada_en timestamptz not null default now();

create or replace function guarda_dieta(perfil uuid, j jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; n_co int := 0; n_it int := 0;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = perfil) then raise exception 'ese perfil no existe'; end if;
  update dietas set activa = false where perfil_id = perfil and activa;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen)
  values (perfil, current_date, true, nullif(j ->> 'notas', ''), 'gestor') returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_kcal, obj_prot, obj_hc, obj_grasa, bloqueada)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_kcal')::numeric, (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    n_co := n_co + 1;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, perfil, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric,
              coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia,
              coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('dieta', d_id, 'comidas', n_co, 'items', n_it);
end $f$;
revoke execute on function guarda_dieta(uuid, jsonb) from public, anon;
grant execute on function guarda_dieta(uuid, jsonb) to authenticated;
