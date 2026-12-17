-- 080 · El rescate de avisos manda la llave nueva (sb_secret_…) solo en «apikey».
-- Las llaves nuevas no son JWT: en «Authorization: Bearer» la plataforma las rechaza
-- en cuanto se apaguen las antiguas. La función push ya la acepta en «apikey» (v9).
create or replace function public.rescata_avisos() returns jsonb
language plpgsql security definer set search_path = public, extensions, vault as $$
declare
  MARGEN constant int := 60;   -- segundos de cortesia para la cadena de saltos
  llave text; destino text; cuantos int;
begin
  select count(*) into cuantos from push_avisos
   where estado = 'pendiente' and enviar_en <= now() - make_interval(secs => MARGEN);
  if cuantos = 0 then return jsonb_build_object('rescatados', 0); end if;
  select decrypted_secret into llave from vault.decrypted_secrets where name = 'service_key';
  select decrypted_secret into destino from vault.decrypted_secrets where name = 'functions_url';
  if llave is null or destino is null then
    return jsonb_build_object('rescatados', 0, 'falta', 'pon service_key y functions_url en el Vault');
  end if;
  perform net.http_post(
    url := destino || '/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', llave),
    body := jsonb_build_object('accion', 'rescata'),
    timeout_milliseconds := 20000);
  return jsonb_build_object('pendientes', cuantos, 'llamada', true);
end; $$;
