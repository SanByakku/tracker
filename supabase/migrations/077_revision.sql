-- 077 · Arreglos de la revisión de código del 17/12/2026
-- A-04  Borrar cuenta: cardio_dia en cascada y en borra_perfil.
-- M-02  La pauta (rutina y dieta) solo la cambia el gestor; el asesorado la ve y apunta.
-- M-03  Cada fila hija tiene que ser de la misma persona que su fila madre.
-- M-11  Los avisos llevan un tipo que el móvil no puede poner (descanso / acceso / check).
-- M-12  Canjes: sin tope global (se podía gastar para bloquear las invitaciones); por correo.

-- A-04 ------------------------------------------------------------------------
alter table public.cardio_dia drop constraint if exists cardio_dia_perfil_id_fkey;
alter table public.cardio_dia add constraint cardio_dia_perfil_id_fkey
  foreign key (perfil_id) references public.perfiles(id) on delete cascade;

create or replace function public.borra_perfil(perfil uuid, nombre_confirma text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare P uuid := borra_perfil.perfil; nom text; n int; u uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if P = mi_perfil() then raise exception 'no puedes borrar tu propio perfil'; end if;
  select nombre, auth_id into nom, u from perfiles where id = P;
  if nom is null then raise exception 'perfil desconocido'; end if;
  if lower(btrim(coalesce(nombre_confirma, ''))) <> lower(btrim(nom)) then raise exception 'el nombre no coincide'; end if;
  delete from consumo where perfil_id = P;
  delete from dia_dieta where perfil_id = P;
  delete from medidas where perfil_id = P;
  delete from objetivos where perfil_id = P;
  delete from cardio_dia where perfil_id = P;
  delete from perfiles where id = P;
  delete from registro where perfil_id = P;
  get diagnostics n = row_count;
  if u is not null and not exists (select 1 from perfiles where auth_id = u) then delete from auth.users where id = u; end if;
  return jsonb_build_object('ok', true, 'nombre', nom);
end; $function$;

-- M-02 · La pauta solo la escribe el gestor ----------------------------------
-- Reglas RESTRICTIVAS: se suman a las que ya hay. Leer sigue igual.
do $$
declare t text;
begin
  foreach t in array array['rutinas','dias','ejercicios','series_prescritas','dietas','comidas','items'] loop
    execute format('drop policy if exists %I on public.%I', t || '_pauta_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_pauta_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_pauta_del', t);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check ((select es_gestor()))', t || '_pauta_ins', t);
    execute format('create policy %I on public.%I as restrictive for update to authenticated using ((select es_gestor())) with check ((select es_gestor()))', t || '_pauta_upd', t);
    execute format('create policy %I on public.%I as restrictive for delete to authenticated using ((select es_gestor()))', t || '_pauta_del', t);
  end loop;
end $$;

-- M-03 · Fila hija = misma persona que la madre --------------------------------
-- comprueba_padre(tabla_madre, columna): si la columna no es nula, la fila madre
-- tiene que existir y ser del mismo perfil_id.
create or replace function public.comprueba_padre()
returns trigger language plpgsql security definer set search_path = public as $$
declare madre text := tg_argv[0]; col text := tg_argv[1]; v uuid; ok boolean;
begin
  v := (to_jsonb(new) ->> col)::uuid;
  if v is null then return new; end if;
  execute format('select exists (select 1 from public.%I where id = $1 and perfil_id is not distinct from $2)', madre)
    into ok using v, new.perfil_id;
  if not ok then raise exception 'esa fila no es de esta persona (%.%)', tg_table_name, col using errcode = '42501'; end if;
  return new;
end $$;
revoke all on function public.comprueba_padre() from public, anon, authenticated;

do $$
declare r record;
begin
  for r in select * from (values
      ('dias','rutinas','rutina_id'), ('ejercicios','dias','dia_id'), ('series_prescritas','ejercicios','ejercicio_id'),
      ('sesiones','dias','dia_id'), ('sesiones','gimnasios','gimnasio_id'), ('series','sesiones','sesion_id'),
      ('series','series_prescritas','serie_prescrita_id'), ('comidas','dietas','dieta_id'), ('items','comidas','comida_id'),
      ('consumo','dia_dieta','dia_id')) as x(hija, madre, col)
  loop
    execute format('drop trigger if exists %I on public.%I', 'padre_' || r.col, r.hija);
    execute format('create trigger %I before insert or update of %I, perfil_id on public.%I for each row execute function public.comprueba_padre(%L, %L)',
                   'padre_' || r.col, r.col, r.hija, r.madre, r.col);
  end loop;
end $$;

-- M-11 · Tipo de aviso ----------------------------------------------------------
alter table public.push_avisos add column if not exists tipo text not null default 'descanso';
alter table public.push_avisos drop constraint if exists push_avisos_tipo_chk;
alter table public.push_avisos add constraint push_avisos_tipo_chk check (tipo in ('descanso','acceso','check'));
update public.push_avisos set tipo = 'acceso' where texto like 'Nuevo acceso de gestor%' and tipo <> 'acceso';
update public.push_avisos set tipo = 'check'  where texto like 'Hoy toca check%' and tipo <> 'check';

create or replace function public.aviso_acceso_gestor()
returns trigger language plpgsql security definer set search_path = public as $$
declare p uuid; disp text := coalesce(new.user_agent, '');
begin
  select id into p from perfiles where auth_id = new.user_id and gestor;
  if p is null then return new; end if;
  disp := case
    when disp ~* 'iphone' then 'iPhone' when disp ~* 'ipad' then 'iPad' when disp ~* 'android' then 'Android'
    when disp ~* 'windows' then 'Windows' when disp ~* 'mac os' then 'Mac' when disp ~* 'linux' then 'Linux'
    else 'otro dispositivo' end;
  insert into push_avisos (perfil_id, enviar_en, texto, tipo)
  values (p, now(), left('Nuevo acceso de gestor · ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM HH24:MI')
          || ' · ' || disp || coalesce(' · IP ' || host(new.ip), '') || '. Si no eras tú, cierra todas las sesiones.', 160), 'acceso');
  return new;
