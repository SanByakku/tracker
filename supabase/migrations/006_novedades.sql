-- TRACKER XLIV · 006 lo que ha entrado en la app desde el 26/11 · 02/12/2026
--
-- 1. Vídeo del ejercicio: el enlace del nombre en la hoja (botón «Ver vídeo»).
-- 2. Biblioteca común de ejercicios (nombre, vídeo, grupo), que usa el editor
--    de mesociclos. Común a todos: solo el gestor la escribe.
-- 3. Mesociclo en borrador: el editor crea la rutina nueva sin activarla y
--    solo al validarla pasa a ser la activa (la anterior queda archivada).
-- 4. Ficha del gestor: hoja de cálculo de cada persona (para el espejo
--    nocturno) y si se le ha compartido.
-- 5. Series por bloques («6+6+5»): REPS ya admite texto. El peso de cada
--    bloque, si cambia, va en AJUSTE como «pesos 80+80+60», igual que en la
--    hoja. reps_bloques() da las reps del primer bloque, que es lo que usa la
--    app para el 1RM y la sugerencia de carga.
-- 6. Marca de tiempo por serie, para detectar que dos sitios han escrito la
--    misma serie (lo que hoy hace la «huella» de la fila en la hoja).

-- 1
alter table ejercicios add column if not exists enlace text
  check (enlace is null or enlace ~* '^https?://');

-- 2
create table if not exists biblioteca (
  id     uuid primary key default gen_random_uuid(),
  nombre text not null,
  enlace text check (enlace is null or enlace ~* '^https?://'),
  grupo  text,
  creado_en timestamptz not null default now()
);
create unique index if not exists biblioteca_nombre on biblioteca (lower(nombre));
alter table biblioteca enable row level security;
drop policy if exists biblioteca_leer on biblioteca;
create policy biblioteca_leer on biblioteca for select to authenticated using (true);
drop policy if exists biblioteca_gestor on biblioteca;
create policy biblioteca_gestor on biblioteca for all to authenticated
  using (es_gestor()) with check (es_gestor());

-- 3
alter table rutinas add column if not exists borrador boolean not null default false;
alter table rutinas add column if not exists hasta date;
-- Un borrador nunca es la activa.
alter table rutinas drop constraint if exists rutinas_borrador_no_activa;
alter table rutinas add constraint rutinas_borrador_no_activa check (not (borrador and activa));

-- 4
alter table perfiles add column if not exists hoja text;
alter table perfiles add column if not exists compartida text;

-- 5
create or replace function reps_bloques(t text)
returns numeric language sql immutable as $q$
  select case when t ~ '^\s*\d+(\s*\+\s*\d+)+\s*$'
              then (regexp_match(t, '^\s*(\d+)'))[1]::numeric
              else reps_num(t) end;
$q$;

-- 6
alter table series add column if not exists actualizada_en timestamptz not null default now();
create or replace function toca_actualizada()
returns trigger language plpgsql set search_path = public as $q$
begin new.actualizada_en := now(); return new; end;
$q$;
drop trigger if exists series_actualizada on series;
create trigger series_actualizada before update on series
  for each row execute function toca_actualizada();
