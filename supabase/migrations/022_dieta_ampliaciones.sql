/* 022 — Ampliaciones de las dietas del gestor
   · alimentos: grupo de equivalencia (hc, prot, grasa, otro) y etiquetas
     (lácteo, gluten, huevo, pescado, marisco, frutos secos, cerdo, cocina…).
   · ficha: cocina disponible y otras restricciones (alergias y lo que no come
     ya estaban).
   · frases: biblioteca de instrucciones reutilizables (solo el gestor).
   · Día alto: nuevo valor de tipo_dia y checks de dia_dieta y objetivos.
   · Cambio programado: guarda_dieta acepta «desde»; si es futura, la dieta
     queda programada y la vigente sigue hasta ese día.
   Solo añade: no cambia ni borra datos. */

alter table alimentos add column if not exists grupo text check (grupo is null or grupo in ('hc','prot','grasa','otro'));
alter table alimentos add column if not exists etiquetas text[];
alter table ficha add column if not exists cocina text;
alter table ficha add column if not exists restricciones text;

create table if not exists frases (
  id     uuid primary key default gen_random_uuid(),
  texto  text not null,
  orden  int not null default 0,
  creada_en timestamptz not null default now()
);
alter table frases enable row level security;
create policy frases_gestor on frases for all using (es_gestor()) with check (es_gestor());

alter type tipo_dia add value if not exists 'alto';
-- (los checks de dia_dieta y objetivos para el día alto van en 022c_checks_dia_alto.sql)

create or replace function guarda_dieta(perfil uuid, j jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; n_co int := 0; n_it int := 0;
        desde date := coalesce(nullif(j ->> 'desde', '')::date, current_date); futura boolean;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = perfil) then raise exception 'ese perfil no existe'; end if;
  if desde < current_date then desde := current_date; end if;
  futura := desde > current_date;
  if futura then
    -- solo una programada a la vez: la anterior se anula (no se borra)
    update dietas set origen = 'anulada' where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and not activa and vigente_desde > current_date;
  else
    update dietas set activa = false where perfil_id = perfil and activa;
  end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen)
  values (perfil, desde, not futura, nullif(j ->> 'notas', ''), 'gestor') returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_kcal, obj_prot, obj_hc, obj_grasa, bloqueada)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_kcal')::numeric, (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    n_co := n_co + 1;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, perfil, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric,
              coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia,
              coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('dieta', d_id, 'comidas', n_co, 'items', n_it, 'desde', desde, 'programada', futura);
end $f$;
revoke execute on function guarda_dieta(uuid, jsonb) from public, anon;
grant execute on function guarda_dieta(uuid, jsonb) to authenticated;

/* La dieta que rige hoy: la más reciente con vigente_desde <= hoy */
create or replace function dieta_vigente(perfil uuid)
returns uuid language sql stable security definer set search_path to 'public' as $f$
  select id from dietas
   where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and vigente_desde <= current_date
     and (perfil = mi_perfil() or es_gestor())
   order by vigente_desde desc, creada_en desc limit 1;
$f$;
revoke execute on function dieta_vigente(uuid) from public, anon;
grant execute on function dieta_vigente(uuid) to authenticated;
