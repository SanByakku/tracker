/* 019 — Calculadora de gasto del gestor
   -------------------------------------------------------------
   · ficha: datos del atleta que faltaban para el gasto (el resto ya estaba:
     sexo, nacimiento, altura, pasos, dias_entreno).
   · calculos: una foto de cada cálculo (datos, gasto y objetivo) para avisar
     si el peso se mueve más de un 2 % desde la última.
   · El objetivo del día va a «objetivos» (015), que ya existe.
   Solo añade: no cambia ni borra nada de lo que hay. */

alter table ficha add column if not exists grasa_pct   numeric check (grasa_pct is null or (grasa_pct > 2 and grasa_pct < 60));
alter table ficha add column if not exists peso_manual numeric check (peso_manual is null or (peso_manual > 25 and peso_manual < 300));
alter table ficha add column if not exists min_sesion  int     check (min_sesion is null or (min_sesion between 0 and 300));
alter table ficha add column if not exists cardio_min  int     check (cardio_min is null or (cardio_min between 0 and 2000));
alter table ficha add column if not exists cardio_tipo text;

create table if not exists calculos (
  id         uuid primary key default gen_random_uuid(),
  perfil_id  uuid not null references perfiles(id) on delete cascade,
  creado_en  timestamptz not null default now(),
  peso       numeric,
  datos      jsonb not null default '{}'::jsonb,
  gasto      jsonb not null default '{}'::jsonb,
  objetivo   jsonb not null default '{}'::jsonb
);
create index if not exists calculos_perfil on calculos (perfil_id, creado_en desc);

alter table calculos enable row level security;
drop policy if exists calculos_gestor on calculos;
create policy calculos_gestor on calculos for all
  using (es_gestor()) with check (es_gestor());
