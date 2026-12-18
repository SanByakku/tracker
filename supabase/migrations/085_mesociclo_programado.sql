-- 18/12/2026 · Mesociclo nuevo programado: el borrador entra solo el día que elija el gestor.
-- Solo añade: dos columnas, tres funciones y una tarea cada hora. activa_borrador hace lo
-- mismo que antes, ahora con el día de España (antes, de 00:00 a 01:00 contaba el día anterior).

alter table public.rutinas add column if not exists programada date;
alter table public.rutinas add column if not exists programada_error text;

create or replace function public._activa_rutina(p_rutina uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_perfil uuid; malos text; hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  select perfil_id into v_perfil from rutinas where id = p_rutina and borrador and not es_plantilla;
  if v_perfil is null then raise exception 'ese borrador ya no está'; end if;
  if not exists (select 1 from dias where rutina_id = p_rutina and not es_descanso) then
    raise exception 'el borrador no tiene ningún día de entrenamiento'; end if;
  select string_agg(d.nombre, ', ' order by d.orden) into malos from dias d
   where d.rutina_id = p_rutina and not d.es_descanso
     and not exists (select 1 from ejercicios e where e.dia_id = d.id and not e.retirado);
  if malos is not null then raise exception 'estos días no tienen ejercicios: %', malos; end if;
  select string_agg(distinct e.nombre, ', ') into malos from ejercicios e join dias d on d.id = e.dia_id
   where d.rutina_id = p_rutina and not e.retirado and not exists (select 1 from series_prescritas s where s.ejercicio_id = e.id);
  if malos is not null then raise exception 'estos ejercicios no tienen series: %', malos; end if;

  update rutinas set activa = false, hasta = coalesce(hasta, hoy)
   where perfil_id = v_perfil and activa and not es_plantilla;
  update rutinas set activa = true, borrador = false, desde = hoy, hasta = null,
         programada = null, programada_error = null
   where id = p_rutina;
end $function$;
revoke all on function public._activa_rutina(uuid) from public, anon, authenticated;

create or replace function public.activa_borrador(p_rutina uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  perform _activa_rutina(p_rutina);
  return jsonb_build_object('ok', true);
end $function$;

create or replace function public.programa_borrador(p_rutina uuid, p_fecha date)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from rutinas where id = p_rutina and borrador and not es_plantilla) then
    raise exception 'ese borrador ya no está'; end if;
  if p_fecha is not null and p_fecha <= hoy then
    raise exception 'elige un día a partir de mañana; para que entre hoy, usa «Activar mesociclo»'; end if;
  if p_fecha is not null and p_fecha > hoy + 366 then raise exception 'como mucho, a un año vista'; end if;
  update rutinas set programada = p_fecha, programada_error = null where id = p_rutina;
  return jsonb_build_object('ok', true, 'programada', p_fecha);
end $function$;
revoke all on function public.programa_borrador(uuid, date) from public, anon;
grant execute on function public.programa_borrador(uuid, date) to authenticated, service_role;

-- La tarea de cada hora: activa los borradores cuyo día ya ha llegado (hora de España).
-- Si uno falla, se apunta el motivo y se vuelve a intentar a la hora siguiente.
create or replace function public.activa_programados()
 returns int
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare r record; n int := 0; hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  for r in select id from rutinas where borrador and not es_plantilla and programada is not null and programada <= hoy order by programada loop
    begin
      perform _activa_rutina(r.id);
      n := n + 1;
    exception when others then
      update rutinas set programada_error = left(sqlerrm, 300) where id = r.id;
    end;
  end loop;
  return n;
end $function$;
revoke all on function public.activa_programados() from public, anon, authenticated;

select cron.schedule('activa-programados', '5 * * * *', 'select public.activa_programados()');
