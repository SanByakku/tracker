/* ============================================================
   TRACKER XLIV — adaptador de datos a Supabase
   v2 · 02/12/2026
   ------------------------------------------------------------
   La app habla en filas y columnas de hoja de cálculo; la base, en sesiones
   y series. Este fichero traduce entre las dos sin tocar la app: intercepta
   las llamadas al script y, para los perfiles que ya viven en la base,
   responde él con la misma forma que daría el script.

   Qué va a la base: el entreno de los perfiles de SB_PERFILES («todo»,
   «load» y «write»). Todo lo demás (gestor, dieta, preferencias, otros
   perfiles) sigue yendo al script exactamente igual que en producción.

   Entrada: con Google. Se abre a la vez la sesión de la base y la del
   script, para que lo que no está en la base siga funcionando.
   ============================================================ */
(function () {
  'use strict';

  // Base de producción (proyecto «tracker»). El canal beta se retiró el
  // 09/12/2026; antes compartía esta misma base.
  var URL_SB = 'https://bjtokucrstzalmqctuvb.supabase.co';
  var KEY_SB = 'sb_publishable_LISs2t4UNKPm1ctdLShrXw_6lXg0qyH';
  var NMIC = 12;                         // microciclos por pestaña, como la hoja
  /* Qué perfil de la app es el de quien entra: se casa por nombre con su
     perfil de la base (mi_perfil) al pedir los perfiles. Sin correos ni IDs aquí. */
  var SB_PERFILES = {};               // id del perfil en la app → id en la base
  var PRE = 'tracker.';   // el canal beta, que usaba «trackerb.», se retiró
  var SESK = PRE + 'sb.sesion.v2', MODO = PRE + 'sb.modo.v2', MAPK = PRE + 'sb.perfiles.v2', PERFK = PRE + 'sb.perfresp.v1';
  try { SB_PERFILES = JSON.parse(localStorage.getItem(MAPK) || '{}') || {}; } catch (e) {}

  /* ---------- utilidades puras (también las usan las pruebas) ---------- */
  var MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  function fechaTxt(iso) {
    var p = String(iso || '').split('-');
    return p.length < 3 ? '' : String(parseInt(p[2], 10)) + MES[parseInt(p[1], 10) - 1];
  }
  function fechaIso(txt, hoy) {
    var m = String(txt || '').trim().match(/^(\d{1,2})\s*([A-Za-zÁÉÍÓÚáéíóú]{3})/);
    if (!m) return null;
    var mes = MES.indexOf(m[2].toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    if (mes < 0) return null;
    hoy = hoy || new Date();
    var y = hoy.getFullYear(), d = new Date(y, mes, parseInt(m[1], 10));
    if (d.getTime() > hoy.getTime() + 86400000 * 31) y--;
    return y + '-' + String(mes + 1).padStart(2, '0') + '-' + String(parseInt(m[1], 10)).padStart(2, '0');
  }
  function descTxt(s) { return s == null ? '' : (s % 60 === 0 ? (s / 60) + ' min' : s + ' s'); }
  function pesoTxt(r) {
    if (!r) return '';
    if (r.peso_texto != null && r.peso_texto !== '') return r.peso_texto;
    if (r.peso == null) return '';
    return String(Number(r.peso)).replace('.', ',');
  }
  function huella(s) {               // FNV-1a: solo para saber si una pestaña ha cambiado
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'sb' + h.toString(36) + s.length.toString(36);
  }
  function huellaFila(rows, i) {     // igual que la app y el script
    var ej = '';
    for (var k = i; k >= 2 && !ej; k--) ej = String((rows[k] || [])[0] || '').trim();
    var R = rows[i] || [];
    return [ej].concat([1, 2, 3, 4].map(function (c) { return String(R[c] == null ? '' : R[c]).trim(); })).join('|').toLowerCase();
  }
  var normaV = function (x) { return String(x == null ? '' : x).trim().replace(',', '.').toLowerCase(); };

  /* V2.0 tanda B · carrera y estaciones. La rejilla sigue teniendo cuatro casillas por
     microciclo; en un ejercicio de carrera o de estación lo hecho va entero en la primera,
     como texto («⏱ 400 m · 1:36 · RPE 8»), y la base lo guarda en sus columnas. Al no
     empezar por un número, no cuenta como kilos en el tonelaje ni en las marcas.
     El tipo de ejercicio viaja al principio de la casilla de configuración: «⟦cardio⟧». */
  var MET = '\u23F1 ';
  function tTxt(sg) {
    if (sg == null || sg === '' || isNaN(Number(sg))) return '';
    var t = Math.round(Number(sg)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  }
  function tLee(t) {
    var p = String(t || '').trim().split(':').map(Number);
    if (!p.length || p.some(isNaN)) return null;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
  }
  var numT = function (v) { return String(Number(v)).replace('.', ','); };
  function metTxt(o) {
    if (!o) return '';
    var a = [];
    if (o.distancia != null && o.distancia !== '') a.push(numT(o.distancia) + ' m');
    if (o.reps != null && String(o.reps).trim() !== '') a.push(String(o.reps).trim() + ' reps');
    if (o.tiempo != null && o.tiempo !== '') a.push(tTxt(o.tiempo));
    if (o.peso != null && o.peso !== '') a.push(numT(o.peso) + ' kg');
    if (o.esfuerzo != null && o.esfuerzo !== '') a.push('RPE ' + numT(o.esfuerzo));
    if (o.pulso != null && o.pulso !== '') a.push(numT(o.pulso) + ' ppm');
    return a.join(' · ');
  }
  function metLee(t) {
    var o = {}, s = String(t || '').replace(MET.trim(), '').trim();
    s.split('·').forEach(function (p) {
      p = p.trim(); var m;
      if ((m = p.match(/^([\d.,]+)\s*m$/i))) o.distancia = Number(m[1].replace(',', '.'));
      else if ((m = p.match(/^(\d+)\s*reps?$/i))) o.reps = m[1];
      else if ((m = p.match(/^(\d+(?::\d{1,2}){1,2})$/))) o.tiempo = tLee(m[1]);
      else if ((m = p.match(/^([\d.,]+)\s*kg$/i))) o.peso = Number(m[1].replace(',', '.'));
      else if ((m = p.match(/^RPE\s*([\d.,]+)$/i))) o.esfuerzo = Number(m[1].replace(',', '.'));
      else if ((m = p.match(/^(\d+)\s*ppm$/i))) o.pulso = Number(m[1]);
    });
    return o;
  }
  /* En el editor del gestor, las métricas pautadas de una serie, como texto ('' si no hay) */
  var metEd = function (x) { var o = {}; ['distancia', 'tiempo', 'pulso', 'esfuerzo', 'peso'].forEach(function (k) { o[k] = x[k] == null ? '' : String(x[k]); }); return o; };
  var esMet = function (e) { return !!e && (e.modo === 'cardio' || e.modo === 'estacion'); };

  /* La rejilla de un día, como la pestaña de la hoja.
     Devuelve { filas, mapa: {fila 1-based → {sp, orden}}, enlaces: {fila → url} } */
  function rejilla(c, dia) {
    var filas = [], mapa = {}, enlaces = {};
    var ses = {};
    c.sesiones.forEach(function (s) { if (s.dia_id === dia.id) ses[s.ciclo] = s; });
    var gimDe = function (s) {
      if (s.gimnasio_libre) return s.gimnasio_libre;
      var g = c.gimnasios.filter(function (x) { return x.id === s.gimnasio_id; })[0];
      return g ? g.nombre : '';
    };
    var hab = (c.gimnasios.filter(function (g) { return g.habitual; })[0] || {}).id;
    var r0 = [dia.nombre, '', '', '', '', c.cabecera || ''];
    for (var n = 1; n <= NMIC; n++) {
      var s = ses[n], et = '';
      if (s && s.etiqueta) et = s.etiqueta;
      else if (s && s.fecha) {
        et = fechaTxt(s.fecha);
        if (s.gimnasio_libre || (s.gimnasio_id && s.gimnasio_id !== hab)) et += ' · ' + gimDe(s);
      }
      r0.push('MICROCICLO ' + n, et + (s && s.cardio ? '\nCardio: ' + s.cardio : ''), '', '');
    }
    filas.push(r0);
    var r1 = ['Ejercicio', 'Config', 'Reps', 'RIR', 'Descanso', 'Notas'];
    for (var k = 1; k <= NMIC; k++) r1.push('PESO', 'REPS', 'RIR', 'AJUSTE');
    filas.push(r1);
    var porSerie = {};
    Object.keys(ses).forEach(function (n2) {
      (ses[n2].series || []).forEach(function (x) { porSerie[x.serie_prescrita_id + '|' + n2] = x; });
    });
    var bloque = null;
    (dia.ejercicios || []).slice().sort(function (a, b) { return a.orden - b.orden; }).forEach(function (e) {
      if ((e.bloque || '') !== (bloque || '') && e.bloque) {
        bloque = e.bloque;
        filas.push([e.bloque, '', '', '', '', e.nota_bloque || '']);
      }
      var met = esMet(e);
      /* La nota del ejercicio viaja pegada a la configuración, tras «‖»: la app la separa */
      var avTxt = e.aviso ? '\u2016' + e.aviso : '';
      (e.series_prescritas || []).slice().sort(function (a, b) { return a.orden - b.orden; }).forEach(function (sp, i) {
        var f = met
          ? [i === 0 ? e.nombre : '', i === 0 ? '\u27E6' + e.modo + '\u27E7' + (e.config || '') + avTxt : '', metTxt(sp) || '—', '',
             sp.descanso == null ? '-' : descTxt(sp.descanso), sp.notas || '']
          : [i === 0 ? e.nombre : '', i === 0 ? (e.modo === 'goma' ? '\u27E6goma\u27E7' : '') + (e.config || '') + avTxt : '', sp.reps || '', sp.rir || '',
             sp.descanso == null ? (sp.reps || sp.rir ? '-' : '') : descTxt(sp.descanso), sp.notas || ''];
        for (var n3 = 1; n3 <= NMIC; n3++) {
          var x = porSerie[sp.id + '|' + n3];
          if (met) { var mt = x ? metTxt(x) : ''; f.push(mt ? MET + mt : '', '', '', x && x.ajuste || ''); }
          else f.push(pesoTxt(x), x && x.reps || '', x && x.rir || '', x && x.ajuste || '');
        }
        mapa[filas.length + 1] = { sp: sp.id, orden: sp.orden, met: met };
        if (i === 0 && e.enlace) enlaces[filas.length + 1] = e.enlace;
        filas.push(f);
      });
    });
    return { filas: filas, mapa: mapa, enlaces: enlaces };
  }
  var cicloDeCol = function (col) { return Math.floor((col - 7) / 4) + 1; };   // col = 1-based de PESO

  /* ---------- acceso a la base (REST de Supabase) ---------- */
  var ses = null;
  try { ses = JSON.parse(localStorage.getItem(SESK) || 'null'); } catch (e) {}
  function guardaSes(s) {
    ses = s;
    try { if (s) localStorage.setItem(SESK, JSON.stringify(s)); else localStorage.removeItem(SESK); } catch (e) {}
  }
  /* 17/12 · Revisión M-13: con varias pestañas o ventanas, la que renueva el permiso
     lo guarda; las demás lo cogen al momento en vez de usar el viejo (que ya no vale). */
  function sesDelAlmacen() { try { return JSON.parse(localStorage.getItem(SESK) || 'null'); } catch (e) { return null; } }
  try { if (window.addEventListener) window.addEventListener('storage', function (ev) { if (ev.key === SESK) ses = sesDelAlmacen(); }); } catch (e) {}
  /* M-15: ninguna petición se queda colgada para siempre (bloqueaba la cola) */
  var ESPERA_MAX = 30000;
  function conTope(url, op) {
    var c = typeof AbortController === 'function' ? new AbortController() : null;
    var t = c ? setTimeout(function () { c.abort(); }, ESPERA_MAX) : null;
    return fetchRed(url, Object.assign({}, op, c ? { signal: c.signal } : {}))
      .catch(function (e) { if (c && c.signal.aborted) throw new Error('sin respuesta de la base: prueba más tarde'); throw e; })
      .finally(function () { if (t) clearTimeout(t); });
  }
  var fetchRed = window.fetch.bind(window);
  async function rest(ruta, o) {
    o = o || {};
    /* Primero renovar (si toca) y después montar las cabeceras, para mandar siempre
       el permiso nuevo y no uno caducado. */
    if (ses && ses.expires_at && Date.now() / 1000 > ses.expires_at - 60 && !o.reintento) await renueva();
    var h = { apikey: KEY_SB, 'Content-Type': 'application/json' };
    if (ses && ses.access_token) h.Authorization = 'Bearer ' + ses.access_token;
    if (o.headers) for (var k in o.headers) h[k] = o.headers[k];
    var r = await conTope(URL_SB + ruta, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined });
    if (r.status === 401 && !o.reintento) {
      /* Si otra petición ya renovó mientras esta iba de camino, basta con repetirla. */
      var nuevo = ses && ses.access_token && h.Authorization !== 'Bearer ' + ses.access_token;
      if (nuevo || await renueva()) return rest(ruta, Object.assign({}, o, { reintento: true }));
      throw new Error('la sesión de la base ha caducado: vuelve a entrar con Google');
    }
    if (!r.ok) {
      var t = ''; try { var j = await r.json(); t = j.message || j.msg || ''; } catch (e) {}
      throw new Error('base de datos: ' + (t || 'HTTP ' + r.status));
    }
    if (r.status === 204) return null;
    var tx = await r.text();
    return tx ? JSON.parse(tx) : null;
  }
  /* Una sola renovación a la vez: las peticiones que llegan mientras tanto esperan
     a la misma, en vez de renovar cada una por su cuenta. */
  var renovando = null;
  function renueva() {
    if (!renovando) renovando = renuevaYa().finally(function () { renovando = null; });
    return renovando;
  }
  async function renuevaYa() {
    /* Si otra pestaña ya lo renovó, vale el suyo */
    var alm = sesDelAlmacen();
    if (alm && ses && alm.access_token && alm.access_token !== ses.access_token && alm.expires_at && Date.now() / 1000 < alm.expires_at - 60) { ses = alm; return true; }
    if (alm && alm.refresh_token) ses = alm;
    if (!ses || !ses.refresh_token) return false;
    try {
      var r = await conTope(URL_SB + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: KEY_SB, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: ses.refresh_token }) });
      if (!r.ok) return false;
      guardaSes(await r.json()); return true;
    } catch (e) { return false; }
  }
  function nonceDe(idt) {
    try { var p = idt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return (JSON.parse(decodeURIComponent(escape(atob(p)))) || {}).nonce || ''; } catch (e) { return ''; }
  }
  async function entraGoogle(idt) {
    var cuerpo = { provider: 'google', id_token: idt }, n = nonceDe(idt);
    if (n) cuerpo.nonce = n;
    var r = await fetchRed(URL_SB + '/auth/v1/token?grant_type=id_token', {
      method: 'POST', headers: { apikey: KEY_SB, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
    if (!r.ok) { var t = ''; try { var j = await r.json(); t = j.error_description || j.msg || ''; } catch (e) {}
      throw new Error('la base rechazó la entrada con Google' + (t ? ': ' + t : '')); }
    guardaSes(await r.json());
  }

  /* Datos de un perfil: rutina activa con sus días, gimnasios y sesiones */
  var DB = {
    yo: async function () {
      var id = await rest('/rest/v1/rpc/mi_perfil', { method: 'POST', body: {} });
      if (!id) return null;
      var l = await rest('/rest/v1/perfiles?select=id,nombre&id=eq.' + id);
      return (l && l[0]) || null;
    },
    rutina: async function (pid) {
      // Una sola petición para rutina, días, ejercicios, series prescritas y sesiones con sus series;
      // los gimnasios, a la vez (antes eran tres peticiones una detrás de otra)
      var sel = 'id,leyenda,dias(id,nombre,orden,es_descanso,ejercicios(id,orden,bloque,aviso,nota_bloque,nombre,config,enlace,modo,'
              + 'series_prescritas(id,orden,reps,rir,descanso,notas,distancia,tiempo,pulso,esfuerzo,peso)),'
              + 'sesiones(id,dia_id,ciclo,fecha,etiqueta,cardio,gimnasio_id,gimnasio_libre,series(id,serie_prescrita_id,peso,peso_texto,reps,rir,ajuste,distancia,tiempo,pulso,esfuerzo)))';
      var gimP = rest('/rest/v1/gimnasios?select=id,nombre,habitual,orden&perfil_id=eq.' + pid + '&order=orden.asc');
      var rs, junto = true;
      try { rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel) + '&perfil_id=eq.' + pid + '&activa=is.true' + '&dias.ejercicios.retirado=is.false'); }
      catch (e) {
        // Por si la base no acepta la petición combinada: como antes, en dos pasos
        if (/sesi[oó]n de la base ha caducado/.test(e.message)) throw e;
        junto = false;
        rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel.replace(/,sesiones\([\s\S]*\)\)$/, ')')) + '&perfil_id=eq.' + pid + '&activa=is.true' + '&dias.ejercicios.retirado=is.false');
      }
      var r = rs && rs[0], gim = await gimP;
      if (!r) throw new Error('no tienes rutina activa en la base');
      var dias = (r.dias || []).sort(function (a, b) { return a.orden - b.orden; }), se = [];
      if (junto) dias.forEach(function (d) { (d.sesiones || []).forEach(function (x) { se.push(x); }); delete d.sesiones; });
      else if (dias.length) se = await rest('/rest/v1/sesiones?select=' + encodeURIComponent('id,dia_id,ciclo,fecha,etiqueta,cardio,gimnasio_id,gimnasio_libre,series(id,serie_prescrita_id,peso,peso_texto,reps,rir,ajuste,distancia,tiempo,pulso,esfuerzo)')
                                    + '&dia_id=in.(' + dias.map(function (d) { return d.id; }).join(',') + ')') || [];
      return { rutina: r.id, leyenda: r.leyenda, dias: dias, gimnasios: gim || [], sesiones: se };
    },
    sesion: async function (fila) {
      var h = await rest('/rest/v1/sesiones?on_conflict=perfil_id,dia_id,ciclo', { method: 'POST', body: [fila],
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
      return h && h[0];
    },
    serie: async function (fila) {
      await rest('/rest/v1/series?on_conflict=sesion_id,serie_prescrita_id', { method: 'POST', body: [fila],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    borra: async function (sesId, spId) {
      await rest('/rest/v1/series?sesion_id=eq.' + sesId + '&serie_prescrita_id=eq.' + spId, { method: 'DELETE' });
    }
,
    /* CHECK: peso del día. Una fila por perfil y fecha en «medidas»; solo se
       manda la columna «peso», así que el resto de la fila se queda como está. */
    pesoLee: async function (pid, fecha) {
      var l = await rest('/rest/v1/medidas?select=peso&perfil_id=eq.' + pid + '&fecha=eq.' + fecha);
      return (l && l[0] && l[0].peso != null) ? Number(l[0].peso) : null;
    },
    pesoPon: async function (pid, fecha, peso) {
      await rest('/rest/v1/medidas?on_conflict=perfil_id,fecha', { method: 'POST',
        body: [{ perfil_id: pid, fecha: fecha, peso: peso }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    /* Ficha inicial: una fila por perfil. «paso» guarda por dónde iba el
       cuestionario y «completada_en» que ya lo terminó. */
    fichaLee: async function (pid) {
      var l = await rest('/rest/v1/ficha?select=*&perfil_id=eq.' + pid);
      return (l && l[0]) || null;
    },
    fichaPon: async function (pid, campos) {
      var f = {}; for (var k in campos) if (campos[k] !== undefined) f[k] = campos[k];
      f.perfil_id = pid;
      var l = await rest('/rest/v1/ficha?on_conflict=perfil_id', { method: 'POST', body: [f],
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
      return (l && l[0]) || null;
    }
  };

  /* ---------- acciones servidas desde la base ---------- */
  var cache = {}, SIN_RUTINA = /no tienes rutina activa/;
  async function pidDe(id) {
    if (SB_PERFILES[id]) return SB_PERFILES[id];
    throw new Error('ese perfil no está en la base');
  }
  /* Gestor: el perfil de otra persona se busca en el registro «usuarios» (solo lo puede
     leer el gestor) y se apunta en el mapa, para que su rutina, sus series y su cardio
     vayan a la base como los tuyos. */
  var NO_BASE = {};
  async function mapeaSinHoja(id) {
    if (!id || SB_PERFILES[id] || NO_BASE[id]) return !!SB_PERFILES[id];
    var l = null;
    try { l = await rest('/rest/v1/usuarios?select=perfil_id,hoja&clave=eq.' + encodeURIComponent(String(id).toLowerCase())); } catch (e) { return false; }
    // Desde la fase D todo el mundo vive en la base: basta con que tenga perfil
    var u = l && l[0], vale = !!(u && u.perfil_id);
    if (vale) {
      SB_PERFILES[id] = u.perfil_id;
      try { localStorage.setItem(MAPK, JSON.stringify(SB_PERFILES)); } catch (e) {}
      return true;
    }
    NO_BASE[id] = 1; return false;
  }
  /* Tras pedir los perfiles al script: el que se llama como tu perfil de la base va a la base */
  async function casaPerfiles(j) {
    try {
      var yo = await DB.yo(); if (!yo || !j || !Array.isArray(j.profiles)) return;
      j.profiles.forEach(function (p) {
        if (String(p.name || '').trim().toLowerCase() === String(yo.nombre || '').trim().toLowerCase()) SB_PERFILES[p.id] = yo.id;
      });
      try { localStorage.setItem(MAPK, JSON.stringify(SB_PERFILES)); } catch (e) {}
    } catch (e) { console.warn('[sb]', e.message); }
  }
  async function datos(id, fresco) {
    if (!fresco && cache[id] && Date.now() - cache[id].t < 15000) return cache[id].c;
    var c = await DB.rutina(await pidDe(id));
    cache[id] = { c: c, t: Date.now() };
    return c;
  }
  var diasDe = function (c) { return c.dias.filter(function (d) { return !d.es_descanso; }); };
  function leyendaDe(c) {
    if (Array.isArray(c.leyenda) && c.leyenda.length) return c.leyenda;
    return [['LEYENDA', ''],
      ['Split', c.dias.map(function (d, i) { return 'D' + (i + 1) + ' ' + (d.es_descanso ? 'descanso' : d.nombre); }).join(' · ')],
      ['Gimnasios', c.gimnasios.map(function (g) { return g.nombre; }).join(' · ')]];
  }

  async function accion(b) {
    var id = b.perfil, a = b.action;
    if (a === 'todo') {
      var c = await datos(id, true), tiene = b.huellas || {};
      return { v: 'sb', perfil: id, leyenda: leyendaDe(c), pestanas: diasDe(c).map(function (d) {
        var g = rejilla(c, d), h = huella(JSON.stringify(g.filas));
        return { nombre: d.nombre, huella: h, filas: tiene[d.nombre] === h ? null : g.filas, enlaces: g.enlaces };
      }) };
    }
    if (a === 'load') {
      var c2 = await datos(id, true);
      if (/^LEYENDA$/i.test(b.day)) return { values: leyendaDe(c2) };
      var d2 = diasDe(c2).filter(function (x) { return x.nombre === b.day; })[0];
      if (!d2) return { error: 'no_sheet' };
      var g2 = rejilla(c2, d2);
      return { values: g2.filas, enlaces: g2.enlaces };
    }
    if (a === 'write') return escribe(id, b);
    if (a === 'cardio') return ponCardio(id, b);
    throw new Error('acción no servida por la base: ' + a);
  }

  async function escribe(id, b) {
    var c = await datos(id, true);
    var dia = diasDe(c).filter(function (x) { return x.nombre === b.day; })[0];
    if (!dia) return { error: 'no_sheet' };
    var g = rejilla(c, dia), row = Number(b.row), col = Number(b.col), vals = b.values || [];
    if (!row || !col) return { error: 'rango' };
    // Huella: la fila tiene que ser la que la app cree; si no, se busca cerca
    if (b.huella) {
      var quiere = String(b.huella).toLowerCase();
      if (huellaFila(g.filas, row - 1) !== quiere) {
        var cand = [];
        for (var i = Math.max(3, row - 8); i <= Math.min(g.filas.length, row + 8); i++)
          if (huellaFila(g.filas, i - 1) === quiere) cand.push(i);
        if (cand.length !== 1) return { ok: false, conflicto: 'fila', fila: row, candidatas: cand };
        row = cand[0];
      }
    }
    var ref = g.mapa[row];
    if (!ref) return { ok: false, conflicto: 'fila', fila: row, candidatas: [] };
    var ciclo = cicloDeCol(col);
    if (ciclo < 1 || ciclo > NMIC || (col - 7) % 4 !== 0) return { error: 'rango' };
    var act = g.filas[row - 1].slice(col - 1, col + 3);
    if (b.huella && Array.isArray(b.prev) && !b.clear && !b.forzar) {
      for (var j = 0; j < vals.length; j++) {
        var nv = vals[j];
        if (nv === null || nv === undefined || nv === '') continue;
        var cu = normaV(act[j]);
        if (cu !== '' && cu !== normaV(b.prev[j]) && cu !== normaV(nv)) return { ok: false, conflicto: 'valor', fila: row, actual: act };
      }
    }
    // Sesión del microciclo (con su fecha y gimnasio si vienen)
    var fila = { perfil_id: await pidDe(id), dia_id: dia.id, ciclo: ciclo };
    if (b.date) {
      var pr = String(b.date).split('·'), gn = (pr[1] || '').trim();
      fila.fecha = fechaIso(pr[0]); fila.etiqueta = String(b.date).trim();
      var gm = c.gimnasios.filter(function (x) { return gn ? x.nombre.toLowerCase() === gn.toLowerCase() : x.habitual; })[0];
      fila.gimnasio_id = gm ? gm.id : null;
      fila.gimnasio_libre = gm ? null : (gn || null);
    }
    var s = c.sesiones.filter(function (x) { return x.dia_id === dia.id && x.ciclo === ciclo; })[0];
    if (!s || b.date) s = await DB.sesion(fila);
    if (!s) throw new Error('no se pudo crear la sesión');
    if (b.clear) { await DB.borra(s.id, ref.sp); delete cache[id]; return { ok: true, cleared: true, fila: row }; }
    if (ref.met) {
      // Carrera o estación: todo viene en la primera casilla («⏱ 400 m · 1:36 · RPE 8»)
      var mv = vals[0] === null || vals[0] === undefined || vals[0] === '' ? act[0] : vals[0], mo = metLee(mv);
      // el ajuste (EJ Alternativo, «hoy lo saltas») se guarda igual que en la fuerza
      var maj = vals[3] === null || vals[3] === undefined || vals[3] === '' ? act[3] : vals[3];
      if (String(mv || '').trim() !== '' || String(maj || '').trim() !== '') {
        await DB.serie({ sesion_id: s.id, serie_prescrita_id: ref.sp, perfil_id: fila.perfil_id, orden: ref.orden,
          peso: mo.peso == null ? null : mo.peso, peso_texto: null, reps: mo.reps == null ? null : String(mo.reps), rir: null,
          distancia: mo.distancia == null ? null : mo.distancia, tiempo: mo.tiempo == null ? null : mo.tiempo,
          pulso: mo.pulso == null ? null : mo.pulso, esfuerzo: mo.esfuerzo == null ? null : mo.esfuerzo,
          ajuste: String(maj == null ? '' : maj).trim() || null });
      }
      delete cache[id];
      return { ok: true, fila: row };
    }
    // Lo que viene vacío no se toca: se mezcla con lo que ya hay
    var v = [0, 1, 2, 3].map(function (k) { var x = vals[k]; return x === null || x === undefined || x === '' ? act[k] : x; });
    if (v.some(function (x) { return x !== '' && x != null; })) {
      var w = String(v[0] == null ? '' : v[0]).trim(), wn = w.replace(',', '.');
      var esNum = /^-?\d+(\.\d+)?$/.test(wn);
      await DB.serie({ sesion_id: s.id, serie_prescrita_id: ref.sp, perfil_id: fila.perfil_id, orden: ref.orden,
        peso: esNum ? Number(wn) : null, peso_texto: esNum || w === '' ? null : w,
        reps: String(v[1] == null ? '' : v[1]).trim() || null, rir: String(v[2] == null ? '' : v[2]).trim() || null,
        ajuste: String(v[3] == null ? '' : v[3]).trim() || null });
    }
    delete cache[id];
    return { ok: true, fila: row };
  }

  /* Cardio hecho en la sesión del microciclo (la crea si no existe) */
  async function ponCardio(id, b) {
    var c = await datos(id, true);
    var dia = diasDe(c).filter(function (x) { return x.nombre === b.day; })[0];
    if (!dia) return { error: 'no_sheet' };
    var col = Number(b.col), ciclo = cicloDeCol(col);
    if (!col || ciclo < 1 || ciclo > NMIC || (col - 7) % 4 !== 0) return { error: 'rango' };
    var t = String(b.valor == null ? '' : b.valor).trim().slice(0, 60);
    var fila = { perfil_id: await pidDe(id), dia_id: dia.id, ciclo: ciclo, cardio: t || null };
    var s = c.sesiones.filter(function (x) { return x.dia_id === dia.id && x.ciclo === ciclo; })[0];
    if (b.date && t && !(s && (s.fecha || s.etiqueta))) {
      var pr = String(b.date).split('·'), gn = (pr[1] || '').trim();
      fila.fecha = fechaIso(pr[0]); fila.etiqueta = String(b.date).trim();
      var gm = c.gimnasios.filter(function (x) { return gn ? x.nombre.toLowerCase() === gn.toLowerCase() : x.habitual; })[0];
      fila.gimnasio_id = gm ? gm.id : null;
      fila.gimnasio_libre = gm ? null : (gn || null);
    }
    if (!s && !t) return { ok: true };                 // nada que quitar
    await DB.sesion(fila);
    delete cache[id];
    return { ok: true };
  }

  /* ---------- enganche con la red ---------- */
  // La app manda sus peticiones a una ruta interna (base.tracker.invalid) y se contestan aquí.
  // Se sigue recogiendo la dirección vieja del script por si queda una copia antigua de la app:
  // así nada sale nunca hacia Google.
  var ES_SCRIPT = /^https:\/\/(script\.google\.com\/macros\/|base\.tracker\.invalid\/)/;
  var usaSB = false, faltaSesion = false;
  try { usaSB = localStorage.getItem(MODO) === '1'; } catch (e) {}
  function ponModo(x) { usaSB = !!x; try { if (x) localStorage.setItem(MODO, '1'); else localStorage.removeItem(MODO); } catch (e) {} }
  var json = function (o) { return new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  /* Paso 5, fase D (11/12/2026): la app ya no habla con el script de Google. Todo va a la
     base; lo que antes caía al script (leer la hoja si la base fallaba, acciones que la base
     no conoce) ahora devuelve un error y no sale nada a la red. */
  /* Gestor de personas en la base (055, fase B). Devuelve la respuesta, o null si esa
     acción sigue en el script (alta con hoja, compartir la hoja: son de Google Drive). */
  var ALTAS = {};
  async function gestorBase(b, entrada, opciones) {
    var rpc = function (f, cuerpo) { return rest('/rest/v1/rpc/' + f, { method: 'POST', body: cuerpo || {} }); };
    var err = function (e) { return json({ error: (e && e.message || String(e)).replace(/^base de datos: /, '') }); };
    try {
      switch (b.action) {
        case 'g_usuarios': {
          var gu = await rpc('gestor_usuarios');
          // V2.0 · módulos: las herramientas de cada persona (por clave). Si la base aún no
          // las tiene, la lista sale igual y el gestor las deduce del servicio.
          try { var gm = await rpc('gestor_modulos_lee'); (gu.perfiles || []).forEach(function (p) { if (gm && gm[p.id]) p.modulos = gm[p.id]; }); } catch (e) {}
          return json(gu);
        }
        case 'g_modulos': return json(await rpc('gestor_modulos', { p_clave: String(b.id || ''), p_modulos: Array.isArray(b.modulos) ? b.modulos : [] }));
        case 'g_ficha':
          if (b.campos) delete b.campos.compartir;   // las hojas de cálculo se retiraron
          return json(await rpc('gestor_ficha', { p_clave: String(b.id || ''), campos: b.campos || {} }));
        case 'g_baja': return json(await rpc('gestor_baja', { p_clave: String(b.id || '') }));
        case 'g_alta': {
          // Una misma alta pedida dos veces (doble toque, reintento) devuelve la primera
          var k = String(b.clave || (String(b.nombre || '').toLowerCase() + '|' + String(b.correo || '').toLowerCase()));
          var pv = ALTAS[k]; if (pv && Date.now() - pv.t < 15 * 60000) return json(Object.assign({}, pv.r, { repetida: true }));
          var ra = await rpc('gestor_alta', { j: b });
          ALTAS[k] = { t: Date.now(), r: ra }; return json(ra);
        }
        case 'g_invita': return json(await rpc('gestor_invita', { p_nombre: String(b.nombre || ''), p_servicio: String(b.servicio || ''), p_dias: Number(b.dias) || 14 }));
        case 'g_invitaciones': return json({ lista: (await rpc('gestor_invitaciones')).lista || [] });
        case 'g_invita_baja': return json(await rpc('gestor_invita_baja', { p_h: String(b.h || '') }));
        case 'g_enlace': return json(await rpc('gestor_enlace', { p_nuevo: !!b.nuevo, p_on: (b.on === true || b.on === false) ? b.on : null }));
        case 'g_planes': {
          var id = String(b.id || '').toLowerCase();
          var lp = await rest('/rest/v1/planes?select=clave,fecha,tipo,plan,comentario&order=fecha.asc,id.asc' + (id ? '&clave=eq.' + encodeURIComponent(id) : '')) || [];
          return json({ planes: lp.map(function (r) { var f = String(r.fecha || '').split('-');
            return { fecha: f.length === 3 ? f[2] + '/' + f[1] + '/' + f[0] : String(r.fecha || ''), id: r.clave, tipo: r.tipo, plan: r.plan || '', comentario: r.comentario || '' }; }) });
        }
      }
    } catch (e) { return err(e); }
    return null;
  }
  /* Quién eres, desde la base (054 · mis_perfiles): misma forma que «perfiles» del script */
  async function perfilesBase(todos) {
    var jp = await rest('/rest/v1/rpc/mis_perfiles', { method: 'POST', body: { todos: !!todos } });
    if (!jp || !Array.isArray(jp.profiles)) throw new Error('la base no ha dado tus perfiles');
    var yo = null; try { yo = await DB.yo(); } catch (e) {}
    var lista = jp.profiles.concat(jp.todos || []);
    for (var i = 0; i < lista.length; i++) {
      var pf = lista[i];
      if (pf.pid && yo && pf.pid === yo.id) SB_PERFILES[pf.id] = pf.pid;
      else if (!SB_PERFILES[pf.id]) await mapeaSinHoja(pf.id);
      delete pf.pid;
      if (!SB_PERFILES[pf.id]) continue;
      try { pf.dias = (await datos(pf.id, true)).dias.map(function (d) { return d.nombre; }); }
      catch (e) { pf.dias = []; }
    }
    try { localStorage.setItem(MAPK, JSON.stringify(SB_PERFILES)); } catch (e) {}
    // V2.0 · módulos: las herramientas de cada perfil, para montar la barra de la app
    try {
      var pids = lista.map(function (pf) { return SB_PERFILES[pf.id]; }).filter(Boolean);
      if (pids.length) {
        var lm = await rest('/rest/v1/perfiles?select=id,modulos&id=in.(' + pids.join(',') + ')');
        var porPid = {}; (lm || []).forEach(function (x) { porPid[x.id] = x.modulos; });
        lista.forEach(function (pf) { var m = porPid[SB_PERFILES[pf.id]]; if (Array.isArray(m)) pf.modulos = m; });
      }
    } catch (e) {}
    return jp;
  }

  window.fetch = async function (entrada, opciones) {
    var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
    if (!ES_SCRIPT.test(url) || !opciones || typeof opciones.body !== 'string') return fetchRed(entrada, opciones);
    var b; try { b = JSON.parse(opciones.body); } catch (e) { return json({ error: 'petición no válida' }); }
    try {
      if (b.action === 'google' && b.id_token) {
        // Una invitación se canjea en la base (función «canjea») antes de entrar
        if (b.inv) {
          var rc = await fetchRed(URL_SB + '/functions/v1/canjea', { method: 'POST',
            headers: { apikey: KEY_SB, 'Content-Type': 'application/json' }, body: JSON.stringify({ id_token: b.id_token, inv: b.inv }) });
          var jc = await rc.json().catch(function () { return null; });
          if (jc && jc.error) return json({ error: jc.error });
          if (!jc || (jc.r !== 'ok' && jc.r !== 'ya')) return json({ error: 'esa invitación no vale: ya se usó, caducó o no existe' });
        }
        try {
          await entraGoogle(b.id_token);
        } catch (e) { console.warn('[sb] entrar en la base:', e.message); return json({ error: 'correo no autorizado' }); }
        SB_PERFILES = {}; NO_BASE = {}; cache = {}; try { localStorage.removeItem(PERFK); } catch (e) {}
        var yoG = await DB.yo();
        if (!yoG) { guardaSes(null); ponModo(false); return json({ error: 'correo no autorizado' }); }
        ponModo(true);
        var esG = false; try { esG = (await rest('/rest/v1/rpc/es_gestor', { method: 'POST', body: {} })) === true; } catch (e) {}
        if (!esG) {
          // De baja: la base le deja entrar (su cuenta ya existía), pero no tiene nada que ver
          var mp = null; try { mp = await rest('/rest/v1/rpc/mis_perfiles', { method: 'POST', body: { todos: false } }); } catch (e) {}
          if (mp && Array.isArray(mp.profiles) && !mp.profiles.length) { guardaSes(null); ponModo(false); return json({ error: 'correo no autorizado' }); }
        }
        var rnd = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
        return json({ session: 'sb-' + rnd, quien: yoG.nombre, nonce: nonceDe(b.id_token), base: true });
      }
      if (b.action === 'salir') { guardaSes(null); ponModo(false); cache = {}; SB_PERFILES = {}; NO_BASE = {};
        try { localStorage.removeItem(MAPK); localStorage.removeItem(PERFK); } catch (e) {} return json({ ok: true }); }
      // Sin sesión en la base no hay nada que hacer: a volver a entrar con Google
      if (!ses) return json({ error: 'token' });
      if (!usaSB) ponModo(true);
      if (b.action === 'perfiles') {
        if (b.todos) return json(await perfilesBase(true));
        var nueva = async function () { var jb = await perfilesBase(false); try { localStorage.setItem(PERFK, JSON.stringify(jb)); } catch (e) {} return jb; };
        // Arranque rápido: sale la última lista buena al momento y se pone al día por detrás
        var guardada = null; try { guardada = JSON.parse(localStorage.getItem(PERFK) || 'null'); } catch (e) {}
        if (guardada && guardada.sb === true && Array.isArray(guardada.profiles) && guardada.profiles.length) {
          nueva().catch(function (e) { console.warn('[sb] perfiles:', e.message); });
          return json(guardada);
        }
        return json(await nueva());
      }
      if (/^g_/.test(String(b.action || ''))) {
        var rg = await gestorBase(b, entrada, opciones);
        return rg || json({ error: 'esa acción ya no existe en la app' });
      }
      if (b.action === 'dieta') {
        /* La dieta de otra persona (Prep con alguien más): si en este móvil aún no
           estaba en el mapa de perfiles, se busca antes de darla por vacía. */
        if (b.perfil && !SB_PERFILES[b.perfil] && !DIETA_PID[b.perfil]) await mapeaSinHoja(b.perfil);
        var fd = await dietaDeLaBase(b.perfil);
        if (fd) return json({ rows: fd.rows, instrucciones: fd.instrucciones, sb: true, dietaId: fd.id, cambios: fd.cambios, desde: fd.desde });
        return json({ rows: [], sb: true });
      }
      if (b.perfil && !SB_PERFILES[b.perfil] && /^(todo|load|write|cardio|prefs|prefs_set)$/.test(b.action)) await mapeaSinHoja(b.perfil);
      if (/^(todo|load|write|cardio|prefs|prefs_set)$/.test(b.action) && !SB_PERFILES[b.perfil])
        return json({ error: 'no encuentro ese perfil en la base' });
      if (b.action === 'prefs') return json({ prefs: await prefsBase(b) });
      if (b.action === 'prefs_set')
        return json(await rest('/rest/v1/rpc/prefs_pon', { method: 'POST', body: { perfil: SB_PERFILES[b.perfil], cambios: b.cambios || [] } }));
      if (/^(todo|load|write|cardio)$/.test(b.action)) {
        try {
          var rt = await accion(b);
          if (b.action === 'todo') try { rt.prefs = await prefsBase(b); } catch (e) {}
          return json(rt);
        } catch (e) {
          // Sin rutina en la base todavía: se le dice que no tiene, igual que antes
          if (SIN_RUTINA.test(e && e.message)) return json(b.action === 'todo' ? { v: 'sb', perfil: b.perfil, leyenda: [], pestanas: [] } : { error: 'no_sheet' });
          throw e;
        }
      }
      return json({ error: 'esa acción ya no existe en la app' });
    } catch (e) {
      return json({ error: (e && e.message) || String(e) });
    }
  };

  /* Preferencias de un perfil desde la base (las de la hoja ya se migraron) */
  async function prefsBase(b) {
    var l = await rest('/rest/v1/perfiles?select=prefs&id=eq.' + SB_PERFILES[b.perfil]);
    return (l && l[0] && l[0].prefs) || {};
  }
  /* Cerrar la sesión de la base en todos los dispositivos (scope=global) */
  /* 17/12 · Revisión M-06: «Cerrar sesión» de un solo aparato también la cierra en el servidor */
  async function cierraEsta() {
    try { if (ses) await rest('/auth/v1/logout?scope=local', { method: 'POST', body: {} }); }
    finally { guardaSes(null); ponModo(false); cache = {}; SB_PERFILES = {}; try { localStorage.removeItem(MAPK); localStorage.removeItem(PERFK); } catch (e) {} }
  }
  async function cierraTodo() {
    // si falla no se borra nada: hay que poder decir que los demás siguen abiertos (22/12)
    if (ses) await rest('/auth/v1/logout?scope=global', { method: 'POST', body: {} });
    { guardaSes(null); ponModo(false); cache = {}; SB_PERFILES = {}; try { localStorage.removeItem(MAPK); localStorage.removeItem(PERFK); } catch (e) {} }
  }
  /* El perfil que la app llama «id» es el del script; en la base tiene otro */
  /* Respuesta del gestor al check de la semana (tabla checks, migración 041).
     La semana se nombra por su lunes (aaaa-mm-dd). El gestor escribe; la persona solo lee la suya y la marca vista. */
  var lunesDe = function (d) { var x = new Date((d || new Date()).getTime()); x.setHours(12, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  var checks = {
    lunes: lunesDe,
    /* Lo que ya haya escrito el gestor esa semana */
    lee: async function (idApp, lunes) {
      var l = await rest('/rest/v1/checks?select=lunes,texto,cambios,creado_en,actualizado_en,visto_en&perfil_id=eq.' + (await pidDe(idApp)) + '&lunes=eq.' + lunes);
      return (l && l[0]) || null;
    },
    /* Las últimas semanas, para el historial del gestor y de la persona */
    historial: async function (idApp, n) {
      return await rest('/rest/v1/checks?select=lunes,texto,cambios,creado_en,visto_en&perfil_id=eq.' + (await pidDe(idApp)) + '&order=lunes.desc&limit=' + (n || 12)) || [];
    },
    guarda: async function (idApp, lunes, texto, cambios) {
      await rest('/rest/v1/checks?on_conflict=perfil_id,lunes', { method: 'POST',
        body: [{ perfil_id: await pidDe(idApp), lunes: lunes, texto: texto || null, cambios: cambios || [], actualizado_en: new Date().toISOString(), visto_en: null }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    /* La última que le hayan escrito, para el aviso de su app */
    mia: async function (idApp) {
      var l = await rest('/rest/v1/checks?select=lunes,texto,cambios,creado_en,visto_en&perfil_id=eq.' + (await pidDe(idApp)) + '&order=lunes.desc&limit=1');
      return (l && l[0]) || null;
    },
    visto: async function (lunes) { await rest('/rest/v1/rpc/check_visto', { method: 'POST', body: { p_lunes: lunes } }); }
  };
  /* Registro de errores de la app y estado del sistema (comprobación diaria) */
  var errores = {
    pon: async function (idApp, e) {
      var pid = null; try { pid = idApp ? await pidDe(idApp) : null; } catch (x) {}
      await rest('/rest/v1/errores_app', { method: 'POST', body: [{ perfil_id: pid, version: e.version || null, donde: e.donde || null,
        mensaje: String(e.mensaje || '').slice(0, 500), detalle: e.detalle ? String(e.detalle).slice(0, 2000) : null, ua: String(navigator.userAgent || '').slice(0, 300) }],
        headers: { Prefer: 'return=minimal' } });
    },
    lista: async function (dias) {
      var desde = new Date(Date.now() - (dias || 7) * 86400000).toISOString();
      return (await rest('/rest/v1/errores_app?select=creado_en,version,donde,mensaje,detalle,ua,perfiles(nombre)&creado_en=gte.' + desde + '&order=creado_en.desc&limit=200')) || [];
    },
    borra: async function () { await rest('/rest/v1/errores_app?id=gt.0', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); },
    estado: async function () { var l = await rest('/rest/v1/estado_sistema?select=fecha,creado_en,ok,avisos&order=fecha.desc&limit=1'); return (l && l[0]) || null; }
  };
  /* Rangos de volumen por grupo (series efectivas por semana): ficha.volumen_obj = { grupo: [min, max] } */
  var volumen = {
    lee: async function (idApp) { var f = await rest('/rest/v1/ficha?select=volumen_obj&perfil_id=eq.' + (await pidDe(idApp))); return (f && f[0] && f[0].volumen_obj) || {}; },
    pon: async function (idApp, obj) {
      await rest('/rest/v1/ficha?on_conflict=perfil_id', { method: 'POST', body: [{ perfil_id: await pidDe(idApp), volumen_obj: obj || {} }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
  };
  /* Servicio y cuotas (solo el gestor): tramos de alta/pausa/baja y el recibo de cada mes.
     Los tramos los abre y cierra un disparador de la base al cambiar el estado o el servicio;
     aquí solo se leen, se les pone precio y se marcan los meses pagados. */
  var cuotas = {
    lee: async function (idApp) {
      var pid = await pidDe(idApp);
      var r = await Promise.all([
        rest('/rest/v1/periodos?select=id,desde,hasta,servicio,estado,cuota,notas&perfil_id=eq.' + pid + '&order=desde.desc'),
        rest('/rest/v1/cuotas?select=id,mes,servicio,importe,pagado,pagado_en,notas&perfil_id=eq.' + pid + '&order=mes.desc')
      ]);
      return { periodos: r[0] || [], meses: r[1] || [] };
    },
    /* precio mensual del tramo; vacío lo deja sin poner */
    cuotaPon: async function (idPeriodo, importe) {
      var v = (importe === '' || importe === null || importe === undefined) ? null : +importe;
      await rest('/rest/v1/periodos?id=eq.' + encodeURIComponent(idPeriodo),
        { method: 'PATCH', body: { cuota: v }, headers: { Prefer: 'return=minimal' } });
    },
    mesPon: async function (idCuota, campos) {
      await rest('/rest/v1/cuotas?id=eq.' + encodeURIComponent(idCuota),
        { method: 'PATCH', body: campos || {}, headers: { Prefer: 'return=minimal' } });
    },
    /* un mes a mano: el disparador solo crea el del día 1, así que los de atrás se añaden aquí */
    mesNuevo: async function (idApp, mes, servicio, importe) {
      var f = { perfil_id: await pidDe(idApp), mes: mes, servicio: servicio,
        importe: (importe === '' || importe === null || importe === undefined) ? null : +importe };
      var l = await rest('/rest/v1/cuotas?on_conflict=perfil_id,mes',
        { method: 'POST', body: [f], headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
      return (l && l[0]) || null;
    },
    /* Lo que falta por cobrar, de todos (solo el gestor lo puede leer): por id de
       la app, euros de los meses con importe y cuántos meses sin importe. */
    pendientes: async function () {
      var r = await Promise.all([
        rest('/rest/v1/cuotas?select=perfil_id,importe&pagado=is.false&limit=2000'),
        rest('/rest/v1/usuarios?select=clave,perfil_id')
      ]);
      var de = {}, out = {};
      (r[1] || []).forEach(function (u) { if (u.perfil_id) de[u.perfil_id] = u.clave; });
      (r[0] || []).forEach(function (c) { var k = de[c.perfil_id]; if (!k) return;
        var o = out[k] || (out[k] = { euros: 0, meses: 0, sin: 0 });
        if (c.importe === null || c.importe === undefined) o.sin++; else { o.euros += +c.importe; o.meses++; } });
      return out;
    },
    mesBorra: async function (idCuota) {
      await rest('/rest/v1/cuotas?id=eq.' + encodeURIComponent(idCuota),
        { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
  };
  /* Inventario de suplementación. El stock es siempre de UNA persona, aunque el
     pedido se haga junto: una pareja puede vivir en casas distintas y cada uno
     necesita lo suyo en su casa. La regla de la base solo deja ver lo propio
     (y al gestor, todo). */
  /* Quien cocina contigo: solo id y nombre, por una funcion de la base. La fila
     del perfil no se abre, que lleva el correo y mas cosas. */
  var parejas = {
    mia: async function () {
      try {
        var l = await rest('/rest/v1/rpc/mi_pareja', { method: 'POST', body: {} });
        return (l && l.length) ? { id: l[0].id, nombre: l[0].nombre } : null;
      } catch (e) { return null; }
    }
  };
  /* Duración de las sesiones (migración 081): de la primera a la última serie.
     lista(idApp, n) → [{dia, ciclo, fecha, minutos, series}], la más reciente primero. */
  /* Banco de anotaciones del gestor: tarjetas propias para las notas de rutina */
  var notasBanco = {
    lista: async function () { return (await rest('/rest/v1/notas_banco?select=id,texto&order=creado_en.asc')) || []; },
    crea: async function (texto) {
      var r = await rest('/rest/v1/notas_banco', { method: 'POST', body: [{ texto: String(texto || '').trim().slice(0, 120) }], headers: { Prefer: 'return=representation' } });
      return r && r[0];
    },
    borra: async function (id) { await rest('/rest/v1/notas_banco?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); }
  };
  /* Plantillas de día (086): un día de rutina guardado para reutilizarlo; solo del gestor */
  var plantillasDia = {
    lista: async function () { return (await rest('/rest/v1/plantillas_dia?select=id,nombre,contenido,creado_en&order=creado_en.desc&limit=200')) || []; },
    crea: async function (nombre, contenido) {
      var r = await rest('/rest/v1/plantillas_dia', { method: 'POST', body: [{ nombre: String(nombre || '').trim().slice(0, 60), contenido: contenido }], headers: { Prefer: 'return=representation' } });
      return r && r[0];
    },
    borra: async function (id) { await rest('/rest/v1/plantillas_dia?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); },
    renombra: async function (id, nombre) {
      await rest('/rest/v1/plantillas_dia?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { nombre: String(nombre || '').trim().slice(0, 60) }, headers: { Prefer: 'return=minimal' } });
    }
  };
  var duraciones = {
    lista: async function (idApp, n) {
      return (await rest('/rest/v1/rpc/duracion_sesiones', { method: 'POST', body: { p_perfil: await pidDe(idApp), p_n: n || 40 } })) || [];
    }
  };
  /* Máquinas por gimnasio (migración 075): se comparten entre quienes tienen un gimnasio
     con el mismo nombre. lista() → { gimnasio: [{nombre, libras}] } */
  var maquinas = {
    lista: async function () { return (await rest('/rest/v1/rpc/maquinas_lee', { method: 'POST', body: {} })) || {}; },
    pon: async function (gym, nombre, libras) {
      return rest('/rest/v1/rpc/maquina_pon', { method: 'POST', body: { p_gimnasio: String(gym || ''), p_nombre: String(nombre || ''), p_libras: !!libras } });
    }
  };
  var suple = {
    lee: async function (idApp) {
      var pid = await pidDe(idApp);
      return (await rest('/rest/v1/suple_stock?select=id,nombre,unidad,formato,tienda,envases,sueltos,actualizado_en'
        + '&perfil_id=eq.' + pid + '&order=nombre.asc')) || [];
    },
    /* Una fila por persona y suplemento: si ya está, se actualiza. */
    pon: async function (idApp, nombre, campos) {
      var f = { perfil_id: await pidDe(idApp), nombre: String(nombre || '').trim() };
      ['unidad', 'formato', 'tienda', 'envases', 'sueltos'].forEach(function (k) {
        if (campos && campos[k] !== undefined) {
          f[k] = (k === 'unidad' || k === 'tienda') ? campos[k]
            : ((campos[k] === '' || campos[k] === null) ? null : +campos[k]);
        }
      });
      f.actualizado_en = new Date().toISOString();
      var l = await rest('/rest/v1/suple_stock?on_conflict=perfil_id,nombre',
        { method: 'POST', body: [f], headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
      return (l && l[0]) || null;
    },
    borra: async function (id) {
      await rest('/rest/v1/suple_stock?id=eq.' + encodeURIComponent(id),
        { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
  };
  /* Aviso de comida (BUILD 143): {"1":"08:00","3":"14:30","4":""}, por número de comida.
     '' = sin aviso. El servidor (avisa_comidas, cada 5 minutos) manda el aviso a esa hora. */
  var avisosComida = {
    lee: async function (idApp) {
      var pid = await pidDe(idApp);
      var r = await rest('/rest/v1/avisos_comida?select=horas&perfil_id=eq.' + pid);
      return (r && r[0] && r[0].horas) || {};
    },
    guarda: async function (idApp, horas) {
      var pid = await pidDe(idApp), h = {};
      Object.keys(horas || {}).forEach(function (k) { var v = String(horas[k] || '');
        if (/^\d{1,2}$/.test(k) && (v === '' || /^\d{2}:\d{2}$/.test(v))) h[k] = v; });
      await rest('/rest/v1/avisos_comida?on_conflict=perfil_id', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: [{ perfil_id: pid, horas: h, actualizado: new Date().toISOString() }] });
      return h;
    }
  };
  /* Avisos al abrir: día de check (ficha.dia_check, 1 = lunes … 7 = domingo) y último peso apuntado */
  var avisos = {
    mios: async function (idApp) {
      var pid = await pidDe(idApp);
      var f = await rest('/rest/v1/ficha?select=dia_check&perfil_id=eq.' + pid);
      var m = await rest('/rest/v1/medidas?select=fecha&perfil_id=eq.' + pid + '&peso=not.is.null&order=fecha.desc&limit=1');
      return { dia: (f && f[0] && f[0].dia_check) || null, ult: (m && m[0] && m[0].fecha) || null };
    },
    /* Para el gestor: los que tienen día de check, con su último peso (por id de la app) */
    todos: async function () {
      var f = (await rest('/rest/v1/ficha?select=perfil_id,dia_check&dia_check=not.is.null')) || [];
      var desde = new Date(Date.now() - 21 * 86400000).toISOString().slice(0, 10);
      var m = (await rest('/rest/v1/medidas?select=perfil_id,fecha&peso=not.is.null&fecha=gte.' + desde + '&order=fecha.desc&limit=5000')) || [];
      var ult = {}; m.forEach(function (x) { if (!ult[x.perfil_id]) ult[x.perfil_id] = x.fecha; });
      var porPid = {}; f.forEach(function (x) { porPid[x.perfil_id] = { dia: x.dia_check, ult: ult[x.perfil_id] || null }; });
      var out = {}; Object.keys(SB_PERFILES).forEach(function (id) { var p = SB_PERFILES[id]; if (porPid[p]) out[id] = porPid[p]; });
      return out;
    },
    /* Para la lista de personas del gestor: último entreno, entrenos y días de dieta apuntados esta semana y peso medio de esta semana y la anterior (por id de la app) */
    resumen: async function () {
      var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
      var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      var lun = new Date(hoy.getTime() - ((hoy.getDay() + 6) % 7) * 86400000), ant = new Date(lun.getTime() - 7 * 86400000);
      var desde = iso(new Date(hoy.getTime() - 35 * 86400000)), L = iso(lun), A = iso(ant);
      var r = await Promise.all([
        rest('/rest/v1/sesiones?select=perfil_id,fecha&fecha=gte.' + desde + '&order=fecha.desc&limit=5000'),
        rest('/rest/v1/dia_dieta?select=perfil_id,fecha&fecha=gte.' + L + '&limit=5000'),
        rest('/rest/v1/medidas?select=perfil_id,fecha,peso&peso=not.is.null&fecha=gte.' + A + '&limit=5000'),
        rest('/rest/v1/ficha?select=perfil_id,fase').catch(function () { return []; })]);
      var porPid = {}, de = function (pid) { return porPid[pid] || (porPid[pid] = { ult: null, ses: 0, dieta: 0, ps: [], pa: [] }); };
      (r[0] || []).forEach(function (x) { var o = de(x.perfil_id); if (!o.ult || x.fecha > o.ult) o.ult = x.fecha; if (x.fecha >= L) o.ses++; });
      (r[1] || []).forEach(function (x) { de(x.perfil_id).dieta++; });
      (r[2] || []).forEach(function (x) { var o = de(x.perfil_id); (x.fecha >= L ? o.ps : o.pa).push(+x.peso); });
      (r[3] || []).forEach(function (x) { if (x.fase) de(x.perfil_id).fase = x.fase; });
      var med = function (l) { return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; };
      var out = {}; Object.keys(SB_PERFILES).forEach(function (id) { var o = porPid[SB_PERFILES[id]]; if (!o) return;
        out[id] = { ult: o.ult, ses: o.ses, dieta: o.dieta, peso: med(o.ps), pesoAnt: med(o.pa), fase: o.fase || '' }; });
      return out;
    },
    diaLee: async function (idApp) { var f = await rest('/rest/v1/ficha?select=dia_check&perfil_id=eq.' + (await pidDe(idApp))); return (f && f[0] && f[0].dia_check) || null; },
    diaPon: async function (idApp, dia) {
      await rest('/rest/v1/ficha?on_conflict=perfil_id', { method: 'POST', body: [{ perfil_id: await pidDe(idApp), dia_check: dia || null }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
  };
  var peso = {
    lee: async function (idApp, fecha) { return DB.pesoLee(await pidDe(idApp), fecha); },
    pon: async function (idApp, fecha, kg) { return DB.pesoPon(await pidDe(idApp), fecha, kg); },
    historial: async function (idApp) {
      return (await rest('/rest/v1/medidas?select=fecha,peso,datos&perfil_id=eq.' + (await pidDe(idApp)) + '&order=fecha.asc&limit=2000')) || [];
    },
    /* Sensaciones del check (hambre, energía, dieta: 1-5; nota) en medidas.datos.sens, sin pisar lo demás */
    sensaciones: async function (idApp, fecha, sens) {
      var pid = await pidDe(idApp);
      var l = await rest('/rest/v1/medidas?select=datos&perfil_id=eq.' + pid + '&fecha=eq.' + fecha);
      var datos = Object.assign({}, (l && l[0] && l[0].datos) || {}, { sens: sens });
      await rest('/rest/v1/medidas?on_conflict=perfil_id,fecha', { method: 'POST', body: [{ perfil_id: pid, fecha: fecha, datos: datos }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    dia: async function (idApp, fecha) {
      var l = await rest('/rest/v1/medidas?select=peso,datos&perfil_id=eq.' + (await pidDe(idApp)) + '&fecha=eq.' + fecha);
      return (l && l[0]) || null;
    },
    /* Perímetros del día en medidas.datos.perimetros, sin pisar el peso ni las notas ni otras claves de datos */
    perimetros: async function (idApp, fecha, per) {
      var pid = await pidDe(idApp);
      var l = await rest('/rest/v1/medidas?select=datos&perfil_id=eq.' + pid + '&fecha=eq.' + fecha);
      var datos = (l && l[0] && l[0].datos) || {};
      datos = Object.assign({}, datos, { perimetros: per });
      await rest('/rest/v1/medidas?on_conflict=perfil_id,fecha', { method: 'POST', body: [{ perfil_id: pid, fecha: fecha, datos: datos }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
  };
  /* Cardio del día (072, 14/12/2026): fuera de la sesión de entreno. Una fila por
     perfil y fecha con los tipos y los minutos; quitarlo deja la fila vacía. */
  var cardio = {
    lee: async function (idApp, desde) {
      var q = '/rest/v1/cardio_dia?select=fecha,tipos,minutos&perfil_id=eq.' + (await pidDe(idApp)) + (desde ? '&fecha=gte.' + desde : '') + '&order=fecha.asc&limit=2000';
      return ((await rest(q)) || []).filter(function (r) { return (r.tipos && r.tipos.length) || r.minutos; });
    },
    pon: async function (idApp, fecha, tipos, minutos) {
      await rest('/rest/v1/cardio_dia?on_conflict=perfil_id,fecha', { method: 'POST',
        body: [{ perfil_id: await pidDe(idApp), fecha: fecha, tipos: tipos || [], minutos: minutos == null || minutos === '' ? null : Number(minutos) }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    }
  };
  /* Registro de la dieta del día (DIETA). Un dia_dieta por perfil y fecha; el
     estado completo de las líneas va en dia_dieta.notas (JSON) y cada línea
     tocada también como fila de «consumo». */
  var registro = {
    lee: async function (idApp, fecha) {
      var l = await rest('/rest/v1/dia_dieta?select=id,tipo_dia,notas&perfil_id=eq.' + (await pidDe(idApp)) + '&fecha=eq.' + fecha);
      if (!l || !l[0]) return null;
      var st = null; try { st = l[0].notas ? JSON.parse(l[0].notas) : null; } catch (e) {}
      return { tipo: l[0].tipo_dia, estado: st };
    },
    /* Día y líneas de consumo en una sola operación de la base (058). Todas las filas
       llevan los mismos campos: si no, la base rechaza el envío entero. */
    filas: function (estado) {
      var filas = Object.keys(estado.l || {}).map(function (k, i) { var x = estado.l[k];
        return { alimento_id: null, texto: String(x.t || '').slice(0, 300), cantidad: null, unidad: 'linea',
          estado: x.e === 's' ? 'saltado' : x.c ? 'cambiado' : 'hecho', extra: false, orden: i }; });
      (estado.x || []).forEach(function (x, i) { filas.push({ alimento_id: x.a || null, texto: String(x.nom || '').slice(0, 300),
        cantidad: +x.q || null, unidad: x.por === 'unidad' ? 'ud' : x.por === 'ración' ? 'ración' : x.por === '100 ml' ? 'ml' : 'g',
        estado: 'hecho', extra: true, orden: 1000 + i }); });
      /* 20/12 · el cheat: una línea fuera del plan, en raciones (1 = 100 %) */
      if (estado.ch && +estado.ch.pc > 0) filas.push({ alimento_id: null, texto: 'Cheat', cantidad: Math.round(+estado.ch.pc) / 100, unidad: 'ración',
        estado: 'hecho', extra: true, orden: 2000 });
      return filas;
    },
    guarda: async function (idApp, fecha, tipo, estado) {
      var pid = await pidDe(idApp);
      var id = await rest('/rest/v1/rpc/guarda_dia_dieta', { method: 'POST',
        body: { perfil: pid, fecha: fecha, tipo: tipo, notas: JSON.stringify(estado), filas: registro.filas(estado) } });
      if (!id) throw new Error('no se ha guardado el día');
      return id;
    },
    /* Alimentario para los extras: el catálogo común más los alimentos propios */
    alimentos: async function (idApp) {
      var pid = await pidDe(idApp);
      var l = await rest('/rest/v1/alimentos?select=id,nombre,alias,por,kcal,hc,prot,grasa,grupo,etiquetas,perfil_id&or=(perfil_id.is.null,perfil_id.eq.' + pid + ')&order=nombre.asc&limit=2000');
      return (l || []).map(function (a) { var x = aAlim(a); x.mio = !!a.perfil_id; return x; });
    },
    alimentoNuevo: async function (idApp, a) {
      var pid = await pidDe(idApp);
      var l = await rest('/rest/v1/alimentos', { method: 'POST', headers: { Prefer: 'return=representation' },
        body: [{ perfil_id: pid, nombre: a.nombre, marca: a.marca || null, por: a.por, kcal: a.kcal, hc: a.hc, prot: a.prot, grasa: a.grasa,
          fuente: a.fuente || 'usuario', confirmado: false, alias: a.alias && a.alias.length ? a.alias : null }] });
      var x = l && l[0]; if (!x) throw new Error('no se pudo crear el alimento');
      x = aAlim(x); x.mio = true; return x;
    },
    /* Objetivos del día puestos en la Ficha: el más reciente de cada tipo con fecha <= la dada */
    objetivos: async function (idApp) {
      return (await rest('/rest/v1/objetivos?select=tipo_dia,kcal,hc,prot,grasa,desde&perfil_id=eq.' + (await pidDe(idApp)) + '&order=desde.desc&limit=50')) || [];
    },
    dias: async function (idApp) {
      var l = await rest('/rest/v1/dia_dieta?select=fecha,tipo_dia,notas&perfil_id=eq.' + (await pidDe(idApp)) + '&order=fecha.asc&limit=1000') || [];
      return l.map(function (x) { var st = null; try { st = x.notas ? JSON.parse(x.notas) : null; } catch (e) {} return { fecha: x.fecha, tipo: x.tipo_dia, estado: st }; });
    }
  };
  var ficha = {
    lee: async function (idApp) { return DB.fichaLee(await pidDe(idApp)); },
    pon: async function (idApp, campos) { return DB.fichaPon(await pidDe(idApp), campos); },
    /* Para el gestor: el cuestionario de otra persona, por su correo, con su último peso */
    dePersona: async function (correos) {
      for (var i = 0; i < (correos || []).length; i++) {
        var l = await rest('/rest/v1/perfiles?select=id&correo=eq.' + encodeURIComponent(String(correos[i]).toLowerCase()));
        if (!l || !l.length) continue;
        var f = await DB.fichaLee(l[0].id);
        var m = await rest('/rest/v1/medidas?select=fecha,peso&perfil_id=eq.' + l[0].id + '&peso=not.is.null&order=fecha.desc&limit=1');
        return { pid: l[0].id, ficha: f, peso: m && m[0] ? { fecha: m[0].fecha, kg: Number(m[0].peso) } : null };
      }
      return null;
    }
  };
  /* Calculadora de gasto (gestor): datos del atleta, último peso, objetivos y foto */
  var hoyIso = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  var gasto = {
    lee: async function (correos) {
      for (var i = 0; i < (correos || []).length; i++) {
        var l = await rest('/rest/v1/perfiles?select=id,sexo&correo=eq.' + encodeURIComponent(String(correos[i]).toLowerCase()));
        if (!l || !l.length) continue;
        var pid = l[0].id;
        var f = await DB.fichaLee(pid);
        var m = await rest('/rest/v1/medidas?select=fecha,peso&perfil_id=eq.' + pid + '&peso=not.is.null&order=fecha.desc&limit=1');
        var o = await rest('/rest/v1/objetivos?select=tipo_dia,kcal,hc,prot,grasa,desde&perfil_id=eq.' + pid + '&order=desde.desc&limit=200');
        var c = await rest('/rest/v1/calculos?select=creado_en,peso,gasto,objetivo&perfil_id=eq.' + pid + '&order=creado_en.desc&limit=1');
        var obj = {};
        (o || []).forEach(function (x) { if (!obj[x.tipo_dia]) obj[x.tipo_dia] = x; });
        return { pid: pid, sexo: l[0].sexo, ficha: f, peso: m && m[0] ? { fecha: m[0].fecha, kg: Number(m[0].peso) } : null,
                 objetivo: obj, foto: c && c[0] ? c[0] : null };
      }
      return null;
    },
    ficha: async function (pid, campos) { return DB.fichaPon(pid, campos); },
    historial: async function (pid) {
      return (await rest('/rest/v1/medidas?select=fecha,peso,datos&perfil_id=eq.' + pid + '&order=fecha.asc&limit=2000')) || [];
    },
    objetivo: async function (pid, tipo, v) {
      await rest('/rest/v1/objetivos?on_conflict=perfil_id,tipo_dia,desde', { method: 'POST',
        body: [{ perfil_id: pid, tipo_dia: tipo, kcal: v.kcal, hc: v.hc, prot: v.prot, grasa: v.grasa, desde: hoyIso() }],
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
    },
    foto: async function (pid, fila) {
      await rest('/rest/v1/calculos', { method: 'POST', body: [Object.assign({ perfil_id: pid }, fila)], headers: { Prefer: 'return=minimal' } });
    }
  };
  /* ---------- Dietas hechas en el gestor (viven en la base) ---------- */
  var POR = function (p) { p = String(p || '').toLowerCase().replace(/\s+/g, ''); return /unidad/.test(p) ? 'unidad' : /raci/.test(p) ? 'ración' : /ml/.test(p) ? '100 ml' : '100 g'; };
  var DIETA_PID = {};   // id de la app → perfil de la base (lo rellena el gestor al abrir a alguien)
  var SEL_DIETA = 'id,vigente_desde,creada_en,origen,notas,extra,comidas(id,orden,nombre,hora,obj_kcal,obj_prot,obj_hc,obj_grasa,obj_prot_r,obj_hc_r,obj_grasa_r,bloqueada,'
                + 'items(id,grupo,orden,tipo_dia,cantidad,unidad,alimentos(id,nombre,alias,por,kcal,hc,prot,grasa,fibra,grupo,etiquetas)))';
  function aAlim(a) { return { id: a.id, nombre: a.nombre, alias: a.alias || [], por: POR(a.por), kcal: +a.kcal || 0, hc: +a.hc || 0, prot: +a.prot || 0, grasa: +a.grasa || 0, fibra: a.fibra == null ? null : +a.fibra, grupo: a.grupo || '', etiquetas: a.etiquetas || [] }; }
  var hoyD = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  /* La dieta que rige hoy (la más reciente con fecha de inicio <= hoy). Si la 022 no está, la activa. */
  async function vigenteId(pid) {
    try { var v = await rest('/rest/v1/rpc/dieta_vigente', { method: 'POST', body: { perfil: pid } }); if (v !== undefined) return v || null; } catch (e) {}
    var l = await rest('/rest/v1/dietas?select=id&perfil_id=eq.' + pid + '&activa=is.true&origen=eq.gestor');
    return l && l[0] ? l[0].id : null;
  }
  async function dietaPorId(id) {
    if (!id) return null;
    var l = await rest('/rest/v1/dietas?select=' + encodeURIComponent(SEL_DIETA) + '&id=eq.' + id);
    return ordenaDieta(l && l[0]);
  }
  function ordenaDieta(d) {
    if (!d) return null;
    d.comidas = (d.comidas || []).sort(function (a, b) { return a.orden - b.orden; });
    d.comidas.forEach(function (c) {
      var g = {};
      (c.items || []).sort(function (a, b) { return a.grupo - b.grupo || a.orden - b.orden; }).forEach(function (it) {
        var a = it.alimentos; if (!a) return;
        (g[it.grupo] = g[it.grupo] || { dia: it.tipo_dia || 'ambos', alts: [] }).alts.push({
          alim: aAlim(a),
          cant: it.cantidad == null ? '' : Number(it.cantidad) });
      });
      c.lineas = Object.keys(g).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return g[k]; });
      delete c.items;
    });
    return d;
  }
  /* La dieta de la base en las filas que entiende la app diaria:
     [comida, cuándo, «150 g de arroz | 200 g de patata», día] + la tabla @kcal */
  function textoAlt(a) {
    var q = String(a.cant).replace('.', ','), n = a.alim.nombre;
    if (a.alim.por === 'ración') return n;
    if (a.alim.por === 'unidad') return q + ' ' + n;
    return q + (a.alim.por === '100 ml' ? ' ml de ' : ' g de ') + n;
  }
  /* Tomas de suplementación (extra.tomas): producto, cantidad, unidad, momento y
     día. Salen como líneas «Suplementación: …» dentro de su comida, o en su
     propio bloque (Al despertar, Intraentreno, Antes de dormir). */
  var CUENTA = { 'cápsulas': 'cápsula', 'comprimidos': 'comprimido', 'perlas': 'perla', 'cazos': 'cazo', 'gotas': 'gota', 'sobres': 'sobre' };
  function textoToma(t) {
    var q = String(t.cant).replace('.', ','), u = t.ud || 'g';
    if (CUENTA[u] && +t.cant === 1) u = CUENTA[u];
    return 'Suplementación: ' + q + ' ' + u + ' de ' + String(t.nom).trim();
  }
  function dietaAFilas(d) {
    var out = [], vistos = {}, kc = [], ex = d.extra || {};
    var tomas = (Array.isArray(ex.tomas) ? ex.tomas : []).filter(function (t) { return t && String(t.nom || '').trim() && +t.cant > 0; });
    var toma = function (blq, hora, t) { return [blq, hora, textoToma(t), !t.dia || t.dia === 'ambos' ? '' : t.dia]; };
    var de = function (m) { return tomas.filter(function (t) { return t.mom === m; }); };
    de('despertar').forEach(function (t) { out.push(toma('Al despertar', '', t)); });
    (d.comidas || []).forEach(function (c) {
      (c.lineas || []).forEach(function (l) {
        if (!l.alts.length) return;
        out.push([c.nombre, c.hora || '', l.alts.map(textoAlt).join(' | '), l.dia === 'ambos' ? '' : l.dia]);
        l.alts.forEach(function (a) { var x = a.alim; if (vistos[x.id]) return; vistos[x.id] = 1;
          kc.push(['@kcal', [x.nombre].concat(x.alias || []).join('; '), [x.kcal, x.hc, x.prot, x.grasa].join('; '), x.por]); });
      });
      de(String(c.nombre || '').trim()).forEach(function (t) { out.push(toma(c.nombre, c.hora || '', t)); });
    });
    de('intra').forEach(function (t) { out.push(toma('Intraentreno', '', t)); });
    de('dormir').forEach(function (t) { out.push(toma('Antes de dormir', '', t)); });
    /* Las tomas no suman: van en la tabla de kcal con cero, para que la app no
       las marque «sin dato». */
    var kv = {};
    tomas.forEach(function (t) { var n = String(t.nom).trim(), k = n.toLowerCase(); if (kv[k]) return; kv[k] = 1;
      kc.push(['@kcal', n, '0; 0; 0; 0', CUENTA[t.ud] ? 'unidad' : (t.ud === 'ml' ? '100 ml' : '100 g')]); });
    /* pastillero: los suplementos en capsula, para que Meal prep los separe del
       bote del intraentreno y de lo que no va en ninguno de los dos. Las tomas
       entran solas en la lista de suplementos, y las de cápsulas en el pastillero. */
    var une = function (lista, mas) { var o = (Array.isArray(lista) ? lista : []).slice(), v = {};
      o.forEach(function (x) { v[String(x).trim().toLowerCase()] = 1; });
      mas.forEach(function (x) { var k = String(x).trim().toLowerCase(); if (k && !v[k]) { v[k] = 1; o.push(String(x).trim()); } });
      return o; };
    var L = { sup: une(ex.sup, tomas.map(function (t) { return t.nom; })),
      pastillero: une(ex.pastillero, tomas.filter(function (t) { return /^(cápsulas|comprimidos|perlas)$/.test(t.ud); }).map(function (t) { return t.nom; })),
      mensual: Array.isArray(ex.mensual) ? ex.mensual : [] };
    ['sup', 'pastillero', 'mensual'].forEach(function (k) { var v = L[k]; if (v.length) kc.push(['@' + k, '', v.join('; '), '']); });
    return out.concat(kc);
  }
  var dieta = {
    aFilas: dietaAFilas, texto: textoAlt,
    pid: async function (correos) {
      for (var i = 0; i < (correos || []).length; i++) {
        var l = await rest('/rest/v1/perfiles?select=id&correo=eq.' + encodeURIComponent(String(correos[i]).toLowerCase()));
        if (l && l.length) return l[0].id;
      }
      return null;
    },
    /* La pauta de la persona con la que cocinas, leida por su id de perfil y no
       por correo. La app pide las dietas a la hoja de Google, y alli el token
       de cada uno abre la suya y solo la suya; para leer la del otro hace falta
       este camino, que es el que abre el permiso de parejas. Devuelve ya las
       filas en el formato de la app: BLOQUE | CUANDO | TEXTO | DIA. */
    /* Igual que filasDe, pero partiendo del id de la app: resuelve antes que
       perfil de la base le corresponde, por sus correos. */
    filasDeApp: async function (idApp, correos) {
      var pid = DIETA_PID[idApp] || await dieta.pid(correos);
      if (!pid) return null;
      DIETA_PID[idApp] = pid;
      return await dieta.filasDe(pid);
    },
    /* El perfil de la base que corresponde a un id de la app, por el registro
       de usuarios (solo lo puede leer el gestor). */
    pidPorClave: async function (idApp) {
      if (!idApp) return null;
      // un fallo de red no es «no existe»: que lo diga quien pregunta (22/12)
      var l = await rest('/rest/v1/usuarios?select=perfil_id&clave=eq.' + encodeURIComponent(String(idApp).toLowerCase()));
      return (l && l[0] && l[0].perfil_id) || null;
    },
    /* Marca de que la dieta de esa persona ya se trajo de la hoja (052). Mientras
       no exista, el gestor la trae sola al abrirla; en cuanto existe, la hoja
       no se vuelve a mirar nunca, para no pisar lo cambiado después en la base. */
    migrada: async function (pid) {
      var l = await rest('/rest/v1/dieta_migracion?select=resultado,hecha_en&perfil_id=eq.' + pid);
      return (l && l[0]) || null;
    },
    migradaPon: async function (pid, resultado, lineas) {
      await rest('/rest/v1/dieta_migracion?on_conflict=perfil_id', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: [{ perfil_id: pid, resultado: resultado, lineas: lineas == null ? null : lineas, hecha_en: new Date().toISOString() }] });
    },
    filasDe: async function (pid) {
      var dv = await dietaPorId(await vigenteId(pid));
      return dv ? dietaAFilas(dv) : null;
    },
    lee: async function (idApp, correos) {
      // Los usuarios fijos (los del arranque) no traen correo en la ficha del gestor:
      // sin este segundo camino, su dieta no se podía abrir en el editor nuevo.
      var pid = await dieta.pid(correos) || await dieta.pidPorClave(idApp); if (!pid) return null;
      DIETA_PID[idApp] = pid;
      var dv = await dietaPorId(await vigenteId(pid)), prog = null;
      // si esto falla se dice: callarlo enseñaba «sin dieta programada» teniéndola (22/12)
      var pl = await rest('/rest/v1/dietas?select=' + encodeURIComponent(SEL_DIETA) + '&perfil_id=eq.' + pid + '&tipo=eq.dieta&origen=eq.gestor&vigente_desde=gt.' + hoyD() + '&order=creada_en.desc&limit=1');
      prog = ordenaDieta(pl && pl[0]);
      return { pid: pid, dieta: dv, programada: prog };
    },
    /* Nombres de producto del pedido de suplementación de todos (el gestor los ve
       todos): para que una toma se escriba igual que en el pedido. */
    supNombres: async function () {
      return ((await rest('/rest/v1/suple_stock?select=nombre&limit=1000')) || []).map(function (x) { return x.nombre; });
    },
    catalogo: async function () {
      var base = '/rest/v1/alimentos?perfil_id=is.null&order=nombre.asc&select=';
      var sels = ['id,nombre,alias,por,kcal,hc,prot,grasa,fibra,grupo,etiquetas', 'id,nombre,alias,por,kcal,hc,prot,grasa,grupo,etiquetas', 'id,nombre,alias,por,kcal,hc,prot,grasa'];
      for (var k = 0; k < sels.length; k++) {
        try { return ((await rest(base + sels[k])) || []).map(aAlim); }
        catch (e) { if (k === sels.length - 1) throw e; }   // base sin la columna nueva: la anterior
      }
    },
    alimentoPon: async function (a) {
      var l = await rest('/rest/v1/alimentos', { method: 'POST', headers: { Prefer: 'return=representation' },
        body: [Object.assign({ perfil_id: null, nombre: a.nombre, por: a.por, kcal: a.kcal, hc: a.hc, prot: a.prot, grasa: a.grasa, fuente: 'gestor', confirmado: true },
          a.grupo ? { grupo: a.grupo } : {}, (a.etiquetas && a.etiquetas.length) ? { etiquetas: a.etiquetas } : {})] });
      var x = l && l[0]; if (!x) throw new Error('no se pudo crear el alimento');
      return aAlim(x);
    },
    alimentoCambia: async function (id, campos) {
      await rest('/rest/v1/alimentos?id=eq.' + id, { method: 'PATCH', body: campos, headers: { Prefer: 'return=minimal' } });
    },
    /* Las notas que ya has puesto en alguna dieta, una por línea, las más usadas
       primero: para volver a ponerlas sin escribirlas. */
    notasUsadas: async function () {
      var l = (await rest('/rest/v1/dietas?select=notas&origen=eq.gestor&notas=not.is.null&order=creada_en.desc&limit=400')) || [], n = {}, txt = {};
      l.forEach(function (d) { var vistas = {}; String(d.notas || '').split('\n').forEach(function (x) { x = x.trim(); var k = x.toLowerCase();
        if (!x || x.length > 300 || vistas[k]) return; vistas[k] = 1; n[k] = (n[k] || 0) + 1; txt[k] = txt[k] || x; }); });
      return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 200).map(function (k) { return txt[k]; });
    },
    frases: async function () { return (await rest('/rest/v1/frases?select=id,texto&order=orden.asc,creada_en.asc')) || []; },
    frasePon: async function (t) { var l = await rest('/rest/v1/frases', { method: 'POST', body: [{ texto: t }], headers: { Prefer: 'return=representation' } }); return l && l[0]; },
    fraseQuita: async function (id) { await rest('/rest/v1/frases?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); },
    programadaQuita: async function (id) {
      await rest('/rest/v1/dietas?id=eq.' + id + '&tipo=eq.dieta&vigente_desde=gt.' + hoyD(), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    },
    versiones: async function (pid) {
      var l = await rest('/rest/v1/dietas?select=' + encodeURIComponent(SEL_DIETA) + '&perfil_id=eq.' + pid + '&origen=eq.gestor&tipo=eq.dieta&order=creada_en.desc&limit=40');
      return (l || []).map(function (d) { var x = ordenaDieta(d); x.activa = false; return x; });
    },
    vigente: function (pid) { return vigenteId(pid); },
    plantillas: async function (tipo) {
      var l = await rest('/rest/v1/dietas?select=' + encodeURIComponent('nombre,kcal_origen,' + SEL_DIETA) + '&tipo=eq.' + tipo + '&order=creada_en.desc&limit=100');
      return (l || []).map(ordenaDieta);
    },
    plantillaPon: async function (tipo, nombre, j, kcal) {
      return rest('/rest/v1/rpc/guarda_plantilla', { method: 'POST', body: { tipo_: tipo, nombre_: nombre, j: j, kcal: kcal || null } });
    },
    plantillaQuita: async function (id) {
      await rest('/rest/v1/dietas?id=eq.' + id + '&tipo=neq.dieta', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    },
    guarda: async function (pid, j) { return rest('/rest/v1/rpc/guarda_dieta', { method: 'POST', body: { perfil: pid, j: j } }); },
    /* Las líneas con alternativas de todas las dietas y plantillas: el editor aprende de ahí
       qué alternativas y en qué proporción sueles pautar para cada alimento */
    /* Equivalencias del gestor (030): «avena = arroz × 1,3» */
    equivalencias: async function () { return (await rest('/rest/v1/equivalencias?select=id,base_id,alt_id,factor&order=creada_en.asc')) || []; },
    equivalenciaPon: async function (base, alt, factor) {
      var l = await rest('/rest/v1/equivalencias?on_conflict=base_id,alt_id', { method: 'POST', body: [{ base_id: base, alt_id: alt, factor: factor }],
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
      return l && l[0];
    },
    equivalenciaQuita: async function (id) { await rest('/rest/v1/equivalencias?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); },
    /* Registro de dieta de una persona (para el gestor): los últimos días con su estado */
    registro: async function (pid, desde) {
      var l = await rest('/rest/v1/dia_dieta?select=fecha,tipo_dia,notas&perfil_id=eq.' + pid + '&fecha=gte.' + desde + '&order=fecha.asc');
      return (l || []).map(function (x) { var st = null; try { st = x.notas ? JSON.parse(x.notas) : null; } catch (e) {} return { fecha: x.fecha, tipo: x.tipo_dia, estado: st }; });
    },
    pautadas: async function () {
      return (await rest('/rest/v1/items?select=comida_id,grupo,orden,cantidad,alimento_id&cantidad=gt.0&limit=10000')) || [];
    }
  };
  /* Plantillas de entreno del gestor: un ejercicio con sus series o un día entero */
  var rutinaPl = {
    lista: async function (tipo) { return (await rest('/rest/v1/plantillas_rutina?select=id,nombre,datos&tipo=eq.' + tipo + '&order=nombre.asc&limit=500')) || []; },
    pon: async function (tipo, nombre, datos) {
      var yo = null; try { yo = await DB.yo(); } catch (e) {}
      var l = await rest('/rest/v1/plantillas_rutina', { method: 'POST', headers: { Prefer: 'return=representation' },
        body: [{ perfil_id: yo && yo.id || null, tipo: tipo, nombre: String(nombre).trim().slice(0, 120), datos: datos }] });
      return l && l[0];
    },
    quita: async function (id) { await rest('/rest/v1/plantillas_rutina?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); }
  };
  /* Para la app diaria: si esa persona tiene dieta del gestor en la base, es la que se ve */
  async function dietaDeLaBase(idApp) {
    var pid = SB_PERFILES[idApp] || DIETA_PID[idApp]; if (!pid) return null;
    var d = await dietaPorId(await vigenteId(pid));
    return d ? { rows: dietaAFilas(d), instrucciones: d.notas || '', id: d.id, cambios: d.cambios || '', desde: d.vigente_desde } : null;
  }
  /* Consentimiento de datos de salud (028): una fila por aceptación, con la versión del texto */
  /* Derecho de acceso y de supresión (029): solo el gestor */
  var privacidad = {
    exporta: function (pid) { return rest('/rest/v1/rpc/exporta_perfil', { method: 'POST', body: { perfil: pid } }); },
    borra: function (pid, nombre) { return rest('/rest/v1/rpc/borra_perfil', { method: 'POST', body: { perfil: pid, nombre_confirma: nombre } }); }
  };
  var consent = {
    mio: async function () {
      var yo = await DB.yo(); if (!yo) return null;
      var l = await rest('/rest/v1/consentimientos?select=version,aceptado_en&perfil_id=eq.' + yo.id + '&order=aceptado_en.desc');
      return { perfil: yo.id, lista: l || [] };
    },
    pon: async function (version) {
      var yo = await DB.yo(); if (!yo) throw new Error('sin perfil en la base');
      await rest('/rest/v1/consentimientos', { method: 'POST', headers: { Prefer: 'return=minimal' },
        body: [{ perfil_id: yo.id, version: String(version).slice(0, 40), agente: String((navigator && navigator.userAgent) || '').slice(0, 200) }] });
    },
    dePerfil: async function (pid) {
      return (await rest('/rest/v1/consentimientos?select=version,aceptado_en&perfil_id=eq.' + pid + '&order=aceptado_en.desc')) || [];
    }
  };
  /* Editar la rutina activa desde el gestor (039: guarda_rutina, todo en una transacción).
     lee: la rutina tal cual está en la base, con los ids de las series ya apuntadas (no se pueden quitar). */
  var rutinaEd = {
    puede: async function (idApp) { if (!usaSB || !ses) return false; if (SB_PERFILES[idApp]) return true; return mapeaSinHoja(idApp); },
    /* Mesociclo nuevo como borrador (056): la persona no lo ve hasta activarlo */
    borrador: async function (idApp) {
      var pid = await pidDe(idApp);
      var l = await rest('/rest/v1/rutinas?select=id,nombre,creado_en,programada,programada_error&perfil_id=eq.' + pid + '&borrador=is.true&es_plantilla=is.false&order=creado_en.desc&limit=1');
      return (l && l[0]) || null;
    },
    creaBorrador: async function (idApp, desde) {
      var pid = await pidDe(idApp);
      return rest('/rest/v1/rpc/rutina_borrador', { method: 'POST', body: { p_perfil: pid, p_desde: desde || null } });
    },
    activaBorrador: async function (rid) { var r = await rest('/rest/v1/rpc/activa_borrador', { method: 'POST', body: { p_rutina: rid } }); cache = {}; return r; },
    /* Que el borrador entre solo un día (085); null quita la programación */
    programaBorrador: async function (rid, fecha) { return rest('/rest/v1/rpc/programa_borrador', { method: 'POST', body: { p_rutina: rid, p_fecha: fecha || null } }); },
    descartaBorrador: async function (rid) { return rest('/rest/v1/rpc/descarta_borrador', { method: 'POST', body: { p_rutina: rid } }); },
    /* Una rutina concreta por su id (el borrador), con la misma forma que «lee» */
    leeRutina: async function (idApp, rid) {
      var pid = await pidDe(idApp);
      var sel = 'id,nombre,programada,programada_error,dias(id,nombre,orden,es_descanso,ejercicios(id,orden,bloque,aviso,nota_bloque,nombre,enlace,modo,series_prescritas(id,orden,reps,rir,descanso,notas,distancia,tiempo,pulso,esfuerzo,peso)))';
      var rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel) + '&id=eq.' + rid + '&perfil_id=eq.' + pid + '&dias.ejercicios.retirado=is.false');
      var r = rs && rs[0]; if (!r) throw new Error('ese borrador ya no está');
      var ord = function (a, b) { return (a.orden || 0) - (b.orden || 0); };
      return { rutina: r.id, nombre: r.nombre, programada: r.programada || null, programadaError: r.programada_error || null, dias: (r.dias || []).slice().sort(ord).map(function (d) {
        return { id: d.id, nombre: d.nombre, es_descanso: !!d.es_descanso, conSesiones: false,
          ejercicios: (d.ejercicios || []).slice().sort(ord).map(function (e) {
            return { id: e.id, nombre: e.nombre, bloque: e.bloque || '', aviso: e.aviso || '', nota_bloque: e.nota_bloque || '', enlace: e.enlace || '', modo: e.modo || 'fuerza',
              series: (e.series_prescritas || []).slice().sort(ord).map(function (x) {
                return Object.assign({ id: x.id, reps: x.reps || '', rir: x.rir || '', descanso: x.descanso == null ? '' : String(x.descanso), notas: x.notas || '', hecha: false }, metEd(x)); }) }; }) }; }) };
    },
    lee: async function (idApp) {
      if (!(await rutinaEd.puede(idApp))) throw new Error('esta persona aún no tiene su entreno en la base');
      var c = await DB.rutina(await pidDe(idApp)), hechas = {};
      (c.sesiones || []).forEach(function (x) { (x.series || []).forEach(function (y) { if (y.serie_prescrita_id) hechas[y.serie_prescrita_id] = 1; }); });
      var conSes = {}; (c.sesiones || []).forEach(function (x) { conSes[x.dia_id] = 1; });
      return { rutina: c.rutina, dias: c.dias.map(function (d) {
        return { id: d.id, nombre: d.nombre, es_descanso: !!d.es_descanso, conSesiones: !!conSes[d.id],
          ejercicios: (d.ejercicios || []).slice().sort(function (a, b) { return a.orden - b.orden; }).map(function (e) {
            var sp = (e.series_prescritas || []).slice().sort(function (a, b) { return a.orden - b.orden; });
            return { id: e.id, nombre: e.nombre, bloque: e.bloque || '', aviso: e.aviso || '', nota_bloque: e.nota_bloque || '', enlace: e.enlace || '', modo: e.modo || 'fuerza',
              series: sp.map(function (x) { return Object.assign({ id: x.id, reps: x.reps || '', rir: x.rir || '', descanso: x.descanso == null ? '' : String(x.descanso), notas: x.notas || '', hecha: !!hechas[x.id] }, metEd(x)); }) }; }) }; }) };
    },
    /* Los bloques (mesociclos) de una persona: el de ahora y los terminados, con lo que se apuntó en cada uno */
    bloques: async function (idApp) {
      var pid = await pidDe(idApp);
      var rs = await rest('/rest/v1/rutinas?select=id,nombre,activa,desde,hasta,creado_en,es_plantilla,borrador&perfil_id=eq.' + pid + '&order=creado_en.desc&limit=24');
      rs = (rs || []).filter(function (r) { return !r.es_plantilla && !r.borrador; });
      if (!rs.length) return [];
      var ids = rs.map(function (r) { return r.id; });
      var dias = (await rest('/rest/v1/dias?select=id,rutina_id,es_descanso&rutina_id=in.(' + ids.join(',') + ')&limit=800')) || [];
      var dIds = dias.map(function (d) { return d.id; });
      var ses = dIds.length ? ((await rest('/rest/v1/sesiones?select=id,dia_id,ciclo,fecha&dia_id=in.(' + dIds.join(',') + ')&limit=6000')) || []) : [];
      var deDia = {}; dias.forEach(function (d) { deDia[d.id] = d.rutina_id; });
      var por = {};
      ses.forEach(function (x) { var r = deDia[x.dia_id]; if (!r) return;
        var o = por[r] || (por[r] = { ses: 0, mic: 0, ini: null, fin: null });
        o.ses++; if ((x.ciclo || 0) > o.mic) o.mic = x.ciclo || 0;
        if (x.fecha) { if (!o.ini || x.fecha < o.ini) o.ini = x.fecha; if (!o.fin || x.fecha > o.fin) o.fin = x.fecha; } });
      return rs.map(function (r) {
        var o = por[r.id] || { ses: 0, mic: 0, ini: null, fin: null };
        var dd = dias.filter(function (d) { return d.rutina_id === r.id; });
        return { id: r.id, nombre: r.nombre, activa: !!r.activa, desde: r.desde, hasta: r.hasta, creado_en: r.creado_en,
          dias: dd.filter(function (d) { return !d.es_descanso; }).length, diasTot: dd.length,
          ses: o.ses, mic: o.mic, ini: o.ini, fin: o.fin };
      });
    },
    /* Un bloque con todo lo suyo, para comparar: ejercicios, series prescritas, lo apuntado y el peso corporal */
    bloque: async function (idApp, rid) {
      var pid = await pidDe(idApp);
      var sel = 'id,nombre,desde,hasta,activa,dias(id,nombre,orden,es_descanso,ejercicios(id,orden,nombre,'
              + 'series_prescritas(id,orden,reps,rir))),'
              + 'sesiones(id,dia_id,ciclo,fecha,series(id,serie_prescrita_id,peso,reps))';
      var rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel) + '&id=eq.' + rid + '&perfil_id=eq.' + pid);
      var r = rs && rs[0]; if (!r) throw new Error('ese bloque ya no está');
      var f = (r.sesiones || []).map(function (x) { return x.fecha; }).filter(Boolean).sort();
      var pesos = [];
      if (f.length) pesos = (await rest('/rest/v1/medidas?select=fecha,peso&perfil_id=eq.' + pid + '&peso=not.is.null&fecha=gte.' + f[0] + '&fecha=lte.' + f[f.length - 1] + '&order=fecha.asc&limit=400')) || [];
      return { rutina: { id: r.id, nombre: r.nombre, desde: r.desde, hasta: r.hasta, activa: !!r.activa },
        dias: r.dias || [], sesiones: r.sesiones || [], pesos: pesos };
    },
    biblioteca: async function () { return (await rest('/rest/v1/biblioteca?select=nombre,enlace,grupo,modo,campos,defectos&order=nombre.asc&limit=2000')) || []; },
    /* Copiar una rutina: de otra persona o de una plantilla. Antes, a quien no
       tenia rutina no habia forma de ponerle una desde el gestor. */
    origenes: async function () {
      var sel = 'id,nombre,activa,es_plantilla,plantilla_nom,desde,perfil_id,perfiles(nombre),dias(id,es_descanso,ejercicios(id))';
      var rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel)
        + '&or=(activa.is.true,es_plantilla.is.true)&borrador=is.false&order=creado_en.desc&limit=120');
      return (rs || []).map(function (r) {
        var dd = r.dias || [], ej = 0;
        dd.forEach(function (d) { ej += (d.ejercicios || []).length; });
        return { id: r.id, nombre: r.nombre, plantilla: !!r.es_plantilla,
          quien: r.es_plantilla ? (r.plantilla_nom || r.nombre) : (((r.perfiles || {}).nombre) || ''),
          desde: r.desde, dias: dd.filter(function (d) { return !d.es_descanso; }).length, ejs: ej };
      }).filter(function (r) { return r.dias > 0; });
    },
    /* La estructura, sin ningun id: asi guarda_rutina la crea entera de cero y
       no se toca nada de la rutina de la que se copia. */
    copia: async function (rid) {
      var sel = 'id,nombre,dias(nombre,orden,es_descanso,ejercicios(orden,bloque,aviso,nota_bloque,nombre,enlace,modo,'
              + 'series_prescritas(orden,reps,rir,descanso,notas,distancia,tiempo,pulso,esfuerzo,peso)))';
      var rs = await rest('/rest/v1/rutinas?select=' + encodeURIComponent(sel) + '&id=eq.' + rid + '&dias.ejercicios.retirado=is.false');
      var r = rs && rs[0]; if (!r) throw new Error('esa rutina ya no esta');
      var ord = function (a, b) { return (a.orden || 0) - (b.orden || 0); };
      return { nombre: r.nombre, dias: (r.dias || []).slice().sort(ord).map(function (d) {
        return { id: null, nombre: d.nombre, es_descanso: !!d.es_descanso, conSesiones: false,
          ejercicios: (d.ejercicios || []).slice().sort(ord).map(function (e) {
            return { id: null, nombre: e.nombre, bloque: e.bloque || '', aviso: e.aviso || '', nota_bloque: e.nota_bloque || '', enlace: e.enlace || '', modo: e.modo || 'fuerza',
              series: (e.series_prescritas || []).slice().sort(ord).map(function (x) {
                return Object.assign({ id: null, reps: x.reps || '', rir: x.rir || '',
                  descanso: x.descanso == null ? '' : String(x.descanso), notas: x.notas || '', hecha: false }, metEd(x)); }) }; }) }; }) };
    },
    crea: async function (idApp, nombre) {
      var pid = await pidDe(idApp);
      var r = await rest('/rest/v1/rpc/crea_rutina', { method: 'POST', body: { p_perfil: pid, p_nombre: nombre || null } });
      cache = {};
      return r;
    },
    plantilla: async function (rid, nombre) {
      var r = await rest('/rest/v1/rpc/plantilla_rutina', { method: 'POST', body: { p_rutina: rid, p_nombre: nombre } });
      cache = {};
      return r;
    },
    guarda: async function (idApp, rutinaId, dias) {
      var limpio = dias.map(function (d) { return { id: d.id || null, nombre: d.nombre, es_descanso: !!d.es_descanso,
        ejercicios: d.es_descanso ? [] : d.ejercicios.map(function (e) { return { id: e.id || null, nombre: e.nombre, bloque: e.bloque || '', aviso: e.aviso || '', nota_bloque: e.nota_bloque || '', enlace: e.enlace || '',
          modo: e.modo || 'fuerza',
          series: e.series.map(function (x) { return Object.assign({ id: x.id || null, reps: x.reps || '', rir: x.rir || '', descanso: x.descanso === '' || x.descanso == null ? '' : String(x.descanso), notas: x.notas || '' },
            { distancia: x.distancia == null ? '' : String(x.distancia), tiempo: x.tiempo == null ? '' : String(x.tiempo), pulso: x.pulso == null ? '' : String(x.pulso),
              esfuerzo: x.esfuerzo == null ? '' : String(x.esfuerzo), peso: x.peso == null ? '' : String(x.peso) }); }) }; }) }; });
      var r = await rest('/rest/v1/rpc/guarda_rutina', { method: 'POST', body: { p_rutina: rutinaId, p_dias: limpio } });
      cache = {};
      return r;
    }
  };
  /* ---------- avisos push (fin del descanso) ----------
     En iPhone la app no puede programar un aviso por su cuenta cuando está
     cerrada, así que lo manda el servidor. Aquí solo: pedir la clave, darse
     de alta y pedir una prueba. La función vive en /functions/v1/push. */
  function b64aBytes(s) {
    var t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    t += '='.repeat((4 - t.length % 4) % 4);
    var b = atob(t), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  var fn = function (accion, mas) {
    return rest('/functions/v1/push', { method: 'POST', body: Object.assign({ accion: accion }, mas || {}) });
  };
  var push = {
    /* Qué se puede hacer en este móvil, sin pedir ningún permiso todavía */
    estado: async function () {
      var e = { soporta: false, instalada: true, permiso: 'default', activa: false, endpoint: '' };
      var ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      if (ios && navigator.standalone === false) e.instalada = false;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return e;
      e.soporta = true;
      e.permiso = Notification.permission;
      try {
        var reg = await navigator.serviceWorker.ready;
        var sub = await reg.pushManager.getSubscription();
        if (sub) { e.activa = true; e.endpoint = sub.endpoint; }
      } catch (err) {}
      return e;
    },
    /* Pide permiso, se suscribe y lo guarda. Devuelve el estado nuevo. */
    activa: async function () {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('este navegador no sabe recibir avisos');
      var permiso = await Notification.requestPermission();
      if (permiso !== 'granted') throw new Error(permiso === 'denied'
        ? 'has dicho que no a los avisos: se cambia en los ajustes del móvil, en la ficha de la app'
        : 'no se ha dado permiso para los avisos');
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) {
        var c = await fn('clave');
        if (!c || !c.publica) throw new Error('el servidor no ha dado la clave de avisos');
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(c.publica) });
      }
      var j = sub.toJSON();
      await fn('suscribe', { sub: { endpoint: j.endpoint, keys: j.keys }, agente: String(navigator.userAgent || '').slice(0, 200) });
      return push.estado();
    },
    /* Aviso de prueba a este perfil */
    prueba: function (texto) { return fn('prueba', texto ? { texto: texto } : {}); },
    /* Aviso para dentro de N segundos (fin del descanso). Devuelve {id} o
       {no:'largo'|'corto'} si el servidor no puede esperar tanto. */
    programa: function (seg, texto) { return fn('programa', { en: Math.round(seg), texto: texto || '' }); },
    cancela: function (id) { return id ? fn('cancela', { id: id }) : Promise.resolve({ ok: true }); },
    apaga: async function () {
      try {
        var reg = await navigator.serviceWorker.ready;
        var sub = await reg.pushManager.getSubscription();
        if (sub) { try { await fn('baja', { endpoint: sub.endpoint }); } catch (e) { /* sin red: se da de baja aquí y el servidor la quita al fallarle */ } await sub.unsubscribe(); }
      } catch (err) {}
      return push.estado();
    }
  };

  window.TRACKER_SB = { activo: function () { return usaSB && !!ses; }, rutina: rutinaEd,
    /* Correo con el que se entró en la base (para enseñarlo en la app) */
    correo: function () {
      if (!ses) return '';
      if (ses.user && ses.user.email) return String(ses.user.email);
      try { var p = String(ses.access_token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        return String((JSON.parse(decodeURIComponent(escape(atob(p)))) || {}).email || ''); } catch (e) { return ''; }
    },
    checks: checks, push: push, consent: consent, privacidad: privacidad, faltaSesion: function () { return faltaSesion && !(usaSB && ses); }, cierraTodo: cierraTodo, cierraEsta: cierraEsta, peso: peso, avisos: avisos, avisosComida: avisosComida, errores: errores, volumen: volumen, cuotas: cuotas, cardio: cardio, suple: suple, maquinas: maquinas, duraciones: duraciones, notasBanco: notasBanco, plantillasDia: plantillasDia, parejas: parejas, registro: registro, rutinaPl: rutinaPl, ficha: ficha, gasto: gasto, dieta: dieta, rejilla: rejilla, huellaFila: huellaFila, huella: huella,
    fechaIso: fechaIso, cicloDeCol: cicloDeCol, _DB: DB, _accion: accion, _cache: function () { cache = {}; }, _casa: casaPerfiles, _mapa: function () { return SB_PERFILES; } };
})();
