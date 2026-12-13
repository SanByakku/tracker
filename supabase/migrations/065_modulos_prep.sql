-- 065 · Módulos: ajuste de Prep y de los de casa (V2.0, tanda A) · 13/12/2026
-- Solo toca datos de la columna nueva de la 064 y la función nueva de la 064.
--
-- 1) Prep: hasta hoy solo lo veía quien tenía usuarios.prep marcado (y el gestor).
--    La 064 se lo dio por defecto a todos los Completo; aquí se deja como estaba:
--    nadie gana ni pierde la pestaña Prep por la migración.
update public.perfiles p set modulos = array_remove(p.modulos, 'prep')
  from public.usuarios u
  where u.perfil_id = p.id and not coalesce(p.gestor, false) and not coalesce(u.prep, false)
    and 'prep' = any(p.modulos);

-- 2) Los de casa (usuarios fijos) tienen todas las herramientas, Hyrox incluido.
update public.perfiles p set modulos = array['entreno_fuerza','entreno_hyrox','dieta','prep']
  from public.usuarios u
  where u.perfil_id = p.id and coalesce(u.fijo, false);

-- 3) Al poner los módulos desde el gestor, la marca antigua de Prep (usuarios.prep,
--    que es la que lee la app hoy) se mantiene igual que la casilla.
create or replace function public.gestor_modulos(p_clave text, p_modulos text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid uuid; m text[];
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  m := array(select distinct x from unnest(coalesce(p_modulos, '{}'::text[])) x order by 1);
  if not m <@ array['entreno_fuerza','entreno_hyrox','dieta','prep']::text[] then raise exception 'herramienta desconocida'; end if;
  select u.perfil_id into pid from usuarios u where u.clave = p_clave;
  if pid is null then raise exception 'no encuentro a esa persona'; end if;
  update perfiles set modulos = m where id = pid;
  update usuarios set prep = ('prep' = any(m)) where clave = p_clave;
  return jsonb_build_object('ok', true, 'modulos', to_jsonb(m));
end $$;
