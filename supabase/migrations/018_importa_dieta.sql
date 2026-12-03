/* 018 — Importar la dieta de la hoja a la base
   -------------------------------------------------------------
   La hoja sigue mandando: se edita allí y un botón la vuelca aquí.

   Cada importación crea una dieta NUEVA y jubila la anterior en vez de
   borrarla. Así lo que ya habías comido (consumo → items) sigue apuntando a
   líneas que existen, y «dia_dieta.dieta_id» recuerda con qué versión del
   plan se registró cada día. Los alimentos sí se actualizan en su sitio,
   porque son los mismos de siempre y nadie quiere duplicados.

   Forma de «j»:
   { "notas": "{\"sup\":[…],\"mensual\":[…]}",
     "alimentos": [ {nombre, marca, por, kcal, hc, prot, grasa, alias:[…]} ],
     "comidas":   [ {orden, nombre, hora,
                     items:[ {grupo, orden, tipo_dia, texto, etiqueta,
                              cantidad, unidad, alimento, nota} ] } ] } */

create unique index if not exists alimentos_perfil_nombre on alimentos (perfil_id, nombre);

create or replace function importa_dieta(perfil uuid, j jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  d_id uuid; c jsonb; it jsonb; c_id uuid; a jsonb;
  n_al int := 0; n_co int := 0; n_it int := 0; sin_al int := 0; aid uuid;
begin
  if perfil is null then raise exception 'falta el perfil'; end if;
  if not exists (select 1 from perfiles where id = perfil) then
    raise exception 'ese perfil no existe';
  end if;

  -- 1) Alimentos: se actualizan en sitio; nunca se borran.
  for a in select * from jsonb_array_elements(coalesce(j -> 'alimentos', '[]'::jsonb)) loop
    insert into alimentos (perfil_id, nombre, marca, por, kcal, hc, prot, grasa, alias, fuente, confirmado)
    values (perfil, a ->> 'nombre', nullif(a ->> 'marca', ''), coalesce(nullif(a ->> 'por', ''), '100g'),
            (a ->> 'kcal')::numeric, (a ->> 'hc')::numeric, (a ->> 'prot')::numeric, (a ->> 'grasa')::numeric,
            case when a ? 'alias' then array(select jsonb_array_elements_text(a -> 'alias')) else null end,
            'hoja', true)
    on conflict (perfil_id, nombre) do update set
      marca = excluded.marca, por = excluded.por, kcal = excluded.kcal, hc = excluded.hc,
      prot = excluded.prot, grasa = excluded.grasa, alias = excluded.alias,
      fuente = 'hoja', confirmado = true;
    n_al := n_al + 1;
  end loop;

  -- 2) La dieta nueva; la de antes se queda, jubilada.
  update dietas set activa = false where perfil_id = perfil and activa;
  insert into dietas (perfil_id, vigente_desde, activa, notas)
  values (perfil, current_date, true, nullif(j ->> 'notas', ''))
  returning id into d_id;

  -- 3) Comidas y sus líneas.
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''))
    returning id into c_id;
    n_co := n_co + 1;

    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      aid := null;
      if nullif(it ->> 'alimento', '') is not null then
        select id into aid from alimentos
         where nombre = it ->> 'alimento' and (perfil_id = perfil or perfil_id is null)
         order by (perfil_id is null) limit 1;        -- el suyo antes que el del catálogo
        if aid is null then sin_al := sin_al + 1; end if;
      end if;
      insert into items (comida_id, perfil_id, alimento_id, texto, cantidad, unidad,
                         tipo_dia, grupo, orden, nota, etiqueta)
      values (c_id, perfil, aid, nullif(it ->> 'texto', ''),
              (it ->> 'cantidad')::numeric, coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia,
              coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0),
              nullif(it ->> 'nota', ''), nullif(it ->> 'etiqueta', ''));
      n_it := n_it + 1;
    end loop;
  end loop;

  return jsonb_build_object('ok', true, 'dieta', d_id, 'alimentos', n_al,
                            'comidas', n_co, 'items', n_it, 'sin_alimento', sin_al);
end $function$;

revoke all on function importa_dieta(uuid, jsonb) from public, anon, authenticated;
grant execute on function importa_dieta(uuid, jsonb) to service_role;
