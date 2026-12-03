/* 022c — Día alto en el registro y en los objetivos
   Cambia dos checks para admitir 'alto'. Va aparte porque quita y vuelve a
   poner una restricción: hay que confirmarlo a mano. No toca datos. */
alter table dia_dieta drop constraint if exists dia_dieta_tipo_dia_check;
alter table dia_dieta add constraint dia_dieta_tipo_dia_check check (tipo_dia::text in ('entreno','descanso','alto'));
alter table objetivos drop constraint if exists objetivos_tipo_dia_check;
alter table objetivos add constraint objetivos_tipo_dia_check check (tipo_dia::text in ('entreno','descanso','alto'));
