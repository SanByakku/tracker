-- 078 · Avisos: desde la app solo se leen (17/12/2026, revisión M-10/M-11)
-- Escribir avisos y suscripciones va siempre por la función «push», que valida la
-- dirección del servicio de avisos y pone el tipo. Así nadie puede apuntar una
-- suscripción a una dirección cualquiera ni anular el aviso de acceso de gestor
-- escribiendo directamente en la tabla.
drop policy if exists push_avisos_mios on public.push_avisos;
create policy push_avisos_mios on public.push_avisos for select to authenticated
  using (perfil_id = (select mi_perfil()));
drop policy if exists push_subs_mias on public.push_subs;
create policy push_subs_mias on public.push_subs for select to authenticated
  using (perfil_id = (select mi_perfil()));
