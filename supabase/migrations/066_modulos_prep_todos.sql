-- 066 · Prep para todos los que llevan dieta (decisión del 13/12/2026). Solo añade.
update public.perfiles set modulos = array(select distinct x from unnest(modulos || array['prep']) x order by 1)
  where 'dieta' = any(modulos) and not ('prep' = any(modulos));
update public.usuarios u set prep = true from public.perfiles p
  where u.perfil_id = p.id and 'prep' = any(p.modulos) and not coalesce(u.prep, false);
