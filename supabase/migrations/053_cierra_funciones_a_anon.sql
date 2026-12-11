-- 053 · Funciones que no tienen por que estar abiertas a quien no tiene sesion.
-- cuotas_del_mes solo la llama la tarea programada del dia 1 (como postgres):
-- abierta, cualquiera con la clave publica podia crear cuotas de cualquier mes.
revoke execute on function public.cuotas_del_mes(date) from anon, authenticated, public;
-- Sin sesion no devuelven nada, pero no tienen por que estar abiertas a anon.
revoke execute on function public.mi_pareja() from anon, public;
revoke execute on function public.mi_perfil_alta() from anon, public;
-- Funcion de trigger: no se llama nunca por la API.
revoke execute on function public.periodo_sigue() from anon, public;
