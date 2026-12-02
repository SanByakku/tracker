/* 016 — Peso desde Apple Health con un atajo de Atajos
   -------------------------------------------------------------
   Una app web no puede leer la app Salud, así que el peso entra por un
   atajo del iPhone que hace POST a «peso_atajo». Para no meter ninguna
   sesión en el atajo, lleva una clave larga; aquí solo se guarda su
   huella sha256, nunca la clave. La función es SECURITY DEFINER y la
   puede llamar «anon»: sin clave válida no hace nada. */

create table if not exists claves_atajo (
  id         uuid primary key default gen_random_uuid(),
  perfil_id  uuid not null references perfiles(id),
  huella     text not null unique,          -- sha256 de la clave, en hexadecimal
  uso        text not null default 'peso' check (uso = 'peso'),
  creada_en  timestamptz not null default now(),
  revocada   boolean not null default false
);
alter table claves_atajo enable row level security;
drop policy if exists claves_atajo_gestor on claves_atajo;
create policy claves_atajo_gestor on claves_atajo for all
  using (es_gestor()) with check (es_gestor());

/* Texto: una línea por medida, «aaaa-mm-dd;peso». Coma o punto como
   decimal. La última línea de cada fecha gana. Descarta lo que no sea un
   peso de persona (20-300 kg) y las fechas de pasado mañana en adelante. */
create or replace function peso_atajo(clave text, texto text)
returns jsonb
language plpgsql
security definer
set search_path to 'public','extensions'
as $function$
declare
  p uuid;
  linea text;
  partes text[];
  f date;
  kg numeric;
  n int := 0;
  malas int := 0;
begin
  if peso_atajo.clave is null or length(peso_atajo.clave) < 20 then
    raise exception 'clave no válida' using errcode = '28000';
  end if;

  select perfil_id into p
  from claves_atajo
  where huella = encode(extensions.digest(peso_atajo.clave, 'sha256'), 'hex')
    and not revocada and uso = 'peso';
  if p is null then
    raise exception 'clave no válida' using errcode = '28000';
  end if;

  if peso_atajo.texto is null or length(peso_atajo.texto) > 200000 then
    raise exception 'texto vacío o demasiado largo';
  end if;

  foreach linea in array regexp_split_to_array(trim(peso_atajo.texto), '\s*\n\s*') loop
    continue when linea = '';
    partes := string_to_array(linea, ';');
    begin
      f  := trim(partes[1])::date;
      kg := round(replace(regexp_replace(trim(partes[2]), '[^0-9,\.]', '', 'g'), ',', '.')::numeric, 2);
      if kg <= 20 or kg >= 300 or f > current_date + 1 then
        malas := malas + 1;
        continue;
      end if;
      insert into medidas (perfil_id, fecha, peso)
      values (p, f, kg)
      on conflict (perfil_id, fecha)
      do update set peso = excluded.peso
      where medidas.peso is distinct from excluded.peso;
      n := n + 1;
    exception when others then
      malas := malas + 1;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'guardados', n, 'descartados', malas);
end $function$;

revoke all on function peso_atajo(text, text) from public;
grant execute on function peso_atajo(text, text) to anon, authenticated, service_role;
