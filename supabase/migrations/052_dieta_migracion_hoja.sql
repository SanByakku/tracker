-- 052 · Marca de que la dieta de una persona ya se trajo de la hoja a la base.
--
-- El editor de dieta viejo guardaba en la hoja de Google y el nuevo en la base.
-- Al retirar el viejo, la primera vez que el gestor abre la dieta de alguien
-- que la tenía en la hoja, la app la trae sola a la base. Esta tabla apunta que
-- ya se hizo, para que no vuelva a traerla nunca más: si la trajera otra vez,
-- pisaría con la hoja (ya vieja) lo que se haya cambiado después en la base.
--
-- Una fila por persona. Solo el gestor la lee y la escribe.
-- No borra ni cambia nada de lo que ya hay.

create table if not exists public.dieta_migracion (
  perfil_id  uuid primary key references public.perfiles(id) on delete cascade,
  hecha_en   timestamptz not null default now(),
  -- importada: se trajo y se guardó · igual: hoja y base ya coincidían
  -- vacia: la hoja no tenía pauta
  resultado  text not null check (resultado in ('importada', 'igual', 'vacia')),
  lineas     int
);

alter table public.dieta_migracion enable row level security;

create policy dieta_migracion_gestor on public.dieta_migracion
  for all to authenticated
  using ((select es_gestor())) with check ((select es_gestor()));

revoke all on public.dieta_migracion from anon;
