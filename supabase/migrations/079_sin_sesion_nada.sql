-- 079 · Quien no ha entrado (rol anon) no tiene ningún permiso en la base.
-- Hasta ahora ya estaba bloqueado por las reglas de cada tabla (RLS); esto es
-- una segunda barrera: ni siquiera puede intentar leer, escribir o llamar funciones.

-- Tablas, vistas y secuencias
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Funciones: algunas tenían el permiso por PUBLIC (que incluye a anon)
revoke execute on all functions in schema public from anon;
revoke execute on function public.reps_bloques(text), public.reps_num(text), public.rir_num(text),
  public.dur_seg(text), public.toca_actualizada(), public.guarda_rutina(uuid, jsonb),
  public._modulos_def(text, boolean), public._modulos_al_crear() from public;
grant execute on function public.reps_bloques(text), public.reps_num(text), public.rir_num(text),
  public.dur_seg(text), public.toca_actualizada(), public.guarda_rutina(uuid, jsonb),
  public._modulos_def(text, boolean), public._modulos_al_crear() to authenticated, service_role;

-- Lo que se cree a partir de ahora tampoco nace con permisos para anon
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres in schema public revoke execute on functions from public;

-- Las 9 reglas que estaban «para todos» pasan a «solo con sesión» (mismo contenido)
alter policy dietas_pareja     on public.dietas      to authenticated;
alter policy alimentos_pareja  on public.alimentos   to authenticated;
alter policy items_pareja      on public.items       to authenticated;
alter policy comidas_pareja    on public.comidas     to authenticated;
alter policy dia_dieta_pareja  on public.dia_dieta   to authenticated;
alter policy maquinas_gestor   on public.maquinas    to authenticated;
alter policy suple_stock_mio   on public.suple_stock to authenticated;
alter policy parejas_gestor    on public.parejas     to authenticated;
alter policy parejas_mias      on public.parejas     to authenticated;
