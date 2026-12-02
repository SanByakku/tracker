/* 017 — Ficha inicial del asesorado
   -------------------------------------------------------------
   Lo que contesta la primera vez que entra en la app. Una fila por perfil.
   El peso de ese día NO va aquí: entra en «medidas», que es donde vive.
   «completada_en» marca que terminó el cuestionario; mientras esté a null,
   la app se lo sigue enseñando por donde iba. */

do $$ begin
  create type fase_dieta as enum ('volumen','definicion','mantenimiento','recomposicion');
exception when duplicate_object then null; end $$;
do $$ begin
  create type nivel as enum ('principiante','intermedio','avanzado');
exception when duplicate_object then null; end $$;

create table if not exists ficha (
  perfil_id      uuid primary key references perfiles(id) on delete cascade,
  sexo           text      check (sexo is null or sexo in ('h','m')),
  nacimiento     date      check (nacimiento is null or nacimiento < current_date),
  altura         numeric   check (altura is null or (altura > 100 and altura < 250)),
  pasos          int       check (pasos is null or (pasos >= 0 and pasos < 100000)),
  fase           fase_dieta,
  experiencia    nivel,
  dias_entreno   int       check (dias_entreno is null or (dias_entreno between 1 and 7)),
  gimnasio       text,
  comidas        int       check (comidas is null or (comidas between 1 and 12)),
  alergias       text,
  no_come        text,
  objetivo_3m    text,
  paso           int not null default 1 check (paso between 1 and 9),  -- por dónde iba
  completada_en  timestamptz,
  creada_en      timestamptz not null default now(),
  actualizada_en timestamptz not null default now()
);

alter table ficha enable row level security;
drop policy if exists ficha_mia on ficha;
create policy ficha_mia on ficha for all
  using (perfil_id = mi_perfil() or es_gestor())
  with check (perfil_id = mi_perfil() or es_gestor());

drop trigger if exists ficha_actualizada on ficha;
create trigger ficha_actualizada before update on ficha
  for each row execute function toca_actualizada();
drop trigger if exists registro_ficha on ficha;
create trigger registro_ficha after insert or update or delete on ficha
  for each row execute function anota_cambio();
