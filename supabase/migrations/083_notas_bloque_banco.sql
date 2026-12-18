-- 18/12/2026 · Notas de bloque y banco de anotaciones del editor de rutinas.
-- Solo añade: una columna, una tabla, y las tres funciones que crean o copian
-- ejercicios pasan también la nota del bloque.

alter table public.ejercicios add column if not exists nota_bloque text;

create table if not exists public.notas_banco (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default mi_perfil() references public.perfiles(id) on delete cascade,
  texto text not null check (char_length(trim(texto)) between 1 and 120),
  creado_en timestamptz not null default now(),
  unique (perfil_id, texto)
);
alter table public.notas_banco enable row level security;
drop policy if exists notas_banco_gestor on public.notas_banco;
create policy notas_banco_gestor on public.notas_banco for all to authenticated
  using (es_gestor() and perfil_id = mi_perfil())
  with check (es_gestor() and perfil_id = mi_perfil());
revoke all on public.notas_banco from anon, public;
grant select, insert, delete on public.notas_banco to authenticated;

CREATE OR REPLACE FUNCTION public.guarda_rutina(p_rutina uuid, p_dias jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_perfil uuid; d jsonb; e jsonb; s jsonb; di int := 0; ei int; si int;
  v_dia uuid; v_ej uuid; v_modo text;
  dias_ok uuid[] := '{}'; ejs_ok uuid[] := '{}'; sps_ok uuid[] := '{}';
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
      if v_modo not in ('fuerza','cardio','estacion') then raise exception 'tipo de ejercicio desconocido'; end if;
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
  if exists (select 1 from ejercicios x join dias y on y.id = x.dia_id where y.rutina_id = p_rutina and not x.id = any(ejs_ok)
             and exists (select 1 from series_prescritas p join series z on z.serie_prescrita_id = p.id where p.ejercicio_id = x.id)) then
    raise exception 'no se puede quitar un ejercicio que ya tiene series apuntadas';
  end if;
  if exists (select 1 from series_prescritas p join ejercicios x on x.id = p.ejercicio_id join dias y on y.id = x.dia_id
             where y.rutina_id = p_rutina and not p.id = any(sps_ok) and exists (select 1 from series z where z.serie_prescrita_id = p.id)) then
    raise exception 'no se puede quitar una serie que ya está apuntada';
  end if;
  with q as (delete from series_prescritas p using ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina and not p.id = any(sps_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from ejercicios x using dias y where y.id = x.dia_id and y.rutina_id = p_rutina and not x.id = any(ejs_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from dias x where x.rutina_id = p_rutina and not x.id = any(dias_ok) returning 1) select n_del + count(*) into n_del from q;
  update dias set orden = -1000 - orden where rutina_id = p_rutina;
  update ejercicios x set orden = -1000 - x.orden from dias y where y.id = x.dia_id and y.rutina_id = p_rutina;
  update series_prescritas p set orden = -1000 - p.orden from ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina;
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
          nota_bloque = case when e ? 'nota_bloque' then nullif(e->>'nota_bloque','') else nota_bloque end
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
end $function$
;

CREATE OR REPLACE FUNCTION public.plantilla_rutina(p_rutina uuid, p_nombre text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_perfil uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'la plantilla necesita un nombre'; end if;
  select perfil_id into v_perfil from rutinas where id = p_rutina;
  if v_perfil is null then raise exception 'esa rutina ya no esta'; end if;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, plantilla_nom, desde, notas, leyenda)
  select perfil_id, nombre, false, true, trim(p_nombre), current_date, notas, leyenda from rutinas where id = p_rutina
  returning id into v_id;
  with nd as (
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    select v_id, v_perfil, d.nombre, d.orden, d.es_descanso from dias d where d.rutina_id = p_rutina
    returning id, orden),
  ne as (
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo, nota_bloque)
    select nd.id, v_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo, e.nota_bloque
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_rutina
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, v_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_rutina;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.rutina_borrador(p_perfil uuid, p_desde uuid DEFAULT NULL::uuid, p_nombre text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = p_perfil) then raise exception 'ese perfil no existe'; end if;
  if not tiene_modulo(p_perfil, 'entreno') then raise exception 'esta persona no tiene el servicio de entreno'; end if;
  if p_desde is not null and not tiene_modulo(p_perfil, 'entreno_hyrox')
     and exists (select 1 from ejercicios e join dias d on d.id = e.dia_id where d.rutina_id = p_desde and e.modo in ('cardio','estacion')) then
    raise exception 'esa rutina lleva carrera o estaciones y esta persona no tiene Hyrox';
  end if;
  select id into v_id from rutinas where perfil_id = p_perfil and borrador and not es_plantilla order by creado_en desc limit 1;
  if v_id is not null then return v_id; end if;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, desde, borrador, leyenda)
  values (p_perfil, coalesce(nullif(trim(p_nombre), ''), (select nombre from rutinas where id = p_desde), 'Mesociclo nuevo'),
          false, false, null, true, (select leyenda from rutinas where id = p_desde))
  returning id into v_id;
  if p_desde is null then
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso) values (v_id, p_perfil, 'DÍA 1', 1, false);
    return v_id;
  end if;
  if not exists (select 1 from rutinas where id = p_desde) then raise exception 'esa rutina ya no esta'; end if;
  with nd as (
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    select v_id, p_perfil, d.nombre, d.orden, d.es_descanso from dias d where d.rutina_id = p_desde
    returning id, orden),
  ne as (
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo, nota_bloque)
    select nd.id, p_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo, e.nota_bloque
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_desde
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, p_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_desde;
  return v_id;
end $function$
;
