-- 069 · peso pautado en las series (estaciones: balón, trineo, farmers). Solo añade.
alter table public.series_prescritas add column if not exists peso numeric;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='series_prescritas_peso_valido') then
    alter table public.series_prescritas add constraint series_prescritas_peso_valido check (peso is null or peso >= 0);
  end if; end $$;
