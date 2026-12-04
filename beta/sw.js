/* Service worker: la app abre al instante con la copia guardada y se pone al día por detrás.
   - Archivos de la app: copia primero; en paralelo se pide a la red y se guarda la nueva para la próxima vez.
     El aviso de versión nueva de la app (que pide «?v=…» directo a la red) avisa cuando hay otra versión.
   - Las llamadas a la hoja, a Google y a la base nunca pasan por aquí. */
const CACHE = 'tracker-beta-v5';
const ASSETS = ['./', './index.html', './manifest.webmanifest',
                './icon-192.png', './icon-512.png', './icon-maskable-512.png',
                './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || /google|googleusercontent|supabase/i.test(url.hostname)) return;
  if (url.origin !== location.origin) return;
  // Comprobación de versión y recarga tras actualizar («?v=…»): directo a la red, sin guardar copia
  if (url.searchParams.has('v')) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardada = await c.match(e.request) || (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
    const red = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; });
    if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
    return red.catch(() => caches.match('./index.html'));
  }));
});

/* ---- Avisos push (fin del descanso) ----
   El aviso lo manda el servidor: en iPhone la app no puede programar nada
   por su cuenta cuando está cerrada. Aquí solo se pinta lo que llega. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { cuerpo: e.data ? e.data.text() : '' }; }
  const titulo = d.titulo || 'Tracker';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.cuerpo || '',
    tag: d.tag || 'tracker',
    renotify: true,
    icon: './icon-192.png',
    badge: './icon-192.png',
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const destino = new URL((e.notification.data && e.notification.data.url) || './', self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(destino);
  }));
});
