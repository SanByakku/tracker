-- 056 · Mesociclo nuevo como borrador, en la base (paso 5, fase C)
-- Sustituye al editor de mesociclos del script, que montaba el borrador copiando la
-- hoja de la persona (ya nadie tiene hoja). El borrador es una rutina con
-- borrador = true y activa = false: la persona no lo ve. Se edita con guarda_rutina,
-- como la rutina activa. Al activarlo pasa a ser su rutina y la anterior queda
-- archivada con su fecha de fin, igual que con crea_rutina.

/* Crea el borrador de una persona: en blanco (un día vacío) o copiando una rutina
   (la suya, la de otra persona o una plantilla). Si ya tiene uno, devuelve ese. */
create or replace function public.rutina_borrador(p_perfil uuid, p_desde uuid default null, p_nombre text default null)
returns uuid language plpgsql volatile security definer set search_path = public
as $$
declare v_id uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = p_perfil) then raise exception 'ese perfil no existe'; end if;
  select id into v_id from rutinas where perfil_id = p_perfil and borrador and not es_plantilla
   order by creado_en desc limit 1;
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
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace)
    select nd.id, p_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_desde
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas)
  select ne.id, p_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas
    from series_prescritas sp
    join ejercicios e on e.id = sp.ejercicio_id
    join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden
    join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_desde;
  return v_id;
end $$;

/* Activa el borrador: comprueba que está completo, archiva la rutina activa y pone esta */
create or replace function public.activa_borrador(p_rutina uuid) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare v_perfil uuid; malos text;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  select perfil_id into v_perfil from rutinas where id = p_rutina and borrador and not es_plantilla;
  if v_perfil is null then raise exception 'ese borrador ya no está'; end if;
  if not exists (select 1 from dias where rutina_id = p_rutina and not es_descanso) then
    raise exception 'el borrador no tiene ningún día de entrenamiento'; end if;
  select string_agg(d.nombre, ', ' order by d.orden) into malos from dias d
   where d.rutina_id = p_rutina and not d.es_descanso
     and not exists (select 1 from ejercicios e where e.dia_id = d.id);
  if malos is not null then raise exception 'estos días no tienen ejercicios: %', malos; end if;
  select string_agg(distinct e.nombre, ', ') into malos from ejercicios e join dias d on d.id = e.dia_id
   where d.rutina_id = p_rutina and not exists (select 1 from series_prescritas s where s.ejercicio_id = e.id);
  if malos is not null then raise exception 'estos ejercicios no tienen series: %', malos; end if;

  update rutinas set activa = false, hasta = coalesce(hasta, current_date)
   where perfil_id = v_perfil and activa and not es_plantilla;
  update rutinas set activa = true, borrador = false, desde = current_date, hasta = null where id = p_rutina;
  return jsonb_build_object('ok', true);
end $$;

/* Descarta el borrador (nunca la rutina activa ni una con entrenos apuntados) */
create or replace function public.descarta_borrador(p_rutina uuid) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from rutinas where id = p_rutina and borrador and not activa and not es_plantilla) then
    raise exception 'ese borrador ya no está'; end if;
  if exists (select 1 from sesiones s join dias d on d.id = s.dia_id where d.rutina_id = p_rutina) then
    raise exception 'ese borrador tiene entrenos apuntados: no se borra'; end if;
  delete from rutinas where id = p_rutina and borrador and not activa;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.rutina_borrador(uuid, uuid, text), public.activa_borrador(uuid),
  public.descarta_borrador(uuid) from public, anon;
grant execute on function public.rutina_borrador(uuid, uuid, text), public.activa_borrador(uuid),
  public.descarta_borrador(uuid) to authenticated;
