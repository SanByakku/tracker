-- TRACKER XLIV · 028 · 03/12/2026
-- 1) Preferencias de cada persona (salto de carga por ejercicio y gimnasio) en la base:
--    perfiles.prefs = { clave: { v: valor, t: hora en ms } }. Gana el cambio más reciente.
--    Antes vivían en la pestaña PREFERENCIAS del libro central, vía el script.
-- 2) Consentimiento de datos de salud: tabla con cada aceptación (versión del texto y hora).

alter table perfiles add column if not exists prefs jsonb not null default '{}'::jsonb;

create or replace function prefs_pon(perfil uuid, cambios jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare P uuid := prefs_pon.perfil; actual jsonb; c jsonb; k text; t bigint; n int := 0;
begin
  if P is null or not (P = mi_perfil() or es_gestor()) then raise exception 'sin acceso a ese perfil'; end if;
  if jsonb_typeof(cambios) <> 'array' or jsonb_array_length(cambios) > 200 then raise exception 'cambios no válidos'; end if;
  select prefs into actual from perfiles where id = P for update;
  if actual is null then raise exception 'perfil desconocido'; end if;
  for c in select * from jsonb_array_elements(cambios) loop
    k := c->>'clave'; t := coalesce((c->>'t')::bigint, (extract(epoch from now()) * 1000)::bigint);
    if k is null or k !~ '^(gym|salto\|[^|]{1,60}\|[^|]{1,120})$' then continue; end if;
    if coalesce((actual->k->>'t')::bigint, 0) > t then continue; end if;   -- ya hay algo más reciente
    actual := actual || jsonb_build_object(k, jsonb_build_object('v', left(coalesce(c->>'valor', ''), 60), 't', t));
    n := n + 1;
  end loop;
  update perfiles set prefs = actual where id = P;
  return jsonb_build_object('ok', true, 'n', n);
end;
$$;
revoke execute on function prefs_pon(uuid, jsonb) from public, anon;
grant execute on function prefs_pon(uuid, jsonb) to authenticated;

create table if not exists consentimientos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references perfiles(id) on delete cascade,
  version text not null,
  aceptado_en timestamptz not null default now(),
  agente text
);
create index if not exists consentimientos_perfil_id_i on consentimientos (perfil_id);
alter table consentimientos enable row level security;
create policy consentimientos_ver on consentimientos for select to authenticated
  using ((perfil_id = (select mi_perfil())) or (select es_gestor()));
create policy consentimientos_pon on consentimientos for insert to authenticated
  with check (perfil_id = (select mi_perfil()));
grant select, insert on consentimientos to authenticated;
