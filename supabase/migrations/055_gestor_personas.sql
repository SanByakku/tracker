-- 055 · El gestor de personas, en la base (paso 5, fase B)
-- Lo que hacía el script con las acciones g_usuarios, g_ficha, g_baja, g_alta (sin hoja),
-- g_invita, g_invitaciones, g_invita_baja y g_enlace, y el canje de una invitación al
-- entrar con Google. Mismas reglas que el script (Codigo.gs). El alta CON hoja y
-- compartir la hoja siguen en el script, porque son de Google Drive.
--
-- De los códigos de invitación solo se guarda su huella (sha-256), como en el script.
-- El enlace de alta fijo se guarda tal cual, porque el gestor lo vuelve a ver (también
-- como en el script). Ninguna de las dos tablas se lee directamente: solo estas funciones.

create table if not exists public.invitaciones (
  huella   text primary key,
  nombre   text not null default '',
  servicio text not null default 'completo',
  caduca   timestamptz,
  usada    timestamptz,
  clave    text,
  creada   timestamptz not null default now()
);
alter table public.invitaciones enable row level security;

create table if not exists public.enlace_alta (
  id      int primary key default 1 check (id = 1),
  codigo  text not null,
  activo  boolean not null default true,
  altas   int not null default 0,
  ultima  timestamptz,
  creado  timestamptz not null default now()
);
alter table public.enlace_alta enable row level security;

-- ---------- ayudantes (no se llaman desde fuera) ----------
drop function if exists public._alta(text, text, text, text, text, text);
drop function if exists public.canjea_invitacion(text, text, text);
create or replace function public._hoy_txt() returns text language sql stable
as $$ select to_char((now() at time zone 'Europe/Madrid')::date, 'DD/MM/YYYY') $$;

create or replace function public._cod_nuevo() returns text language sql volatile
as $$ select left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 24) $$;

create or replace function public._huella(cod text) returns text language sql immutable
as $$ select encode(sha256(convert_to(coalesce(cod, ''), 'UTF8')), 'hex') $$;

create or replace function public._correos(t text) returns text[] language sql immutable
as $$ select coalesce(array_agg(x) filter (where x <> ''), '{}')
      from unnest(regexp_split_to_array(lower(coalesce(t, '')), '[\s,;]+')) x $$;

/* Clave nueva a partir del nombre: minúsculas sin tildes, guiones, y -2, -3… si ya existe */
create or replace function public._clave_nueva(nombre text) returns text language plpgsql volatile
set search_path = public
as $$
declare base text; id text; n int := 2;
begin
  base := lower(coalesce(nombre, ''));
  base := translate(base, 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
  base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
  base := left(regexp_replace(base, '^-+|-+$', '', 'g'), 24);
  if base = '' then base := 'usuario'; end if;
  id := base;
  while exists (select 1 from usuarios where clave = id) loop id := base || '-' || n; n := n + 1; end loop;
  return id;
end $$;

/* ¿De quién es este correo? Fijos y fichas que no están de baja. Devuelve la clave o null. */
create or replace function public._dueno_correo(c text) returns text language sql stable
set search_path = public
as $$
  select u.clave from usuarios u left join perfiles p on p.id = u.perfil_id
  where (u.fijo or u.estado <> 'baja')
    and (lower(trim(c)) = any(_correos(u.correo)) or (u.fijo and lower(trim(c)) = lower(coalesce(p.correo, ''))))
  limit 1
$$;

/* Alta en pausa: perfil en la base (si no lo tiene ya ese correo) y su fila en usuarios */
create or replace function public._alta(p_correo text, p_nombre text, p_servicio text, p_nota text,
                                        p_sexo text default '', p_objetivo text default '')
returns text language plpgsql volatile
set search_path = public
as $$
declare k text; pid uuid; s text; x text; c text := lower(trim(coalesce(p_correo, '')));
begin
  s := case when p_servicio in ('entreno', 'dieta', 'completo') then p_servicio else 'completo' end;
  x := case when lower(left(coalesce(p_sexo, ''), 1)) in ('h', 'm') then lower(left(p_sexo, 1)) else '' end;
  k := _clave_nueva(p_nombre);
  select pf.id into pid from perfiles pf where lower(pf.correo) = c limit 1;
  if pid is null then
    insert into perfiles (nombre, correo, servicio, estado, gestor, sexo, objetivo)
    values (trim(p_nombre), c, s::servicio, 'pausa'::estado_perfil, false, nullif(x, ''), nullif(p_objetivo, ''))
    returning id into pid;
  end if;
  insert into usuarios (clave, nombre, correo, servicio, estado, inicio, objetivo, hoja, compartida, notas, sexo, perfil_id, orden)
  values (k, trim(p_nombre), c, s, 'pausa', _hoy_txt(), coalesce(p_objetivo, ''), '', 'no', coalesce(p_nota, ''), x, pid,
          coalesce((select max(uu.orden) from usuarios uu), 0) + 1);
  return k;
end $$;

-- ---------- lo que pide el gestor ----------
create or replace function public.gestor_usuarios() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return jsonb_build_object('central', '', 'perfiles', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', u.clave, 'nombre', coalesce(nullif(u.nombre, ''), nullif(p.nombre, ''), u.clave), 'hoja', u.hoja,
      'fijo', u.fijo, 'gestor', coalesce(p.gestor, false),
      'correos', case when u.fijo then (case when coalesce(p.correo, '') <> '' then jsonb_build_array(lower(p.correo)) else '[]'::jsonb end)
                      else to_jsonb(_correos(u.correo)) end,
      'servicio', case when u.servicio in ('entreno', 'dieta', 'completo') then u.servicio else 'completo' end,
      'estado', case when u.fijo then 'activo' else coalesce(nullif(u.estado, ''), 'activo') end,
      'inicio', u.inicio, 'objetivo', u.objetivo, 'compartida', u.compartida, 'notas', u.notas,
      'sexo', case when lower(left(u.sexo, 1)) in ('h', 'm') then lower(left(u.sexo, 1)) else '' end
    ) order by u.orden, u.clave)
    from usuarios u left join perfiles p on p.id = u.perfil_id), '[]'::jsonb));
