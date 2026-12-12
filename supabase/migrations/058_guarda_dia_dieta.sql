-- 058: guardar un día de dieta en una sola operación (día + líneas de consumo).
-- SECURITY INVOKER: las reglas de acceso de dia_dieta y consumo se aplican igual que antes.
create or replace function public.guarda_dia_dieta(perfil uuid, fecha date, tipo tipo_dia, notas text, filas jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
#variable_conflict use_column
declare d uuid;
begin
  insert into dia_dieta (perfil_id, fecha, tipo_dia, notas)
  values (guarda_dia_dieta.perfil, guarda_dia_dieta.fecha, guarda_dia_dieta.tipo, guarda_dia_dieta.notas)
  on conflict (perfil_id, fecha) do update set tipo_dia = excluded.tipo_dia, notas = excluded.notas, actualizada_en = now()
  returning id into d;
  delete from consumo where dia_id = d;
  insert into consumo (dia_id, perfil_id, alimento_id, texto, cantidad, unidad, estado, extra, orden)
  select d, guarda_dia_dieta.perfil,
         nullif(f->>'alimento_id','')::uuid,
         left(coalesce(f->>'texto',''), 300),
         nullif(f->>'cantidad','')::numeric,
         coalesce(nullif(f->>'unidad',''), 'g'),
         coalesce(nullif(f->>'estado',''), 'hecho')::estado_consumo,
         coalesce((f->>'extra')::boolean, false),
         coalesce((f->>'orden')::int, 0)
  from jsonb_array_elements(coalesce(guarda_dia_dieta.filas, '[]'::jsonb)) f;
  return d;
end $$;
revoke all on function public.guarda_dia_dieta(uuid, date, tipo_dia, text, jsonb) from public, anon;
grant execute on function public.guarda_dia_dieta(uuid, date, tipo_dia, text, jsonb) to authenticated;
