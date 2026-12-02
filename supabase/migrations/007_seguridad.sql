-- TRACKER XLIV · 007 avisos del asesor de seguridad de Supabase · 02/12/2026
--
-- 1. Funciones de parseo con search_path fijo (no dependen de quién llama).
-- 2. Las funciones SECURITY DEFINER no se pueden llamar sin entrar:
--    mi_perfil() y es_gestor() solo para quien ha entrado (las usan las
--    políticas), y enlazar_perfil() solo como disparador, nunca por la API.

alter function reps_num(text)     set search_path = public;
alter function rir_num(text)      set search_path = public;
alter function dur_seg(text)      set search_path = public;
alter function reps_bloques(text) set search_path = public;

revoke execute on function mi_perfil()      from public, anon;
revoke execute on function es_gestor()      from public, anon;
revoke execute on function enlazar_perfil() from public, anon, authenticated;
grant  execute on function mi_perfil()      to authenticated;
grant  execute on function es_gestor()      to authenticated;
