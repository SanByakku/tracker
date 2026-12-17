-- 076 · Seguridad tras la auditoría del 17/12/2026
-- 1. Topes contra abusos (tabla limites + limita()).
-- 2. Topes en canjear invitaciones, máquinas y errores de la app.
-- 3. tiene_modulo solo responde sobre el propio perfil o al gestor.
-- 4. La baja cierra todas las sesiones de esa persona.
-- 5. Aviso push al gestor en cada inicio de sesión de su cuenta.
-- 6. Las sesiones sin usar en 30 días se cierran solas (cron diario).
-- 7. Índices que faltaban.

-- 1 · Topes -------------------------------------------------------------------
create table if not exists public.limites (
  clave text not null,
  ventana timestamptz not null,
  n int not null default 0,
  primary key (clave, ventana)
);
alter table public.limites enable row level security;   -- sin reglas: solo el servidor

-- Cuenta una petición para «clave» en la hora en curso (o en bloques de p_minutos).
-- Si pasa de p_max, corta con un error claro. Limpia lo de hace más de un día.
create or replace function public.limita(p_clave text, p_max int, p_minutos int default 60)
returns void language plpgsql security definer set search_path = public as $$
declare v timestamptz := to_timestamp(floor(extract(epoch from now()) / (p_minutos * 60)) * (p_minutos * 60)); c int;
begin
  insert into limites (clave, ventana, n) values (left(p_clave, 200), v, 1)
  on conflict (clave, ventana) do update set n = limites.n + 1
  returning n into c;
  if c > p_max then raise exception 'demasiadas peticiones; prueba más tarde' using errcode = 'P0429'; end if;
  if random() < 0.02 then delete from limites where ventana < now() - interval '1 day'; end if;
end $$;
revoke all on function public.limita(text, int, int) from public, anon, authenticated;
grant execute on function public.limita(text, int, int) to service_role;

-- 2 · Canjear invitaciones: 10 intentos por correo y hora, 60 en total por hora
create or replace function public.canjea_invitacion(p_cod text, p_correo text, p_nombre text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare e enlace_alta; i invitaciones; k text; nom text; c text := lower(trim(coalesce(p_correo, '')));
begin
  perform limita('canje:*', 60);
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

-- Máquinas: 30 altas o cambios por persona y hora
create or replace function public.maquina_pon(p_gimnasio text, p_nombre text, p_libras boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g text := lower(trim(coalesce(p_gimnasio, ''))); n text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
begin
  perform limita('maq:' || coalesce(mi_perfil()::text, auth.uid()::text, '?'), 30);
  if g = '' or n = '' or length(n) > 40 then raise exception 'máquina no válida'; end if;
  if not es_gestor() and not exists (select 1 from public.gimnasios x where x.perfil_id = mi_perfil() and lower(trim(x.nombre)) = g) then
    raise exception 'ese gimnasio no es tuyo';
  end if;
  insert into public.maquinas (gimnasio, nombre, libras, perfil_id) values (g, n, coalesce(p_libras, false), mi_perfil())
  on conflict (gimnasio, lower(nombre)) do update set libras = excluded.libras, actualizada_en = now();
  return jsonb_build_object('ok', true);
end $$;

-- Errores de la app: 60 por cuenta y hora (texto acotado)
create or replace function public.errores_tope()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform limita('err:' || coalesce(auth.uid()::text, 'anon'), 60);
  return new;
end $$;
revoke all on function public.errores_tope() from public, anon, authenticated;
drop trigger if exists errores_tope on public.errores_app;
create trigger errores_tope before insert on public.errores_app for each row execute function public.errores_tope();

-- 3 · tiene_modulo: sobre otra persona solo responde al gestor (o al servidor)
create or replace function public.tiene_modulo(perfil uuid, m text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select case
    when auth.uid() is not null and perfil is distinct from mi_perfil_alta() and not es_gestor() then false
    else coalesce((
      select case when p.modulos is null then true
                  when m = 'entreno' then p.modulos && array['entreno_fuerza','entreno_hyrox']::text[]
                  else m = any(p.modulos) end
      from perfiles p where p.id = perfil), true)
  end
$function$;

-- 4 · Baja: además, cierra todas sus sesiones
create or replace function public.gestor_baja(p_clave text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare u usuarios;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into u from usuarios where clave = lower(p_clave);
  if not found then raise exception 'perfil desconocido'; end if;
  if u.fijo then raise exception 'ese usuario es fijo: no se da de baja desde aquí'; end if;
  update usuarios set estado = 'baja', actualizado_en = now() where clave = u.clave;
  if u.perfil_id is not null then
    update perfiles set estado = 'baja' where id = u.perfil_id;
    perform cierra_sesiones(u.perfil_id);
  end if;
  return jsonb_build_object('ok', true);
end $function$;

-- 5 · Aviso al gestor en cada inicio de sesión de su cuenta (sale por la cola de avisos)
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
  insert into push_avisos (perfil_id, enviar_en, texto)
  values (p, now(), left('Nuevo acceso de gestor · ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM HH24:MI')
          || ' · ' || disp || coalesce(' · IP ' || host(new.ip), '') || '. Si no eras tú, cierra todas las sesiones.', 160));
  return new;
exception when others then return new;   -- el aviso nunca impide entrar
end $$;
revoke all on function public.aviso_acceso_gestor() from public, anon, authenticated;
drop trigger if exists aviso_acceso_gestor on auth.sessions;
create trigger aviso_acceso_gestor after insert on auth.sessions for each row execute function public.aviso_acceso_gestor();

-- 6 · Sesiones sin usar en 30 días: fuera
create or replace function public.limpia_sesiones(p_dias int default 30)
returns integer language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  delete from auth.sessions where coalesce(refreshed_at, updated_at, created_at) < now() - make_interval(days => p_dias);
  get diagnostics n = row_count;
  if n > 0 then insert into registro (tabla, op, despues) values ('sesiones_auth', 'DELETE', jsonb_build_object('caducadas', n, 'dias', p_dias)); end if;
  return n;
end $$;
revoke all on function public.limpia_sesiones(int) from public, anon, authenticated;
select cron.schedule('limpia-sesiones', '40 4 * * *', 'select public.limpia_sesiones(30)');

-- 7 · Índices
create index if not exists maquinas_perfil_id_i on public.maquinas (perfil_id);
create index if not exists parejas_b_i on public.parejas (b);
