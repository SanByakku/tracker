// copia-fuera · Entrega la última copia semanal de la base, comprimida, al
// script de Google «TRACKER · copias» del gestor, que la guarda en su Drive.
// Sin claves compartidas: el script se identifica con su token de Google, aquí
// se comprueba con Google que es de ESE script (AUD) y la base decide si el
// correo es de un gestor activo (respaldo_para).
import { createClient } from 'npm:@supabase/supabase-js@2';

const AUD = Deno.env.get('COPIA_AUD') || '868469184677-gjaj3erju2pv5lp6804539ovgajg5e62.apps.googleusercontent.com';
/* 17/12/2026: la llave nueva (sb_secret_…); la antigua solo si la nueva no está */
function llaveServicio(): string {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default; } catch { /* sin llaves nuevas */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}
const no = (s: number, m: string) => new Response(JSON.stringify({ error: m }), { status: s, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return no(405, 'solo POST');
  const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return no(401, 'falta el token de Google');
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok));
  if (!r.ok) return no(401, 'token de Google no válido');
  const g = await r.json();
  if (!/^(https:\/\/)?accounts\.google\.com$/.test(String(g.iss)) || String(g.email_verified) !== 'true' || !g.email) return no(401, 'token sin correo verificado');
  if (+g.exp * 1000 < Date.now()) return no(401, 'token caducado');
  if (g.aud !== AUD) return no(403, 'este token no es del script de copias');
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, llaveServicio(), { auth: { persistSession: false } });
  const { data, error } = await sb.rpc('respaldo_para', { correo: g.email });
  if (error) { console.error('copia-fuera:', error.message); return no(500, 'la base no ha dado la copia'); }
  if (!data) return no(403, 'ese correo no es de un gestor');
  const txt = JSON.stringify(data);
  const gz = new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'));
  const fecha = String(data.creada_en || '').slice(0, 10);
  return new Response(gz, { status: 200, headers: { 'Content-Type': 'application/gzip', 'X-Copia-Fecha': fecha, 'X-Copia-Tablas': String(Object.keys(data.tablas || {}).length), 'X-Copia-Bytes': String(txt.length) } });
});

