-- 059: ajustes de seguridad de la auditoría del 11/12/2026 (B2 y B3). No borra nada.
-- B2: las funciones auxiliares de las invitaciones fijan dónde buscan las tablas.
alter function public._cod_nuevo() set search_path = public;
alter function public._correos(text) set search_path = public;
alter function public._hoy_txt() set search_path = public;
alter function public._huella(text) set search_path = public;
-- B3: periodo_sigue es la función de un disparador: la app no tiene por qué poder llamarla.
revoke execute on function public.periodo_sigue() from public, anon, authenticated;
