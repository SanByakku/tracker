-- 087 · Ejercicios con gomas: nuevo tipo de ejercicio «goma» (solo se marca hecho y el color de la goma).
-- Amplía los tipos permitidos; no borra ni cambia datos.
alter table public.ejercicios drop constraint ejercicios_modo_valido;
alter table public.ejercicios add constraint ejercicios_modo_valido check (modo in ('fuerza','cardio','estacion','goma'));
CREATE OR REPLACE FUNCTION public.guarda_rutina(p_rutina uuid, p_dias jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_perfil uuid; d jsonb; e jsonb; s jsonb; di int := 0; ei int; si int;
  v_dia uuid; v_ej uuid; v_modo text;
  dias_ok uuid[] := '{}'; ejs_ok uuid[] := '{}'; sps_ok uuid[] := '{}'; ejs_ret uuid[] := '{}'; v_r uuid;
  n_ins int := 0; n_upd int := 0; n_del int := 0;
begin
  select perfil_id into v_perfil from rutinas where id = p_rutina;
  if v_perfil is null then raise exception 'rutina desconocida'; end if;
  if not (v_perfil = mi_perfil() or es_gestor()) then raise exception 'sin permiso'; end if;
  if jsonb_typeof(p_dias) <> 'array' or jsonb_array_length(p_dias) = 0 then raise exception 'la rutina necesita al menos un día'; end if;
  if exists (select 1 from rutinas where id = p_rutina and not es_plantilla) and not tiene_modulo(v_perfil, 'entreno') then
    raise exception 'esta persona no tiene el servicio de entreno';
  end if;
  for d in select * from jsonb_array_elements(p_dias) loop
    if d->>'id' is not null then dias_ok := dias_ok || (d->>'id')::uuid; end if;
    for e in select * from jsonb_array_elements(coalesce(d->'ejercicios','[]')) loop
      if e->>'id' is not null then ejs_ok := ejs_ok || (e->>'id')::uuid; end if;
      v_modo := coalesce(nullif(e->>'modo',''), 'fuerza');
      if v_modo not in ('fuerza','cardio','estacion','goma') then raise exception 'tipo de ejercicio desconocido'; end if;
      if v_modo in ('cardio','estacion') and exists (select 1 from rutinas where id = p_rutina and not es_plantilla)
         and not tiene_modulo(v_perfil, 'entreno_hyrox') then
        raise exception 'carrera y estaciones solo para quien tiene Hyrox (%)', trim(e->>'nombre');
      end if;
      for s in select * from jsonb_array_elements(coalesce(e->'series','[]')) loop
        if s->>'id' is not null then sps_ok := sps_ok || (s->>'id')::uuid; end if;
      end loop;
    end loop;
  end loop;
  if exists (select 1 from dias x where x.rutina_id = p_rutina and not x.id = any(dias_ok)
             and exists (select 1 from sesiones z where z.dia_id = x.id)) then
    raise exception 'no se puede quitar un día que ya tiene entrenos apuntados';
  end if;
  select coalesce(array_agg(x.id), '{}') into ejs_ret from ejercicios x join dias y on y.id = x.dia_id
   where y.rutina_id = p_rutina and not x.retirado and not x.id = any(ejs_ok)
     and exists (select 1 from series_prescritas p join series z on z.serie_prescrita_id = p.id where p.ejercicio_id = x.id);
  if exists (select 1 from series_prescritas p join ejercicios x on x.id = p.ejercicio_id join dias y on y.id = x.dia_id
             where y.rutina_id = p_rutina and not x.retirado and not x.id = any(ejs_ret)
               and not p.id = any(sps_ok) and exists (select 1 from series z where z.serie_prescrita_id = p.id)) then
    raise exception 'no se puede quitar una serie que ya está apuntada';
  end if;
  foreach v_r in array ejs_ret loop
    update ejercicios x set retirado = true,
      orden = 100001 + (select count(*) from ejercicios z where z.dia_id = x.dia_id and z.retirado)
     where x.id = v_r;
    n_del := n_del + 1;
  end loop;
  with q as (delete from series_prescritas p using ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina and not x.retirado and not p.id = any(sps_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from ejercicios x using dias y where y.id = x.dia_id and y.rutina_id = p_rutina and not x.retirado and not x.id = any(ejs_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from dias x where x.rutina_id = p_rutina and not x.id = any(dias_ok) returning 1) select n_del + count(*) into n_del from q;
  update dias set orden = -1000 - orden where rutina_id = p_rutina;
  update ejercicios x set orden = -1000 - x.orden from dias y where y.id = x.dia_id and y.rutina_id = p_rutina and not x.retirado;
  update series_prescritas p set orden = -1000 - p.orden from ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina and not x.retirado;
  for d in select * from jsonb_array_elements(p_dias) loop
    di := di + 1;
    if d->>'id' is null then
      insert into dias(rutina_id, perfil_id, nombre, orden, es_descanso)
      values (p_rutina, v_perfil, coalesce(nullif(trim(d->>'nombre'),''),'DÍA '||di), di, coalesce((d->>'es_descanso')::boolean,false)) returning id into v_dia;
      n_ins := n_ins + 1;
    else
      v_dia := (d->>'id')::uuid;
      update dias set nombre = coalesce(nullif(trim(d->>'nombre'),''), nombre), orden = di,
        es_descanso = coalesce((d->>'es_descanso')::boolean, es_descanso)
      where id = v_dia and rutina_id = p_rutina;
      if not found then raise exception 'día ajeno a la rutina'; end if;
      n_upd := n_upd + 1;
    end if;
    ei := 0;
    for e in select * from jsonb_array_elements(coalesce(d->'ejercicios','[]')) loop
      ei := ei + 1;
      if coalesce(trim(e->>'nombre'),'') = '' then raise exception 'falta el nombre de un ejercicio'; end if;
      if e->>'id' is null then
        insert into ejercicios(dia_id, perfil_id, orden, bloque, nombre, config, aviso, enlace, modo, nota_bloque)
        values (v_dia, v_perfil, ei, nullif(e->>'bloque',''), trim(e->>'nombre'), '', nullif(e->>'aviso',''), nullif(e->>'enlace',''),
                coalesce(nullif(e->>'modo',''), 'fuerza'), nullif(e->>'nota_bloque',''))
        returning id into v_ej;
        n_ins := n_ins + 1;
      else
        v_ej := (e->>'id')::uuid;
        update ejercicios set dia_id = v_dia, orden = ei, bloque = nullif(e->>'bloque',''), nombre = trim(e->>'nombre'),
          aviso = nullif(e->>'aviso',''), enlace = coalesce(nullif(e->>'enlace',''), enlace),
          modo = case when e ? 'modo' then coalesce(nullif(e->>'modo',''), 'fuerza') else modo end,
          nota_bloque = case when e ? 'nota_bloque' then nullif(e->>'nota_bloque','') else nota_bloque end,
          retirado = false
        where id = v_ej and dia_id in (select id from dias where rutina_id = p_rutina);
        if not found then raise exception 'ejercicio ajeno a la rutina'; end if;
        n_upd := n_upd + 1;
      end if;
      si := 0;
      for s in select * from jsonb_array_elements(coalesce(e->'series','[]')) loop
        si := si + 1;
        if s->>'id' is null then
          insert into series_prescritas(ejercicio_id, perfil_id, orden, reps, rir, descanso, notas, distancia, tiempo, pulso, esfuerzo, peso)
          values (v_ej, v_perfil, si, nullif(s->>'reps',''), nullif(s->>'rir',''), nullif(s->>'descanso','')::int, nullif(s->>'notas',''),
                  nullif(s->>'distancia','')::numeric, nullif(s->>'tiempo','')::numeric, nullif(s->>'pulso','')::int, nullif(s->>'esfuerzo','')::numeric, nullif(s->>'peso','')::numeric);
          n_ins := n_ins + 1;
        else
          update series_prescritas set ejercicio_id = v_ej, orden = si, reps = nullif(s->>'reps',''), rir = nullif(s->>'rir',''),
            descanso = nullif(s->>'descanso','')::int, notas = nullif(s->>'notas',''),
            distancia = case when s ? 'distancia' then nullif(s->>'distancia','')::numeric else distancia end,
            tiempo    = case when s ? 'tiempo'    then nullif(s->>'tiempo','')::numeric    else tiempo end,
            pulso     = case when s ? 'pulso'     then nullif(s->>'pulso','')::int         else pulso end,
            esfuerzo  = case when s ? 'esfuerzo'  then nullif(s->>'esfuerzo','')::numeric  else esfuerzo end,
            peso      = case when s ? 'peso'      then nullif(s->>'peso','')::numeric      else peso end
          where id = (s->>'id')::uuid and ejercicio_id in (select x.id from ejercicios x join dias y on y.id = x.dia_id where y.rutina_id = p_rutina);
          if not found then raise exception 'serie ajena a la rutina'; end if;
          n_upd := n_upd + 1;
        end if;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'nuevos', n_ins, 'cambiados', n_upd, 'quitados', n_del);
end $function$;
