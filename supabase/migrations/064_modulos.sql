-- 064 · Servicios por módulos (V2.0, tanda A) · 13/12/2026
-- Solo añade: una columna, funciones nuevas, un disparador, una restricción y
-- políticas restrictivas. No borra ni cambia nada de lo que ya hay.
--
-- perfiles.servicio sigue siendo la etiqueta de lo que se cobra. Lo que cada persona
-- ve en la app sale de perfiles.modulos:
--   entreno_fuerza · entreno_hyrox · dieta · prep
-- (Inicio, Check y Ficha son de todo el mundo y no van en la lista.)

alter table public.perfiles add column if not exists modulos text[];

-- Lo que marca cada servicio por defecto
create or replace function public._modulos_def(s text, g boolean default false)
returns text[] language sql immutable set search_path = public as $$
  select case
    when g then array['entreno_fuerza','entreno_hyrox','dieta','prep']
    when s = 'entreno' then array['entreno_fuerza']
    when s = 'dieta' then array['dieta','prep']
    else array['entreno_fuerza','dieta','prep'] end
$$;

-- Nadie pierde nada: cada perfil de hoy recibe lo de su servicio (el gestor, todo)
update public.perfiles set modulos = _modulos_def(servicio::text, coalesce(gestor, false)) where modulos is null;

-- Los perfiles nuevos nacen con lo de su servicio si nadie dice otra cosa
create or replace function public._modulos_al_crear() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.modulos is null then new.modulos := _modulos_def(new.servicio::text, coalesce(new.gestor, false)); end if;
  return new;
end $$;
create trigger perfiles_modulos_al_crear before insert on public.perfiles
  for each row execute function public._modulos_al_crear();

-- Solo valen los cuatro nombres
alter table public.perfiles add constraint perfiles_modulos_validos
  check (modulos is null or modulos <@ array['entreno_fuerza','entreno_hyrox','dieta','prep']::text[]);

-- ¿Tiene este perfil el módulo? «entreno» vale con fuerza o con Hyrox.
-- Sin lista (perfil antiguo) se da por bueno: así nunca se bloquea a nadie por error.
create or replace function public.tiene_modulo(perfil uuid, m text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when p.modulos is null then true
      when m = 'entreno' then p.modulos && array['entreno_fuerza','entreno_hyrox']::text[]
      else m = any(p.modulos) end
    from perfiles p where p.id = perfil), true)
$$;
revoke all on function public.tiene_modulo(uuid, text) from public, anon;
grant execute on function public.tiene_modulo(uuid, text) to authenticated;

-- Los módulos son navegación, no el control de acceso (eso sigue siendo el RLS de
-- siempre). Pero además, quien no tiene un módulo no puede escribir en él aunque
-- le manipulen la app: políticas RESTRICTIVAS, que se suman a las que ya hay.
-- El gestor puede siempre. Leer no se toca.
do $$
declare t text; m text;
begin
  foreach t in array array['sesiones','series','dia_dieta','consumo'] loop
    m := case when t in ('sesiones','series') then 'entreno' else 'dieta' end;
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check ((select es_gestor()) or tiene_modulo(perfil_id, %L))', t||'_modulo_ins', t, m);
    execute format('create policy %I on public.%I as restrictive for update to authenticated using (true) with check ((select es_gestor()) or tiene_modulo(perfil_id, %L))', t||'_modulo_upd', t, m);
  end loop;
end $$;

-- Gestor: leer los módulos de todos (por clave, como el resto del gestor)
create or replace function public.gestor_modulos_lee() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return coalesce((select jsonb_object_agg(u.clave, to_jsonb(coalesce(p.modulos, _modulos_def(p.servicio::text, coalesce(p.gestor,false)))))
    from usuarios u join perfiles p on p.id = u.perfil_id), '{}'::jsonb);
end $$;
revoke all on function public.gestor_modulos_lee() from public, anon;
grant execute on function public.gestor_modulos_lee() to authenticated;

-- Gestor: poner los módulos de una persona
create or replace function public.gestor_modulos(p_clave text, p_modulos text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid uuid; m text[];
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  m := array(select distinct x from unnest(coalesce(p_modulos, '{}'::text[])) x order by 1);
  if not m <@ array['entreno_fuerza','entreno_hyrox','dieta','prep']::text[] then raise exception 'herramienta desconocida'; end if;
  select u.perfil_id into pid from usuarios u where u.clave = p_clave;
  if pid is null then raise exception 'no encuentro a esa persona'; end if;
  update perfiles set modulos = m where id = pid;
  return jsonb_build_object('ok', true, 'modulos', to_jsonb(m));
end $$;
revoke all on function public.gestor_modulos(text, text[]) from public, anon;
grant execute on function public.gestor_modulos(text, text[]) to authenticated;
