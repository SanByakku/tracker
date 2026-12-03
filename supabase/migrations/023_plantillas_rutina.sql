/* 023 — Plantillas de entreno para el editor de mesociclos del gestor:
   un ejercicio con sus series ('ejercicio') o un día entero ('dia'). */
create table if not exists plantillas_rutina (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid references perfiles(id) on delete set null,
  tipo text not null check (tipo in ('ejercicio','dia')),
  nombre text not null check (length(trim(nombre)) > 0),
  datos jsonb not null,
  creada_en timestamptz not null default now()
);
create index if not exists plantillas_rutina_tipo on plantillas_rutina (tipo, nombre);
alter table plantillas_rutina enable row level security;
create policy plantillas_rutina_gestor on plantillas_rutina for all using (es_gestor()) with check (es_gestor());
