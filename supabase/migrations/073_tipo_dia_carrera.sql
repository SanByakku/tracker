-- 14/12 · Tanda E: cuarto tipo de día de dieta, «Carrera larga» ('carrera')
alter table public.dia_dieta drop constraint dia_dieta_tipo_dia_check;
alter table public.dia_dieta add constraint dia_dieta_tipo_dia_check check (tipo_dia::text = any (array['entreno','descanso','alto','carrera']));
alter table public.objetivos drop constraint objetivos_tipo_dia_check;
alter table public.objetivos add constraint objetivos_tipo_dia_check check (tipo_dia::text = any (array['entreno','descanso','alto','carrera']));
-- 073b · el tipo enumerado también tiene que admitirlo (lo usan items, dia_dieta y objetivos)
alter type public.tipo_dia add value if not exists 'carrera';
