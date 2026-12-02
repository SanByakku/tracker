/* 015 — Registro de dieta, peso y medidas
   -------------------------------------------------------------
   Cuatro tablas nuevas. No toca nada de lo que ya hay.
     dia_dieta  un día de dieta por perfil (entreno o descanso)
     consumo    una línea del plan (hecha, saltada, cambiada) o un extra
     medidas    peso y medidas: una fila por perfil y fecha
     objetivos  kcal y macros a mano; sin fila, el objetivo sale del plan
   RLS igual que el resto: lo mío, o todo si soy el gestor. */

do $$ begin
  create type estado_consumo as enum ('hecho','saltado','cambiado');
exception when duplicate_object then null; end $$;

create table if not exists dia_dieta (
  id              uuid primary key default gen_random_uuid(),
  perfil_id       uuid not null references perfiles(id),
  fecha           date not null default current_date,
  tipo_dia        tipo_dia not null default 'entreno'
                    check (tipo_dia in ('entreno','descanso')),
  dieta_id        uuid references dietas(id),
  notas           text,
  creado_en       timestamptz not null default now(),
  actualizada_en  timestamptz not null default now(),
  unique (perfil_id, fecha)
);

create table if not exists consumo (
  id              uuid primary key default gen_random_uuid(),
  dia_id          uuid not null references dia_dieta(id) on delete cascade,
  perfil_id       uuid not null references perfiles(id),
  comida_id       uuid references comidas(id),
  item_id         uuid references items(id),
  alimento_id     uuid references alimentos(id),
  texto           text,
  cantidad        numeric check (cantidad is null or cantidad >= 0),
  unidad          text not null default 'g',
  estado          estado_consumo not null default 'hecho',
  extra           boolean not null default false,
  orden           int not null default 0,
  registrada_en   timestamptz not null default now(),
  actualizada_en  timestamptz not null default now(),
  check (extra or item_id is not null)
);
create index if not exists consumo_dia on consumo (dia_id);
create unique index if not exists consumo_item_unico
  on consumo (dia_id, item_id) where item_id is not null and not extra;

create table if not exists medidas (
  id              uuid primary key default gen_random_uuid(),
  perfil_id       uuid not null references perfiles(id),
  fecha           date not null default current_date,
  peso            numeric check (peso is null or (peso > 20 and peso < 300)),
  datos           jsonb,
  notas           text,
  registrada_en   timestamptz not null default now(),
  actualizada_en  timestamptz not null default now(),
  unique (perfil_id, fecha)
);

create table if not exists objetivos (
  id         uuid primary key default gen_random_uuid(),
  perfil_id  uuid not null references perfiles(id),
  tipo_dia   tipo_dia not null check (tipo_dia in ('entreno','descanso')),
  kcal       numeric,
  hc         numeric,
  prot       numeric,
  grasa      numeric,
  desde      date not null default current_date,
  unique (perfil_id, tipo_dia, desde)
);

alter table dia_dieta enable row level security;
alter table consumo   enable row level security;
alter table medidas   enable row level security;
alter table objetivos enable row level security;

drop policy if exists dia_dieta_mios on dia_dieta;
create policy dia_dieta_mios on dia_dieta for all
  using (perfil_id = mi_perfil() or es_gestor())
  with check (perfil_id = mi_perfil() or es_gestor());

drop policy if exists consumo_mios on consumo;
create policy consumo_mios on consumo for all
  using (perfil_id = mi_perfil() or es_gestor())
  with check (perfil_id = mi_perfil() or es_gestor());

drop policy if exists medidas_mias on medidas;
create policy medidas_mias on medidas for all
  using (perfil_id = mi_perfil() or es_gestor())
  with check (perfil_id = mi_perfil() or es_gestor());

drop policy if exists objetivos_mios on objetivos;
create policy objetivos_mios on objetivos for all
  using (perfil_id = mi_perfil() or es_gestor())
  with check (perfil_id = mi_perfil() or es_gestor());

drop trigger if exists dia_dieta_actualizada on dia_dieta;
create trigger dia_dieta_actualizada before update on dia_dieta
  for each row execute function toca_actualizada();
drop trigger if exists consumo_actualizada on consumo;
create trigger consumo_actualizada before update on consumo
  for each row execute function toca_actualizada();
drop trigger if exists medidas_actualizada on medidas;
create trigger medidas_actualizada before update on medidas
  for each row execute function toca_actualizada();

drop trigger if exists registro_dia_dieta on dia_dieta;
create trigger registro_dia_dieta after insert or update or delete on dia_dieta
  for each row execute function anota_cambio();
drop trigger if exists registro_consumo on consumo;
create trigger registro_consumo after insert or update or delete on consumo
  for each row execute function anota_cambio();
drop trigger if exists registro_medidas on medidas;
create trigger registro_medidas after insert or update or delete on medidas
  for each row execute function anota_cambio();
drop trigger if exists registro_objetivos on objetivos;
create trigger registro_objetivos after insert or update or delete on objetivos
  for each row execute function anota_cambio();
