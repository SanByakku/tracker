// Avisos push de la app: clave pública, alta de suscripción y envío.
//
// Por qué así:
// - npm:web-push no corre en Deno (usa el crypto de Node), así que va con
//   jsr:@negrel/webpush, que usa solo Web Crypto.
// - Las claves VAPID las crea esta función la primera vez y viven en la tabla
//   push_claves, que no tiene políticas: solo la llave de servicio la lee.
//   Así la privada no pasa por ningún sitio más.
//
// Acciones (POST {accion:…}):
//   clave      -> {publica}            la clave pública para suscribirse
//   suscribe   -> {ok}                 guarda la suscripción de quien llama
//   baja       -> {ok}                 la quita
//   prueba     -> {enviados, fallos}   manda un aviso de prueba a sus móviles
//   programa   -> {id} | {no:…}        aviso para dentro de N segundos (fin del descanso)
//   rescata    -> {revisados,enviados}  los que perdieron un salto (solo llave de servicio)
//   cancela    -> {ok}                 lo anula antes de que salga
import { createClient } from 'jsr:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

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
/* Quien llama con la llave de servicio (pg_cron o la propia función): va en «apikey». */
function esServicio(req: Request): boolean {
  const a = req.headers.get('apikey') || '';
  const b = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  return LLAVES.some((k) => k && (a === k || b === k));
}
const SERVICIO = LLAVES[0];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

const admin = () => createClient(URL_SB, SERVICIO, { auth: { persistSession: false } });

/* Lee las claves VAPID; si no hay, las crea. Solo con la llave de servicio. */
async function claves() {
  const sb = admin();
  const { data } = await sb.from('push_claves').select('publica,privada').eq('id', 1).maybeSingle();
  if (data?.publica && data?.privada) return data;
  const nuevas = await webpush.generateVapidKeys({ extractable: true });
  const exp = await webpush.exportVapidKeys(nuevas);
  const fila = { id: 1, publica: JSON.stringify(exp.publicKey), privada: JSON.stringify(exp.privateKey) };
  const { error } = await sb.from('push_claves').insert(fila);
  if (error) {   // carrera: otra llamada las creó antes
    const { data: ya } = await sb.from('push_claves').select('publica,privada').eq('id', 1).single();
    return ya!;
  }
  return fila;
}

/* La clave pública que necesita el navegador, en bytes (base64url) */
async function publicaBytes() {
  const c = await claves();
  const vk = await webpush.importVapidKeys(
    { publicKey: JSON.parse(c.publica), privateKey: JSON.parse(c.privada) },
    { extractable: true },
  );
  return webpush.exportApplicationServerKey(vk);
}

async function quienLlama(req: Request) {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const sb = createClient(URL_SB, SERVICIO, {
    auth: { persistSession: false },
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: p } = await admin().from('perfiles').select('id,nombre,estado').eq('auth_id', user.id).maybeSingle();
  // 17/12 · quien está de baja ya no puede usar los avisos
  if (!p?.id || p.estado === 'baja') return null;
  return { perfil: p.id as string, nombre: (p.nombre as string) || '' };
}

/* Solo se mandan avisos a los servicios de push de los navegadores (Apple, Google,
   Mozilla y Microsoft), por https. Nada de direcciones internas ni de terceros. */
function endpointValido(u: string) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:' || x.port) return false;
    return /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(x.hostname);
  } catch { return false; }
}

/* El reloj de pared de la funcion es 150 s en plan gratuito, asi que una sola
   invocacion no puede esperar un descanso de 4 minutos. Se encadena: espera
   SALTO segundos y, si aun falta, se llama a si misma para seguir. Esperar no
   gasta CPU (el tope de CPU son 2 s), solo reloj. */
const SALTO = 110;
const TOPE = 30 * 60;   // nada de esperas absurdas

