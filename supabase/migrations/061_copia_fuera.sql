-- 061 · Copia fuera de la base (C1 de la auditoría del 11/12/2026).
-- La copia semanal (respaldo.haz_copia, los lunes a las 3:00) vive dentro de la
-- base. Esta función entrega la última copia completa a la función «copia-fuera»,
-- que la manda a la carpeta privada de Drive del gestor. Solo la puede llamar el
-- servidor (service_role), y solo si el correo es el de un gestor activo.
-- También deja una prueba de restauración que no toca las tablas reales.
create or replace function public.respaldo_para(correo text)
returns jsonb language plpgsql stable security definer set search_path = public, respaldo, auth as $$
declare cuando timestamptz; out jsonb;
begin
  if not exists (select 1 from public.perfiles p join auth.users u on u.id = p.auth_id
                  where p.gestor and p.estado = 'activo' and lower(u.email) = lower(coalesce(respaldo_para.correo, ''))) then
    return null;
  end if;
  select max(c.creada_en) into cuando from respaldo.copias c;
  select jsonb_build_object('creada_en', cuando, 'tablas', coalesce(jsonb_object_agg(c.tabla, c.filas), '{}'::jsonb))
    into out from respaldo.copias c where c.creada_en = cuando;
  return out;
end $$;
revoke all on function public.respaldo_para(text) from public, anon, authenticated;
grant execute on function public.respaldo_para(text) to service_role;

-- Prueba de restauración: carga cada tabla de una copia en un esquema aparte
-- (restaura_prueba) con la misma estructura que la real y compara filas.
-- No toca public. Devuelve, por tabla, filas en la copia y filas cargadas.
create or replace function respaldo.prueba_restaura(copia jsonb)
returns table(tabla text, en_copia int, cargadas int) language plpgsql security definer set search_path = respaldo, public as $$
declare t text; n int; cols text;
begin
  execute 'drop schema if exists restaura_prueba cascade';
  execute 'create schema restaura_prueba';
  for t in select jsonb_object_keys(copia -> 'tablas') loop
    if not exists (select 1 from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relname = t and c.relkind = 'r') then
      continue;
    end if;
    execute format('create table restaura_prueba.%I (like public.%I including defaults)', t, t);
    -- solo las columnas que trae la copia: las que se añadieron después toman su valor por defecto
    select string_agg(quote_ident(a.attname), ',' order by a.attnum) into cols
      from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace s on s.oid = c.relnamespace
     where s.nspname = 'public' and c.relname = t and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
       and exists (select 1 from jsonb_array_elements(copia -> 'tablas' -> t) e where e ? a.attname);
    if cols is not null then
      execute format('insert into restaura_prueba.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)', t, cols, cols, t) using copia -> 'tablas' -> t;
    end if;
    execute format('select count(*) from restaura_prueba.%I', t) into n;
    tabla := t; en_copia := jsonb_array_length(copia -> 'tablas' -> t); cargadas := n; return next;
  end loop;
  execute 'drop schema restaura_prueba cascade';
end $$;
revoke all on function respaldo.prueba_restaura(jsonb) from public, anon, authenticated;
