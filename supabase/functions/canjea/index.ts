// Canje de una invitación al entrar con Google (paso 5, fase B).
//
// Quien abre un enlace de invitación todavía no existe en la base, y la base no
// deja entrar a nadie que no esté dado de alta (disparador «solo_dados_de_alta»).
// Esta función comprueba con Google que el token es bueno y de esta aplicación,
// y canjea la invitación en la base (canjea_invitacion). Después, la app entra
// en la base con ese mismo token como cualquier otro.
//
// POST {id_token, inv} -> {r: 'ok'|'ya'|'desconocida'} | {error}
// La comprobación es la misma que hacía el script (entraGoogle_): audiencia,
// emisor, correo verificado y caducidad.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
/* Llave de servicio: la nueva (sb_secret_…, en SUPABASE_SECRET_KEYS). La antigua
   (SUPABASE_SERVICE_ROLE_KEY) solo se usa si la nueva no está. 17/12/2026. */
function llavesServicio(): string[] {
  const l: string[] = [];
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); for (const v of Object.values(k)) if (typeof v === 'string' && v) l.push(v); } catch { /* sin llaves nuevas */ }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (vieja && (!l.length || vieja.startsWith('sb_secret_')) && !l.includes(vieja)) l.push(vieja);
  return l;
}
const LLAVES = llavesServicio();
const SERVICIO = LLAVES[0];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'solo POST' }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    const idt = String(b.id_token || ''), inv = String(b.inv || '').trim();
    if (!idt || inv.length < 16) return json({ r: 'desconocida' });
    const g = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idt));
    if (!g.ok) return json({ error: 'Google no reconoce ese inicio de sesión' }, 401);
    const t = await g.json();
    const sb = createClient(URL_SB, SERVICIO, { auth: { persistSession: false } });
    // El identificador de cliente de Google (público) vive en la tabla «ajustes»
    const aj = await sb.from('ajustes').select('valor').eq('clave', 'google_client_id').maybeSingle();
    const CLIENTE = (aj.data && aj.data.valor) || '';
    if (!CLIENTE) return json({ error: 'la entrada con Google no está configurada' }, 500);
    if (t.aud !== CLIENTE) return json({ error: 'inicio de sesión de otra aplicación' }, 401);
    if (t.iss !== 'accounts.google.com' && t.iss !== 'https://accounts.google.com') return json({ error: 'emisor no válido' }, 401);
    if (String(t.email_verified) !== 'true') return json({ error: 'correo sin verificar' }, 401);
    if (Number(t.exp) * 1000 < Date.now()) return json({ error: 'inicio de sesión caducado' }, 401);
    const { data, error } = await sb.rpc('canjea_invitacion', {
      p_cod: inv, p_correo: String(t.email).toLowerCase(), p_nombre: String(t.name || ''),
    });
    if (error) {
      console.error('canjea', error.message);
      // 17/12 · el tope de intentos (076/077) se dice claro; lo demás, genérico
      if (/demasiadas peticiones/.test(error.message)) return json({ error: 'Demasiados intentos. Prueba dentro de una hora.' }, 429);
      return json({ error: 'No se ha podido canjear la invitación.' }, 500);
    }
    return json({ r: (data && data.r) || 'desconocida' });
  } catch (e) {
    console.error('canjea', (e as Error)?.message || String(e));
    return json({ error: 'error interno' }, 500);
  }
});

