-- 075 · Máquinas por gimnasio (16/12/2026)
-- Catálogo de máquinas compartido entre los perfiles que tienen un gimnasio con el
-- mismo nombre: lo que añade uno en su gimnasio lo ve el otro, con el mismo nombre y
-- la misma marca de placas en libras. Los pesos y las series siguen siendo de cada uno
-- (la máquina usada en cada sesión va en el ajuste, igual que el EJ Alternativo).
-- Solo añade: tabla nueva y dos funciones.

create table if not exists public.maquinas (
  id uuid primary key default gen_random_uuid(),
  gimnasio text not null,                       -- nombre del gimnasio, en minúsculas y sin espacios de sobra
  nombre text not null check (length(trim(nombre)) between 1 and 40),
  libras boolean not null default false,
  perfil_id uuid references public.perfiles(id) on delete set null,
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);
create unique index if not exists maquinas_gym_nombre on public.maquinas (gimnasio, lower(nombre));
alter table public.maquinas enable row level security;
-- Acceso directo solo para el gestor; el resto, por las funciones de abajo
drop policy if exists maquinas_gestor on public.maquinas;
create policy maquinas_gestor on public.maquinas for all
  using ((select es_gestor())) with check ((select es_gestor()));

-- Las máquinas de mis gimnasios: { "<gimnasio>": [ {nombre, libras}, … ] }
create or replace function public.maquinas_lee()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(g, l), '{}'::jsonb) from (
    select m.gimnasio as g, jsonb_agg(jsonb_build_object('nombre', m.nombre, 'libras', m.libras) order by lower(m.nombre)) as l
    from public.maquinas m
    where m.gimnasio in (select lower(trim(x.nombre)) from public.gimnasios x where x.perfil_id = mi_perfil())
       or es_gestor()
    group by m.gimnasio) t;
$$;

-- Añadir una máquina (o cambiar su marca de libras) en uno de mis gimnasios
create or replace function public.maquina_pon(p_gimnasio text, p_nombre text, p_libras boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g text := lower(trim(coalesce(p_gimnasio, ''))); n text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
begin
  if g = '' or n = '' or length(n) > 40 then raise exception 'máquina no válida'; end if;
  if not es_gestor() and not exists (select 1 from public.gimnasios x where x.perfil_id = mi_perfil() and lower(trim(x.nombre)) = g) then
    raise exception 'ese gimnasio no es tuyo';
  end if;
  insert into public.maquinas (gimnasio, nombre, libras, perfil_id) values (g, n, coalesce(p_libras, false), mi_perfil())
  on conflict (gimnasio, lower(nombre)) do update set libras = excluded.libras, actualizada_en = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.maquinas_lee() from public, anon;
revoke all on function public.maquina_pon(text, text, boolean) from public, anon;
grant execute on function public.maquinas_lee() to authenticated;
grant execute on function public.maquina_pon(text, text, boolean) to authenticated;