end $$;

create or replace function public.gestor_ficha(p_clave text, campos jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare u usuarios; c text; cs text[]; d text;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into u from usuarios where clave = lower(p_clave);
  if not found then raise exception 'perfil desconocido'; end if;
  if campos ? 'servicio' then
    if campos->>'servicio' not in ('entreno', 'dieta', 'completo') then raise exception 'servicio no válido'; end if;
    u.servicio := campos->>'servicio';
  end if;
  if campos ? 'inicio' then u.inicio := coalesce(campos->>'inicio', ''); end if;
  if campos ? 'objetivo' then u.objetivo := coalesce(campos->>'objetivo', ''); end if;
  if campos ? 'notas' then u.notas := coalesce(campos->>'notas', ''); end if;
  if campos ? 'sexo' then u.sexo := case when lower(left(coalesce(campos->>'sexo', ''), 1)) in ('h', 'm') then lower(left(campos->>'sexo', 1)) else '' end; end if;
  if not u.fijo then
    if coalesce(trim(campos->>'nombre'), '') <> '' then u.nombre := trim(campos->>'nombre'); end if;
    if campos ? 'estado' then
      if campos->>'estado' not in ('activo', 'pausa', 'baja') then raise exception 'estado no válido'; end if;
      u.estado := campos->>'estado';
    end if;
    if campos ? 'correo' then
      cs := _correos(campos->>'correo');
      foreach c in array cs loop
        if c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido'; end if;
        d := _dueno_correo(c);
        if d is not null and d <> u.clave then raise exception 'el correo % ya es de otro usuario', c; end if;
      end loop;
      u.correo := array_to_string(cs, ', ');
      if array_length(cs, 1) > 0 then
        u.perfil_id := coalesce((select pf.id from perfiles pf where lower(pf.correo) = cs[1] limit 1), u.perfil_id);
      end if;
    end if;
  end if;
  update usuarios set servicio = u.servicio, inicio = u.inicio, objetivo = u.objetivo, notas = u.notas, sexo = u.sexo,
         nombre = u.nombre, estado = u.estado, correo = u.correo, perfil_id = u.perfil_id, actualizado_en = now()
   where clave = u.clave;
  -- En la base, el estado, el servicio y el nombre van a la par
  if not u.fijo and u.perfil_id is not null then
    update perfiles set estado = u.estado::estado_perfil, servicio = u.servicio::servicio, nombre = u.nombre where id = u.perfil_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.gestor_baja(p_clave text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare u usuarios;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into u from usuarios where clave = lower(p_clave);
  if not found then raise exception 'perfil desconocido'; end if;
  if u.fijo then raise exception 'ese usuario es fijo: no se da de baja desde aquí'; end if;
  update usuarios set estado = 'baja', actualizado_en = now() where clave = u.clave;
  if u.perfil_id is not null then update perfiles set estado = 'baja' where id = u.perfil_id; end if;
  return jsonb_build_object('ok', true);
end $$;

/* Alta sin hoja (vive en la base). El alta con hoja copia una hoja de Google: sigue en el script. */
create or replace function public.gestor_alta(j jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare v_nombre text := trim(coalesce(j->>'nombre', '')); v_correo text := lower(trim(coalesce(j->>'correo', ''))); k text;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  if v_nombre = '' then raise exception 'falta el nombre'; end if;
  if v_correo = '' then raise exception 'sin hoja hace falta su correo de Google: es por donde entra'; end if;
  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido'; end if;
  if _dueno_correo(v_correo) is not null then raise exception 'ese correo ya tiene acceso'; end if;
  k := _alta(v_correo, v_nombre, j->>'servicio', coalesce(j->>'notas', ''), coalesce(j->>'sexo', ''), coalesce(j->>'objetivo', ''));
  return jsonb_build_object('ok', true, 'id', k, 'hoja', '', 'sinHoja', true, 'estado', 'pausa', 'avisos', '[]'::jsonb);
end $$;

create or replace function public.gestor_invita(p_nombre text, p_servicio text, p_dias int) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare cod text := _cod_nuevo();
        s text := case when p_servicio in ('entreno', 'dieta', 'completo') then p_servicio else 'completo' end;
        cad timestamptz := now() + make_interval(days => least(60, greatest(1, coalesce(p_dias, 14))));
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'falta el nombre'; end if;
  insert into invitaciones (huella, nombre, servicio, caduca) values (_huella(cod), trim(p_nombre), s, cad);
  return jsonb_build_object('ok', true, 'codigo', cod, 'caduca', (extract(epoch from cad) * 1000)::bigint,
                            'nombre', trim(p_nombre), 'servicio', s);
end $$;

create or replace function public.gestor_invitaciones() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return jsonb_build_object('lista', coalesce((select jsonb_agg(jsonb_build_object(
      'h', huella, 'nombre', nombre, 'servicio', servicio,
      'caduca', coalesce((extract(epoch from caduca) * 1000)::bigint, 0),
      'usada', coalesce((extract(epoch from usada) * 1000)::bigint, 0),
      'creada', (extract(epoch from creada) * 1000)::bigint, 'id', coalesce(clave, '')) order by creada desc)
    from invitaciones), '[]'::jsonb));
end $$;

create or replace function public.gestor_invita_baja(p_h text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  delete from invitaciones where huella = p_h;
  if not found then raise exception 'invitación desconocida'; end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.gestor_enlace(p_nuevo boolean default false, p_on boolean default null) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare e enlace_alta;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into e from enlace_alta where id = 1;
  if not found then insert into enlace_alta (id, codigo) values (1, _cod_nuevo()) returning * into e;
  elsif p_nuevo then update enlace_alta set codigo = _cod_nuevo(), activo = true where id = 1 returning * into e; end if;
  if p_on is not null then update enlace_alta set activo = p_on where id = 1 returning * into e; end if;
  return jsonb_build_object('ok', true, 'codigo', e.codigo, 'on', e.activo, 'altas', e.altas,
                            'ultima', coalesce((extract(epoch from e.ultima) * 1000)::bigint, 0));
end $$;

/* Canje al entrar con Google con un enlace de invitación. Solo lo llama la función
   «canjea» (edge), después de comprobar el token de Google; nunca la app directamente.
   Devuelve: ok (cuenta creada), ya (ese correo ya tenía acceso) o desconocida. */
create or replace function public.canjea_invitacion(p_cod text, p_correo text, p_nombre text) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare e enlace_alta; i invitaciones; k text; nom text; c text := lower(trim(coalesce(p_correo, '')));
begin
  if c = '' or length(coalesce(p_cod, '')) < 16 then return jsonb_build_object('r', 'desconocida'); end if;
  nom := coalesce(nullif(trim(p_nombre), ''), split_part(c, '@', 1));
  select * into e from enlace_alta where id = 1 for update;
  if found and e.activo and e.codigo = p_cod then
    if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
    k := _alta(c, nom, 'completo', 'Alta por enlace · pendiente de aprobar');
    update enlace_alta set altas = altas + 1, ultima = now() where id = 1;
    return jsonb_build_object('r', 'ok', 'id', k);
  end if;
  select * into i from invitaciones where huella = _huella(p_cod) for update;
  if not found or i.usada is not null or (i.caduca is not null and i.caduca < now()) then
    return jsonb_build_object('r', 'desconocida');
  end if;
  if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
  k := _alta(c, coalesce(nullif(i.nombre, ''), nom), i.servicio, 'Alta por invitación');
  update invitaciones set usada = now(), clave = k where huella = i.huella;
  return jsonb_build_object('r', 'ok', 'id', k);
end $$;

-- ---------- permisos ----------
revoke all on function public._hoy_txt(), public._cod_nuevo(), public._huella(text), public._correos(text),
  public._clave_nueva(text), public._dueno_correo(text), public._alta(text, text, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.gestor_usuarios(), public.gestor_ficha(text, jsonb), public.gestor_baja(text),
  public.gestor_alta(jsonb), public.gestor_invita(text, text, int), public.gestor_invitaciones(),
  public.gestor_invita_baja(text), public.gestor_enlace(boolean, boolean) from public, anon;
grant execute on function public.gestor_usuarios(), public.gestor_ficha(text, jsonb), public.gestor_baja(text),
  public.gestor_alta(jsonb), public.gestor_invita(text, text, int), public.gestor_invitaciones(),
  public.gestor_invita_baja(text), public.gestor_enlace(boolean, boolean) to authenticated;
revoke all on function public.canjea_invitacion(text, text, text) from public, anon, authenticated;
grant execute on function public.canjea_invitacion(text, text, text) to service_role;

-- Ajustes que no son secretos y que lee la función edge «canjea» con la llave de servicio
-- (p. ej. el identificador de cliente de Google). Sin políticas: no se leen desde la app.
create table if not exists public.ajustes (
  clave text primary key,
  valor text not null default ''
);
alter table public.ajustes enable row level security;
