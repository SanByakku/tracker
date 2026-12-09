-- 034: copiar una rutina de otra persona o de una plantilla.
-- Hasta ahora el gestor solo sabía EDITAR la rutina activa (guarda_rutina), así
-- que a alguien que no tenía ninguna no se le podía poner una sin tocar la base
-- a mano. crea_rutina abre la rutina vacía y activa; los días, ejercicios y
-- series los mete después guarda_rutina, que ya existe y ya sabe crearlos.
-- Solo añade: no borra nada.

-- Nombre de plantilla: una rutina sin dueño que sirve de punto de partida.
alter table rutinas add column if not exists plantilla_nom text;

create or replace function public.crea_rutina(p_perfil uuid, p_nombre text default null)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_id uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = p_perfil) then raise exception 'ese perfil no existe'; end if;
  -- el bloque anterior se cierra hoy y deja de ser el activo
  update rutinas set activa = false, hasta = coalesce(hasta, current_date)
   where perfil_id = p_perfil and activa and not es_plantilla;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, desde, borrador)
  values (p_perfil, coalesce(nullif(trim(p_nombre), ''), 'Rutina'), true, false, current_date, false)
  returning id into v_id;
  return v_id;
end $$;

-- Guardar una rutina entera como plantilla: una copia sin dueño que no es de
-- nadie y no aparece como bloque de nadie.
create or replace function public.plantilla_rutina(p_rutina uuid, p_nombre text)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_id uuid; v_perfil uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'la plantilla necesita un nombre'; end if;
  select perfil_id into v_perfil from rutinas where id = p_rutina;
  if v_perfil is null then raise exception 'esa rutina ya no está'; end if;

  insert into rutinas (perfil_id, nombre, activa, es_plantilla, plantilla_nom, desde, notas, leyenda)
  select perfil_id, nombre, false, true, trim(p_nombre), current_date, notas, leyenda
    from rutinas where id = p_rutina
  returning id into v_id;

  with nd as (
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    select v_id, v_perfil, d.nombre, d.orden, d.es_descanso
      from dias d where d.rutina_id = p_rutina
    returning id, orden),
  ne as (
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace)
    select nd.id, v_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace
      from ejercicios e
      join dias d on d.id = e.dia_id
      join nd on nd.orden = d.orden
     where d.rutina_id = p_rutina
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas)
  select ne.id, v_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas
    from series_prescritas sp
    join ejercicios e on e.id = sp.ejercicio_id
    join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden
    join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_rutina;

  return v_id;
end $$;

revoke all on function public.crea_rutina(uuid, text) from public;
revoke all on function public.plantilla_rutina(uuid, text) from public;
grant execute on function public.crea_rutina(uuid, text) to authenticated;
grant execute on function public.plantilla_rutina(uuid, text) to authenticated;