/* Manda un aviso a todos los moviles de un perfil. Devuelve cuantos salieron. */
// tag: en el móvil, un aviso sustituye al anterior del mismo tipo, y solo a ese
async function manda(perfil: string, titulo: string, cuerpo: string, tag = 'descanso') {
  const sb = admin();
  const { data: subs } = await sb.from('push_subs').select('endpoint,p256dh,auth').eq('perfil_id', perfil);
  if (!subs?.length) return { enviados: 0, fallos: ['sin suscripcion'] };
  const c = await claves();
  const vk = await webpush.importVapidKeys({ publicKey: JSON.parse(c.publica), privateKey: JSON.parse(c.privada) });
  const app = await webpush.ApplicationServer.new({ contactInformation: Deno.env.get('VAPID_CONTACTO') ?? 'https://sanbyakku.github.io/tracker/', vapidKeys: vk });
  const carga = JSON.stringify({ titulo, cuerpo, tag });
  let enviados = 0; const fallos: string[] = [];
  for (const s of subs) {
    if (!endpointValido(String(s.endpoint))) { fallos.push('dirección no válida'); continue; }
    try {
      await app.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(carga, {});
      enviados++;
      await sb.from('push_subs').update({ ultimo_ok: new Date().toISOString() }).eq('endpoint', s.endpoint);
    } catch (e) {
      const m = String((e as Error)?.message || e);
      const cod = (m.match(/\b(4\d\d|5\d\d)\b/) || [])[1];
      fallos.push(cod ? 'error ' + cod : 'error');                 // sin texto de terceros
      if (/40[48]|410|gone|not found/i.test(m)) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
    }
  }
  return { enviados, fallos };
}

/* Espera a que llegue la hora del aviso y lo manda. Si falta mas de un salto,
   duerme un salto y se pasa el testigo a otra invocacion: asi un descanso de
   4 minutos no choca con el reloj de pared de una sola. */
