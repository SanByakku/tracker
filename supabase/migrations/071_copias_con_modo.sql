-- 071 · Plantillas y borradores copian también el tipo de ejercicio y las métricas de carrera/estación,
-- y un borrador no puede copiar carrera o estaciones a quien no tiene Hyrox (13/12/2026).
create or replace function public.plantilla_rutina(p_rutina uuid, p_nombre text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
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
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo)
    select nd.id, v_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_rutina
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, v_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_rutina;
  return v_id;
end $function$;

create or replace function public.rutina_borrador(p_perfil uuid, p_desde uuid default null, p_nombre text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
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
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo)
    select nd.id, p_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_desde
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, p_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_desde;
  return v_id;
end $function$;
