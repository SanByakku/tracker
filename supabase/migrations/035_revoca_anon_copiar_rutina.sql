-- Las dos funciones de copiar rutina las podia llamar el rol anonimo. Por dentro
-- las dos comprueban que quien llama es el gestor y cortan si no lo es, asi que
-- no habia agujero; pero el aviso de seguridad de Supabase lo marcaba con razon.
-- Quitar el permiso no cambia nada para la app: llama siempre con sesion.
revoke execute on function public.crea_rutina(uuid, text) from anon;
revoke execute on function public.plantilla_rutina(uuid, text) from anon;
