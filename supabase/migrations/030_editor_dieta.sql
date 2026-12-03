-- TRACKER XLIV · 030 editor de dieta · 03/12/2026
-- 1) alimentos.fibra (g por 100 g/ml, unidad o ración, como el resto de macros). Opcional.
-- 2) equivalencias del gestor: «avena = arroz × 1,3». Las usan las alternativas automáticas.
-- 3) dietas.cambios: resumen de lo que cambia frente a la versión anterior, para avisar al
--    asesorado en su app. guarda_dieta lo guarda si viene en j.cambios.

alter table alimentos add column if not exists fibra numeric;
alter table dietas add column if not exists cambios text;

create table if not exists equivalencias (
  id uuid primary key default gen_random_uuid(),
  base_id uuid not null references alimentos(id) on delete cascade,
  alt_id uuid not null references alimentos(id) on delete cascade,
  factor numeric not null check (factor > 0 and factor < 100),
  creada_en timestamptz not null default now(),
  unique (base_id, alt_id)
);
create index if not exists equivalencias_alt_id_i on equivalencias (alt_id);
alter table equivalencias enable row level security;
create policy equivalencias_gestor on equivalencias for all to authenticated
  using ((select es_gestor())) with check ((select es_gestor()));
grant select, insert, update, delete on equivalencias to authenticated;

create or replace function guarda_dieta(perfil uuid, j jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; n_co int := 0; n_it int := 0;
        desde date := coalesce(nullif(j ->> 'desde', '')::date, current_date); futura boolean;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = perfil) then raise exception 'ese perfil no existe'; end if;
  if desde < current_date then desde := current_date; end if;
  futura := desde > current_date;
  if futura then
    update dietas set origen = 'anulada' where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and not activa and vigente_desde > current_date;
  else
    update dietas set activa = false where perfil_id = perfil and activa;
  end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, cambios)
  values (perfil, desde, not futura, nullif(j ->> 'notas', ''), 'gestor', nullif(left(coalesce(j ->> 'cambios', ''), 2000), '')) returning id into d_id;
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
end $$;