async function espera(id: string) {
  const sb = admin();
  const { data: fila } = await sb.from('push_avisos')
    .select('perfil_id,enviar_en,texto,estado').eq('id', id).maybeSingle();
  if (!fila || fila.estado !== 'pendiente') return;             // anulado o ya ido
  const falta = (new Date(fila.enviar_en as string).getTime() - Date.now()) / 1000;
  if (falta > SALTO) {
    await new Promise((r) => setTimeout(r, SALTO * 1000));
    const { data: sigue } = await sb.from('push_avisos').select('estado').eq('id', id).maybeSingle();
    if (!sigue || sigue.estado !== 'pendiente') return;         // lo anularon mientras dormia
    for (let i = 0; i < 2; i++) {                               // el testigo, con un reintento
      try {
        const r = await fetch(`${URL_SB}/functions/v1/push`, {
          method: 'POST',
          headers: { apikey: SERVICIO, 'Content-Type': 'application/json' },
          body: JSON.stringify({ accion: 'sigue', id }),
        });
        if (r.ok) return;
      } catch (_e) { /* reintenta */ }
    }
    return;
  }
  if (falta > 0) await new Promise((r) => setTimeout(r, falta * 1000));
  const { data: ahora } = await sb.from('push_avisos').select('estado,texto').eq('id', id).maybeSingle();
  if (!ahora || ahora.estado !== 'pendiente') return;
  // La reclamacion tiene que comprobar que la gano. Si no, dos trabajadores
  // (la cadena de saltos y el rescate del cron) mandarian el mismo aviso dos
  // veces: los dos pasaban el update sin mirar si habia tocado alguna fila.
  const { data: mio } = await sb.from('push_avisos')
    .update({ estado: 'enviado' }).eq('id', id).eq('estado', 'pendiente').select('id');
  if (!mio?.length) return;                                     // lo cogio otro
  await manda(String(fila.perfil_id), 'Prepárate', String(ahora.texto || 'Siguiente serie.'));
}
function arranca(id: string) {
  if (!id) return;
  const t = espera(id).catch(() => {});
  // @ts-ignore: EdgeRuntime lo trae Supabase
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime.waitUntil) EdgeRuntime.waitUntil(t);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let cuerpo: Record<string, unknown> = {};
  try { cuerpo = await req.json(); } catch { /* vacío */ }
  const accion = String(cuerpo.accion || '');

  try {
    if (accion === 'clave') return json({ publica: await publicaBytes() });

    /* Siguiente salto de una espera larga. Va antes del control de usuario:
       la funcion se llama a si misma con la llave de servicio, no como nadie. */
    if (accion === 'sigue') {
      if (!esServicio(req)) return json({ error: 'no' }, 401);
      arranca(String(cuerpo.id || ''));
      return json({ ok: true });
    }

    /* Rescate: manda los avisos que se quedaron en 'pendiente' pasada su hora,
       que son los que perdieron un salto de la cadena. Lo llama pg_cron cada
       minuto a traves de rescata_avisos() (migracion 046), con la llave de
       servicio, asi que va antes del control de usuario como 'sigue'.

       No sustituye a la cadena de saltos: un cron por minuto no sirve para el
       fin de un descanso. Es la red de seguridad, y tambien la salida de lo
       programado (dia de check), que solo inserta la fila. */
    if (accion === 'rescata') {
      if (!esServicio(req)) return json({ error: 'no' }, 401);
      const sb = admin();
      const limite = new Date(Date.now() - 30 * 1000).toISOString();
      const { data: viejos } = await sb.from('push_avisos')
        .select('id,perfil_id,texto,tipo').eq('estado', 'pendiente').lte('enviar_en', limite)
        .order('enviar_en').limit(50);
      let enviados = 0, perdidos = 0;
      for (const a of viejos || []) {
        const { data: mio } = await sb.from('push_avisos')
          .update({ estado: 'enviado' }).eq('id', a.id).eq('estado', 'pendiente').select('id');
        if (!mio?.length) continue;                              // lo cogio la cadena
        const r = await manda(String(a.perfil_id), 'Tracker', String(a.texto || 'Te toca algo.'), String(a.tipo || 'descanso'));
        if (r.enviados) enviados++; else perdidos++;
      }
      return json({ revisados: (viejos || []).length, enviados, perdidos });
    }

    const yo = await quienLlama(req);
    if (!yo) return json({ error: 'Entra con Google para activar los avisos.' }, 401);

    /* 17/12 · Topes por persona y hora (migración 076): 240 peticiones en total
       y 10 pruebas. Si se pasa, se corta con 429. */
    {
      const sb = admin();
      const t1 = await sb.rpc('limita', { p_clave: 'push:' + yo.perfil, p_max: 240, p_minutos: 60 });
      const t2 = accion === 'prueba' ? await sb.rpc('limita', { p_clave: 'pushprueba:' + yo.perfil, p_max: 10, p_minutos: 60 }) : { error: null };
      if (t1.error || t2.error) return json({ error: 'Demasiadas peticiones de avisos. Prueba dentro de un rato.' }, 429);
    }

    if (accion === 'suscribe') {
      const s = cuerpo.sub as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
      if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth) return json({ error: 'suscripción incompleta' }, 400);
      if (!endpointValido(s.endpoint)) return json({ error: 'dirección de avisos no válida' }, 400);
      const { error } = await admin().from('push_subs').upsert({
        perfil_id: yo.perfil, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth,
        agente: String(cuerpo.agente || '').slice(0, 200),
      }, { onConflict: 'endpoint' });
      if (error) { console.error('suscribe', error.message); return json({ error: 'no se ha podido guardar la suscripción' }, 400); }
      return json({ ok: true });
    }

    if (accion === 'baja') {
      const ep = String(cuerpo.endpoint || '');
      if (ep) await admin().from('push_subs').delete().eq('perfil_id', yo.perfil).eq('endpoint', ep);
      return json({ ok: true });
    }

    if (accion === 'prueba') {
      const r = await manda(yo.perfil, 'Prueba de avisos',
        String(cuerpo.texto || 'Si lees esto con la app cerrada, funciona.'));
      if (!r.enviados && r.fallos[0] === 'sin suscripcion')
        return json({ error: 'Este móvil todavía no tiene los avisos activados.' }, 400);
      return json(r);
    }

    /* Aviso para dentro de N segundos. Se responde al momento y la espera va
       por detras, encadenando saltos si el descanso es largo. */
    if (accion === 'programa') {
      const en = Math.round(Number(cuerpo.en) || 0);
      if (!(en > 5)) return json({ no: 'corto' });
      if (en > TOPE) return json({ no: 'largo', tope: TOPE });
      const sb = admin();
      // Una persona solo puede tener un aviso de descanso esperando: si la app
      // pidio otro antes y no le dio tiempo a anularlo, se anula aqui.
      // Solo los de descanso: el aviso de acceso y el de check no se tocan (tipo lo pone la base, 077)
      await sb.from('push_avisos').update({ estado: 'cancelado' })
        .eq('perfil_id', yo.perfil).eq('estado', 'pendiente').eq('tipo', 'descanso');
      const cuando = new Date(Date.now() + en * 1000).toISOString();
      const { data, error } = await sb.from('push_avisos')
        .insert({ perfil_id: yo.perfil, enviar_en: cuando, texto: String(cuerpo.texto || '').slice(0, 160) })
        .select('id').single();
      if (error || !data) { console.error('programa', error?.message); return json({ error: 'no se ha podido programar' }, 400); }
      arranca(String(data.id));
      return json({ id: data.id, en });
    }

    if (accion === 'cancela') {
      const id = String(cuerpo.id || '');
      if (id) await admin().from('push_avisos').update({ estado: 'cancelado' })
        .eq('id', id).eq('perfil_id', yo.perfil).eq('estado', 'pendiente').eq('tipo', 'descanso');
      return json({ ok: true });
    }

    return json({ error: 'acción desconocida' }, 400);
  } catch (e) {
    console.error('push', String((e as Error)?.message || e));
    return json({ error: 'error interno' }, 500);
  }
});

