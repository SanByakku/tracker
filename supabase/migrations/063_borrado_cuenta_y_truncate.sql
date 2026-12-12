-- 063 · Auditoría del 12/12/2026
-- 1) Al borrar un perfil se borra también su cuenta de entrada (y con ella sus
--    sesiones), salvo que otro perfil use la misma cuenta. Antes la cuenta se
--    quedaba viva y huérfana.
-- 2) Se quita el permiso TRUNCATE a anon y authenticated: viene de serie en
--    Supabase, la app no lo usa y es el único que se salta las reglas por fila.

create or replace function public.borra_perfil(perfil uuid, nombre_confirma text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare P uuid := borra_perfil.perfil; nom text; n int; u uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if P = mi_perfil() then raise exception 'no puedes borrar tu propio perfil'; end if;
  select nombre, auth_id into nom, u from perfiles where id = P;
  if nom is null then raise exception 'perfil desconocido'; end if;
  if lower(btrim(coalesce(nombre_confirma, ''))) <> lower(btrim(nom)) then raise exception 'el nombre no coincide'; end if;
  delete from consumo where perfil_id = P;
  delete from dia_dieta where perfil_id = P;
  delete from medidas where perfil_id = P;
  delete from objetivos where perfil_id = P;
  delete from perfiles where id = P;
  delete from registro where perfil_id = P;
  get diagnostics n = row_count;
  if u is not null and not exists (select 1 from perfiles where auth_id = u) then
    delete from auth.users where id = u;
  end if;
  return jsonb_build_object('ok', true, 'nombre', nom);
end;
$$;

revoke truncate on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate on tables from anon, authenticated;
