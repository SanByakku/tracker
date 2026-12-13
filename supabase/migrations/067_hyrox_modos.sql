-- 067 · V2.0 tanda B · modos de ejercicio y métricas de carrera/estación (13/12/2026). Solo añade.
alter table public.ejercicios add column if not exists modo text not null default 'fuerza';
do $$ begin
  if not exists (select 1 from pg_constraint where conname='ejercicios_modo_valido') then
    alter table public.ejercicios add constraint ejercicios_modo_valido check (modo in ('fuerza','cardio','estacion'));
  end if; end $$;

alter table public.biblioteca add column if not exists modo text not null default 'fuerza';
alter table public.biblioteca add column if not exists campos text[];      -- qué casillas pide: peso, reps, rir, distancia, tiempo, pulso, esfuerzo
alter table public.biblioteca add column if not exists defectos jsonb;     -- p. ej. pesos oficiales por categoría y distancia de competición
do $$ begin
  if not exists (select 1 from pg_constraint where conname='biblioteca_modo_valido') then
    alter table public.biblioteca add constraint biblioteca_modo_valido check (modo in ('fuerza','cardio','estacion'));
  end if; end $$;

alter table public.series_prescritas add column if not exists distancia numeric;   -- metros
alter table public.series_prescritas add column if not exists tiempo numeric;      -- segundos
alter table public.series_prescritas add column if not exists pulso integer;       -- ppm medias
alter table public.series_prescritas add column if not exists esfuerzo numeric;    -- RPE 1-10
alter table public.series add column if not exists distancia numeric;
alter table public.series add column if not exists tiempo numeric;
alter table public.series add column if not exists pulso integer;
alter table public.series add column if not exists esfuerzo numeric;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='series_metricas_validas') then
    alter table public.series add constraint series_metricas_validas check (
      (distancia is null or distancia >= 0) and (tiempo is null or tiempo >= 0)
      and (pulso is null or pulso between 30 and 250) and (esfuerzo is null or esfuerzo between 1 and 10));
  end if;
  if not exists (select 1 from pg_constraint where conname='series_prescritas_metricas_validas') then
    alter table public.series_prescritas add constraint series_prescritas_metricas_validas check (
      (distancia is null or distancia >= 0) and (tiempo is null or tiempo >= 0)
      and (pulso is null or pulso between 30 and 250) and (esfuerzo is null or esfuerzo between 1 and 10));
  end if; end $$;

-- Las ocho estaciones y la carrera, con los pesos oficiales (temporada 25/26) como valor por defecto.
-- Pesos en kg; trineos con el trineo incluido; farmers por mano. Distancias de competición en metros.
insert into public.biblioteca (nombre, grupo, modo, campos, defectos)
select v.nombre, 'Hyrox', v.modo, v.campos, v.defectos::jsonb
from (values
  ('Carrera','cardio',array['distancia','tiempo','pulso','esfuerzo'],'{"distancia":1000}'),
  ('SkiErg','estacion',array['distancia','tiempo'],'{"distancia":1000}'),
  ('Empuje de trineo','estacion',array['distancia','tiempo','peso'],'{"distancia":50,"peso":{"open_m":102,"open_h":152,"pro_m":152,"pro_h":202}}'),
  ('Arrastre de trineo','estacion',array['distancia','tiempo','peso'],'{"distancia":50,"peso":{"open_m":78,"open_h":103,"pro_m":103,"pro_h":153}}'),
  ('Burpee broad jump','estacion',array['distancia','tiempo','reps'],'{"distancia":80}'),
  ('Remo','estacion',array['distancia','tiempo'],'{"distancia":1000}'),
  ('Farmers carry','estacion',array['distancia','tiempo','peso'],'{"distancia":200,"peso":{"open_m":16,"open_h":24,"pro_m":24,"pro_h":32}}'),
  ('Zancadas con sandbag','estacion',array['distancia','tiempo','peso'],'{"distancia":100,"peso":{"open_m":10,"open_h":20,"pro_m":20,"pro_h":30}}'),
  ('Wall balls','estacion',array['reps','tiempo','peso'],'{"reps":{"open_m":75,"open_h":100,"pro_m":100,"pro_h":100},"peso":{"open_m":4,"open_h":6,"pro_m":6,"pro_h":9}}')
) as v(nombre, modo, campos, defectos)
where not exists (select 1 from public.biblioteca b where lower(b.nombre) = lower(v.nombre) and b.grupo = 'Hyrox');
