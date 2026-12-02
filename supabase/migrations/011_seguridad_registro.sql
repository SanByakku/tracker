-- TRACKER XLIV · 011 seguridad: registro de cambios, altas y sesiones · 02/12/2026
--
-- 1. Registro de cambios: quién cambió o borró qué y cuándo, en todas las
--    tablas con datos de personas. Solo lo lee el gestor; nadie lo escribe
--    a mano (lo rellenan los disparadores) y no se puede modificar ni borrar
--    desde la API.
-- 2. Alta solo con Google y solo si el correo está dado de alta en perfiles.
--    Cualquier otro intento (otro proveedor, correo desconocido) falla al
--    crear el usuario: no llega ni a tener cuenta.
-- 3. cierra_sesiones(perfil): el gestor puede echar a alguien de todos sus
--    dispositivos (robo del móvil, baja). El token que ya tenga dura como
--    mucho una hora; después no puede renovarlo.

-- 1 ------------------------------------------------------------------------
create table if not exists registro (
  id        bigint generated always as identity primary key,
  cuando    timestamptz not null default now(),
  quien     uuid default auth.uid(),
  rol       text default current_setting('request.jwt.claim.role', true),
  tabla     text not null,
  op        text not null check (op in ('INSERT', 'UPDATE', 'DELETE')),
  fila      uuid,
  perfil_id uuid,
  antes     jsonb,
  despues   jsonb
);
create index if not exists registro_perfil on registro (perfil_id, cuando desc);
create index if not exists registro_cuando on registro (cuando desc);
alter table registro enable row level security;
drop policy if exists registro_gestor on registro;
create policy registro_gestor on registro for select to authenticated using (es_gestor());
revoke insert, update, delete on registro from anon, authenticated;

create or replace function anota_cambio()
returns trigger language plpgsql security definer set search_path = public as $q$
declare v jsonb; a jsonb; pid uuid;
begin
  if tg_op = 'DELETE' then a := to_jsonb(old); v := null;
  elsif tg_op = 'UPDATE' then
    a := to_jsonb(old); v := to_jsonb(new);
    if a - 'actualizada_en' = v - 'actualizada_en' then return new; end if;   -- nada cambió de verdad
  else a := null; v := to_jsonb(new); end if;
  pid := nullif(coalesce(v, a) ->> 'perfil_id', '')::uuid;
  if tg_table_name = 'perfiles' then pid := nullif(coalesce(v, a) ->> 'id', '')::uuid; end if;
  insert into registro (tabla, op, fila, perfil_id, antes, despues)
  values (tg_table_name, tg_op, nullif(coalesce(v, a) ->> 'id', '')::uuid, pid, a, v);
  return coalesce(new, old);
end;
$q$;
revoke execute on function anota_cambio() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['perfiles','notas_gestor','gimnasios','planes','rutinas','dias','ejercicios',
                           'series_prescritas','sesiones','series','dietas','comidas','items','preferencias','biblioteca']
  loop
    execute format('drop trigger if exists %I on %I', 'registro_' || t, t);
    execute format('create trigger %I after insert or update or delete on %I for each row execute function anota_cambio()', 'registro_' || t, t);
  end loop;
end $$;

-- 2 ------------------------------------------------------------------------
create or replace function solo_dados_de_alta()
returns trigger language plpgsql security definer set search_path = public as $q$
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') <> 'google' then
    raise exception 'solo se puede entrar con Google';
  end if;
  if not exists (select 1 from perfiles where lower(correo) = lower(new.email) and estado <> 'baja') then
    raise exception 'esta cuenta no está dada de alta';
  end if;
  return new;
end;
$q$;
revoke execute on function solo_dados_de_alta() from public, anon, authenticated;
drop trigger if exists antes_de_alta on auth.users;
create trigger antes_de_alta before insert on auth.users
  for each row execute function solo_dados_de_alta();

-- 3 ------------------------------------------------------------------------
create or replace function cierra_sesiones(perfil uuid)
returns int language plpgsql security definer set search_path = public, auth as $q$
declare u uuid; n int;
begin
  if not es_gestor() and perfil is distinct from mi_perfil() then
    raise exception 'solo el gestor o la propia persona';
  end if;
  select auth_id into u from perfiles where id = perfil;
  if u is null then return 0; end if;
  delete from auth.sessions where user_id = u;
  get diagnostics n = row_count;
  insert into registro (tabla, op, fila, perfil_id, despues)
  values ('sesiones_auth', 'DELETE', u, perfil, jsonb_build_object('cerradas', n));
  return n;
end;
$q$;
revoke execute on function cierra_sesiones(uuid) from public, anon;
grant  execute on function cierra_sesiones(uuid) to authenticated;

-- La función del disparador de eventos que activa RLS en tablas nuevas (la
-- crea Supabase) no tiene por qué poder llamarse desde la API.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable') then
    revoke execute on function rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
