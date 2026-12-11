-- 054 · Quién eres, desde la base (paso 5, fase A)
-- La app pedía al script «perfiles»: tus perfiles, si eres gestor y si la base
-- está encendida. Esta función da lo mismo sin pasar por el script.
--
-- Mismas reglas que el script (cargaUsuarios_):
--   · los usuarios fijos siempre entran;
--   · un asesorado entra si está activo, o en pausa y sin hoja (rellenando sus datos);
--   · de baja, no entra.
-- Qué usuario es fijo y quién tiene meal prep se marca en la tabla, no aquí:
-- en este archivo no van nombres.

alter table public.usuarios add column if not exists fijo boolean not null default false;
alter table public.usuarios add column if not exists prep boolean not null default false;

create or replace function public.mis_perfiles(todos boolean default false)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with yo as (
    select p.id, p.gestor from perfiles p where p.auth_id = auth.uid() limit 1
  ),
  ficha as (
    select u.clave, u.perfil_id, coalesce(nullif(p.nombre, ''), nullif(u.nombre, ''), u.clave) as nombre,
           case when u.servicio in ('entreno', 'dieta', 'completo') then u.servicio else 'completo' end as servicio,
           case when lower(left(coalesce(u.sexo, ''), 1)) in ('h', 'm') then lower(left(u.sexo, 1)) else '' end as sexo,
           coalesce(u.hoja, '') = '' as sin_hoja, u.prep, u.fijo, coalesce(u.estado, 'activo') as estado, u.orden
    from usuarios u left join perfiles p on p.id = u.perfil_id
  ),
  sale as (
    select f.*, jsonb_build_object('id', f.clave, 'name', f.nombre, 'servicio', f.servicio, 'sexo', f.sexo,
             'sinHoja', f.sin_hoja, 'prep', f.prep, 'pid', f.perfil_id, 'dias', '[]'::jsonb) as j
    from ficha f
  )
  select jsonb_build_object(
    'profiles', coalesce((select jsonb_agg(s.j order by s.orden nulls last) from sale s, yo
                 where s.perfil_id = yo.id
                   and (s.fijo or s.estado = 'activo' or (s.sin_hoja and s.estado = 'pausa'))), '[]'::jsonb),
    'gestor', coalesce((select gestor from yo), false),
    'sb', true,
    'base', true
  ) || case when todos and coalesce((select gestor from yo), false)
            then jsonb_build_object('todos', coalesce((select jsonb_agg(s.j order by s.orden nulls last) from sale s), '[]'::jsonb))
            else '{}'::jsonb end;
$$;

revoke all on function public.mis_perfiles(boolean) from public, anon;
grant execute on function public.mis_perfiles(boolean) to authenticated;
