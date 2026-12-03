-- 033: la dieta de la base guarda también la suplementación y la compra mensual
-- (lo que en la hoja eran las filas @sup y @mensual), y el catálogo tiene los
-- suplementos. Al guardar desde el editor sin «extra», se conserva el de la dieta
-- anterior. Solo añade: no borra nada.
alter table dietas add column if not exists extra jsonb;

insert into alimentos (perfil_id, nombre, por, kcal, hc, prot, grasa, grupo, alias, fuente, confirmado)
select null, x.nombre, x.por, x.kcal, x.hc, x.prot, x.grasa, 'otro', x.alias, 'referencia', true
from (values
  ('Omega 3', '100 g', 900, 0, 0, 100, array['omega 3','omega-3']),
  ('Multivitamínico', 'unidad', 0, 0, 0, 0, array['multivitamínico','multivitaminico']),
  ('Glutamina', '100 g', 400, 0, 100, 0, array['glutamina']),
  ('Jengibre', '100 g', 0, 0, 0, 0, array['jengibre']),
  ('Curcumina', '100 g', 0, 0, 0, 0, array['curcumina']),
  ('Agua', '100 ml', 0, 0, 0, 0, array['agua']),
  ('Creatina', '100 g', 0, 0, 0, 0, array['creatina']),
  ('Aminoácidos esenciales (EAA)', '100 g', 400, 0, 100, 0, array['aminoácidos esenciales','eaa']),
  ('MAP', '100 g', 400, 0, 100, 0, array['map']),
  ('Ciclodextrina', '100 g', 388, 97, 0, 0, array['ciclodextrina']),
  ('Sodio', '100 g', 0, 0, 0, 0, array['sodio','sal']),
  ('Potasio', '100 g', 0, 0, 0, 0, array['potasio']),
  ('Magnesio', '100 g', 0, 0, 0, 0, array['magnesio'])
) x(nombre, por, kcal, hc, prot, grasa, alias)
where not exists (select 1 from alimentos a where a.perfil_id is null and lower(a.nombre) = lower(x.nombre));

create or replace function public.guarda_dieta(perfil uuid, j jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; n_co int := 0; n_it int := 0;
        desde date := coalesce(nullif(j ->> 'desde', '')::date, current_date); futura boolean; ex jsonb;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = perfil) then raise exception 'ese perfil no existe'; end if;
  if desde < current_date then desde := current_date; end if;
  futura := desde > current_date;
  ex := case when jsonb_typeof(j -> 'extra') = 'object' then j -> 'extra'
             else (select extra from dietas where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and extra is not null
                   order by creada_en desc limit 1) end;
  if futura then
    update dietas set origen = 'anulada' where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and not activa and vigente_desde > current_date;
  else
    update dietas set activa = false where perfil_id = perfil and activa;
  end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, cambios, extra)
  values (perfil, desde, not futura, nullif(j ->> 'notas', ''), 'gestor', nullif(left(coalesce(j ->> 'cambios', ''), 2000), ''), ex) returning id into d_id;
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
  return jsonb_build_object('dieta', d_id, 'comidas', n_co, 'items', n_it, 'desde', desde, 'programada', futura);
end $function$;
