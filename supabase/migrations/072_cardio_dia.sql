/* 072 — Cardio por día, fuera de la sesión de entreno (14/12/2026)
   El cardio se apunta en Entreno › elegir día, debajo de los días, y ya no dentro de
   una sesión. Una fila por perfil y fecha: los tipos hechos y los minutos.
   Lo apuntado antes en las sesiones (sesiones.cardio) no se toca y se sigue contando.
   Solo añade: tabla nueva, sus permisos y sus disparadores. */
create table if not exists public.cardio_dia (
  id              uuid primary key default gen_random_uuid(),
  perfil_id       uuid not null references public.perfiles(id),
  fecha           date not null default current_date,
  tipos           text[] not null default '{}',
  minutos         integer check (minutos is null or (minutos >= 0 and minutos <= 600)),
  registrada_en   timestamptz not null default now(),
  actualizada_en  timestamptz not null default now(),
  unique (perfil_id, fecha)
);
alter table public.cardio_dia enable row level security;
drop policy if exists cardio_dia_mios on public.cardio_dia;
create policy cardio_dia_mios on public.cardio_dia for all to authenticated
  using ((perfil_id = (select mi_perfil())) or (select es_gestor()))
  with check ((perfil_id = (select mi_perfil())) or (select es_gestor()));
-- como el resto de lo de entreno: solo quien tiene el módulo de entreno lo escribe
drop policy if exists cardio_dia_modulo_ins on public.cardio_dia;
create policy cardio_dia_modulo_ins on public.cardio_dia as restrictive for insert to authenticated
  with check ((select es_gestor()) or tiene_modulo(perfil_id, 'entreno'));
drop policy if exists cardio_dia_modulo_upd on public.cardio_dia;
create policy cardio_dia_modulo_upd on public.cardio_dia as restrictive for update to authenticated
  using (true) with check ((select es_gestor()) or tiene_modulo(perfil_id, 'entreno'));
drop trigger if exists cardio_dia_actualizada on public.cardio_dia;
create trigger cardio_dia_actualizada before update on public.cardio_dia
  for each row execute function toca_actualizada();
drop trigger if exists registro_cardio_dia on public.cardio_dia;
create trigger registro_cardio_dia after insert or update or delete on public.cardio_dia
  for each row execute function anota_cambio();
grant select, insert, update, delete on public.cardio_dia to authenticated;
