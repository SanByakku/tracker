-- 062 · Retención del registro de cambios (C3 de la auditoría del 11/12/2026).
-- Aprobado por el gestor el 12/12/2026: se guardan 90 días. Cada lunes a las 4:00 UTC,
-- una hora después de la copia semanal, se borra lo más antiguo.
create or replace function public.limpia_registro()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.registro where cuando < now() - interval '90 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.limpia_registro() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'limpia-registro';
select cron.schedule('limpia-registro', '0 4 * * 1', 'select public.limpia_registro()');
