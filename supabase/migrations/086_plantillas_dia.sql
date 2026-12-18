-- 18/12/2026 · Plantillas de día: un día de rutina (sus ejercicios y series) guardado para reutilizarlo.
-- Solo añade una tabla. Es del gestor: nadie más la ve.

create table if not exists public.plantillas_dia (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default mi_perfil() references public.perfiles(id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 1 and 60),
  contenido jsonb not null check (jsonb_typeof(contenido) = 'object'),
  creado_en timestamptz not null default now()
);
alter table public.plantillas_dia enable row level security;
drop policy if exists plantillas_dia_gestor on public.plantillas_dia;
create policy plantillas_dia_gestor on public.plantillas_dia for all to authenticated
  using (es_gestor() and perfil_id = mi_perfil())
  with check (es_gestor() and perfil_id = mi_perfil());
revoke all on public.plantillas_dia from anon, public;
grant select, insert, delete on public.plantillas_dia to authenticated;
