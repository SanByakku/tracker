-- 089 · Aviso de comida (20/12/2026, BUILD 143)
-- Cada persona pone en su Dieta a qué hora quiere que le avise el móvil de cada
-- comida. Las horas van en avisos_comida.horas, por número de comida:
--   {"1": "08:00", "3": "14:30", "4": ""}   ('' = sin aviso)
-- Cada 5 minutos avisa_comidas() mete en push_avisos las que tocan y el rescate
-- de siempre (rescata-avisos) las manda. Una vez al día por comida, como mucho.
-- Solo horas: aquí no hay alimentos, cantidades ni datos de salud.

create table if not exists public.avisos_comida (
  perfil_id   uuid primary key references public.perfiles(id) on delete cascade,
  horas       jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now(),
  constraint avisos_comida_horas_obj check (jsonb_typeof(horas) = 'object')
);
alter table public.avisos_comida enable row level security;
drop policy if exists avisos_comida_mios on public.avisos_comida;
create policy avisos_comida_mios on public.avisos_comida for all to authenticated
  using (perfil_id = (select mi_perfil())) with check (perfil_id = (select mi_perfil()));
revoke all on public.avisos_comida from anon;
grant select, insert, update on public.avisos_comida to authenticated;

-- El tipo nuevo de aviso: se amplía la lista, no se quita ninguno
alter table public.push_avisos drop constraint if exists push_avisos_tipo_chk;
alter table public.push_avisos add constraint push_avisos_tipo_chk
  check (tipo in ('descanso','acceso','check','comida'));

-- Solo avisa de las comidas que existen en la dieta vigente para el tipo de día.
-- El tipo sale de lo apuntado hoy (dia_dieta). Si aún no hay nada apuntado y la
-- comida es solo de un tipo de día, el aviso lo dice: «…, si hoy es Entreno.»
-- Se miran hoy y ayer para no perder las horas pegadas a medianoche.
create or replace function public.avisa_comidas(p_ahora timestamptz default now())
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  VENTANA constant interval := interval '10 minutes';   -- el cron pasa cada 5: así no se pierde ninguna
  v_local timestamp := p_ahora at time zone 'Europe/Madrid';
  metidos int := 0;
begin
  with h as (
    select a.perfil_id, e.key as n, (e.value #>> '{}')::time as hora
      from avisos_comida a, jsonb_each(a.horas) e
     where jsonb_typeof(e.value) = 'string'
       and (e.value #>> '{}') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       and e.key ~ '^[0-9]{1,2}$'),
  toca as (
    select h.perfil_id, h.n, d.dia, d.dia + h.hora as momento
      from h, (values (v_local::date), (v_local::date - 1)) d(dia)
     where d.dia + h.hora <= v_local and d.dia + h.hora > v_local - VENTANA
       and exists (select 1 from push_subs s where s.perfil_id = h.perfil_id)
       and not exists (select 1 from push_avisos p
                        where p.perfil_id = h.perfil_id and p.tipo = 'comida'
                          and p.texto ~ ('^Toca la comida ' || h.n || '[.,]')
                          and (p.enviar_en at time zone 'Europe/Madrid') >= d.dia + h.hora)),
  con as (
    select t.perfil_id, t.n, t.momento, x.tipos,
           (select dd.tipo_dia::text from dia_dieta dd where dd.perfil_id = t.perfil_id and dd.fecha = t.dia) as hoy_es
      from toca t
      cross join lateral (
        select array_agg(distinct i.tipo_dia::text) as tipos
          from comidas c join items i on i.comida_id = c.id
         where c.nombre ~* ('^\s*comida\s+' || t.n || '\M')
           and c.dieta_id = (select dt.id from dietas dt
                              where dt.perfil_id = t.perfil_id and dt.tipo = 'dieta' and dt.origen = 'gestor'
                                and dt.vigente_desde <= t.dia
                              order by dt.vigente_desde desc, dt.creada_en desc limit 1)) x
     where x.tipos is not null)
  insert into push_avisos (perfil_id, enviar_en, texto, tipo)
  select perfil_id, p_ahora,
         'Toca la comida ' || n || case
           when hoy_es is not null or 'ambos' = any(tipos) or tipos @> array['entreno','descanso'] then '.'
           when 'entreno'  = any(tipos) then ', si hoy es Entreno.'
           when 'descanso' = any(tipos) then ', si hoy es Rest.'
           else ', si hoy te toca.' end, 'comida'
    from con
   where hoy_es is null or 'ambos' = any(tipos) or hoy_es = any(tipos);
  get diagnostics metidos = row_count;
  return jsonb_build_object('hora', to_char(v_local, 'HH24:MI'), 'avisados', metidos);
end;
$function$;
revoke all on function public.avisa_comidas(timestamptz) from public, anon, authenticated;

select cron.unschedule('aviso-comidas') where exists (select 1 from cron.job where jobname = 'aviso-comidas');
select cron.schedule('aviso-comidas', '*/5 * * * *', 'select public.avisa_comidas()');