exception when others then return new;
end $$;

create or replace function public.avisa_dia_check()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  HORA     constant int := 9;
  local    timestamp := now() at time zone 'Europe/Madrid';
  hoy      date := local::date;
  diasem   int  := extract(isodow from local)::int;
  metidos  int  := 0;
begin
  if extract(hour from local)::int <> HORA then
    return jsonb_build_object('hora', extract(hour from local)::int, 'avisados', 0);
  end if;
  with toca as (
    select f.perfil_id from ficha f
     where f.dia_check = diasem
       and not exists (select 1 from medidas m where m.perfil_id = f.perfil_id and m.fecha = hoy)
       and not exists (select 1 from push_avisos a where a.perfil_id = f.perfil_id and a.tipo = 'check'
                          and (a.enviar_en at time zone 'Europe/Madrid')::date = hoy))
  insert into push_avisos (perfil_id, enviar_en, texto, tipo)
  select perfil_id, now(), 'Hoy toca check: apunta tu peso.', 'check' from toca;
  get diagnostics metidos = row_count;
  return jsonb_build_object('dia', diasem, 'avisados', metidos);
end;
$function$;

-- M-12 · Canjes: tope por correo, sin tope global -----------------------------
create or replace function public.canjea_invitacion(p_cod text, p_correo text, p_nombre text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare e enlace_alta; i invitaciones; k text; nom text; c text := lower(trim(coalesce(p_correo, '')));
begin
  perform limita('canje:' || c, 10);
  if c = '' or length(coalesce(p_cod, '')) < 16 then return jsonb_build_object('r', 'desconocida'); end if;
  nom := coalesce(nullif(trim(p_nombre), ''), split_part(c, '@', 1));
  select * into e from enlace_alta where id = 1 for update;
  if found and e.activo and e.codigo = p_cod then
    if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
    k := _alta(c, nom, 'completo', 'Alta por enlace · pendiente de aprobar');
    update enlace_alta set altas = altas + 1, ultima = now() where id = 1;
    return jsonb_build_object('r', 'ok', 'id', k);
  end if;
  select * into i from invitaciones where huella = _huella(p_cod) for update;
  if not found or i.usada is not null or (i.caduca is not null and i.caduca < now()) then
    return jsonb_build_object('r', 'desconocida');
  end if;
  if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
  k := _alta(c, coalesce(nullif(i.nombre, ''), nom), i.servicio, 'Alta por invitación');
  update invitaciones set usada = now(), clave = k where huella = i.huella;
  return jsonb_build_object('r', 'ok', 'id', k);
end $function$;
