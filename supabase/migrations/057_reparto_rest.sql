-- 057 · Reparto por comida propio para el día Rest (11/12/2026)
-- Hasta ahora cada comida tenía un solo reparto (% del día de P, HC y G) para
-- Entreno y Rest. Con un día Rest distinto (hidratos en otra comida, grasa en
-- otras) no hay forma de que cuadren los dos. Ahora el Rest puede tener el suyo:
-- obj_*_r. Si está vacío, el Rest usa el de Entreno, como antes.
alter table public.comidas add column if not exists obj_prot_r numeric;
alter table public.comidas add column if not exists obj_hc_r numeric;
alter table public.comidas add column if not exists obj_grasa_r numeric;

create or replace function public.guarda_dieta(perfil uuid, j jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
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
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_kcal, obj_prot, obj_hc, obj_grasa, obj_prot_r, obj_hc_r, obj_grasa_r, bloqueada)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_kcal')::numeric, (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            (c ->> 'obj_prot_r')::numeric, (c ->> 'obj_hc_r')::numeric, (c ->> 'obj_grasa_r')::numeric,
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

create or replace function public.guarda_plantilla(tipo_ text, nombre_ text, j jsonb, kcal jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; yo uuid := mi_perfil(); n_it int := 0;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if tipo_ not in ('plantilla','comida') then raise exception 'tipo no válido'; end if;
  if coalesce(trim(nombre_),'') = '' then raise exception 'falta el nombre'; end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, tipo, nombre, kcal_origen)
  values (yo, current_date, false, nullif(j ->> 'notas', ''), 'gestor', tipo_, trim(nombre_), kcal) returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_prot, obj_hc, obj_grasa, obj_prot_r, obj_hc_r, obj_grasa_r, bloqueada)
    values (d_id, yo, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            (c ->> 'obj_prot_r')::numeric, (c ->> 'obj_hc_r')::numeric, (c ->> 'obj_grasa_r')::numeric,
            coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, yo, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric, coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia, coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('id', d_id, 'items', n_it);
end $function$;
