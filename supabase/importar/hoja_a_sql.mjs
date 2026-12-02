#!/usr/bin/env node
/* hoja_a_sql.mjs — vuelca la hoja de entreno de una persona a SQL de Supabase.
 *
 * Uso:  node hoja_a_sql.mjs <volcado.json> <opciones.json>  > salida.sql
 *
 * volcado.json: { "<pestaña>": { "rows": [[celdas…]…], "links": { "<fila>": "<url>" } }, … ,
 *                 "LEYENDA": { "rows": … } }
 *   Lo da la API de Sheets (formattedValue + hyperlink); no hace falta cuenta
 *   de servicio: el volcado se saca con el conector de Google Sheets.
 * opciones.json: { "perfil": "<uuid>", "rutina": "<nombre>", "desde": "AAAA-MM-DD",
 *                  "hoja": "<id de la hoja>", "anio": 2026, "reemplazar": true }
 *
 * Mismas reglas que la app (parseSheet): fila de bloque = nombre en A y nada de
 * prescripción; fila de serie = reps, RIR o descanso; el nombre solo en la
 * primera serie; «MICROCICLO n» cada 4 columnas desde G con «fecha · gimnasio»
 * en la celda de al lado; PESO que no es número va a peso_texto.
 * Todo en una transacción: o entra entero o no entra nada.
 */
import { readFileSync } from 'fs';
import { randomUUID } from 'crypto';

const [, , fVol, fOpc] = process.argv;
const V = JSON.parse(readFileSync(fVol, 'utf8'));
const O = JSON.parse(readFileSync(fOpc, 'utf8'));
const q = v => v === null || v === undefined || v === '' ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
const num = v => { const t = String(v ?? '').trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(t) ? t : null; };
const MES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };

function fechaDe(t, anio) {
  const m = String(t || '').split('·')[0].trim().match(/^(\d{1,2})\s*([A-Za-zÁÉÍÓÚáéíóú]{3})/);
  if (!m) return null;
  const mes = MES[m[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
  if (!mes) return null;
  // El mesociclo empieza en noviembre: enero y siguientes son del año siguiente.
  const y = mes < 7 && anio ? anio + 1 : anio;
  return `${y}-${String(mes).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
}
function descanso(t) {
  const m = String(t || '').toLowerCase().match(/([\d.,]+)\s*(min|s)/);
  if (!m) return null;
  const v = parseFloat(m[1].replace(',', '.'));
  return Math.round(m[2] === 'min' ? v * 60 : v);
}

const ley = Object.fromEntries((V.LEYENDA?.rows || []).map(r => [String(r[0] || '').trim(), String(r[1] || '').trim()]));
const split = (ley.Split || '').split('·').map(x => x.trim().replace(/^D\d+\s+/, '')).filter(Boolean);
if (!split.length) throw new Error('LEYENDA sin línea Split');

const sql = ['begin;'];
const P = O.perfil;
if (O.reemplazar) sql.push(`delete from rutinas where perfil_id = ${q(P)};`);
const rid = randomUUID();
sql.push(`insert into rutinas (id, perfil_id, nombre, activa, desde) values (${q(rid)}, ${q(P)}, ${q(O.rutina)}, true, ${q(O.desde)});`);
if (O.hoja) sql.push(`update perfiles set hoja = ${q(O.hoja)} where id = ${q(P)};`);
sql.push(`create temp table _gim on commit drop as select id, nombre, habitual from gimnasios where perfil_id = ${q(P)};`);

const resumen = [];
split.forEach((nom, i) => {
  const desc = /^descanso$/i.test(nom);
  const did = randomUUID(), nombreDia = desc ? 'Descanso' : nom;
  sql.push(`insert into dias (id, rutina_id, perfil_id, nombre, orden, es_descanso) values (${q(did)}, ${q(rid)}, ${q(P)}, ${q(nombreDia)}, ${i + 1}, ${desc});`);
  if (desc) return;
  const T = V[nom]; if (!T) throw new Error('falta la pestaña ' + nom);
  const R = T.rows, links = T.links || {};
  // microciclos: cabecera «MICROCICLO n» en la fila 1
  const mic = [];
  (R[0] || []).forEach((c, j) => { const m = String(c).match(/^\s*(?:MICROCICLO|ROLL)\s+(\d+)/i); if (m) mic.push({ n: +m[1], col: j, et: String(R[0][j + 1] || '').trim() }); });
  // sesiones: con fecha o con algún dato
  const ses = {};
  let bloque = '', aviso = '', ej = null, oe = 0, nSer = 0, nReg = 0;
  const filas = [];
  for (let i = 2; i < R.length; i++) {
    const r = R[i] || [], g = k => String(r[k] ?? '').trim();
    const a = g(0), reps = g(2), rir = g(3), de = g(4), nota = g(5);
    if (a && !reps && !rir && !de) { bloque = a; aviso = nota; ej = null; continue; }
    if (!reps && !rir && !de) continue;
    if (a || !ej) {
      ej = { id: randomUUID(), orden: ++oe, nombre: a || '(sin nombre)', cfg: g(1), enlace: links[i + 1] || null, bloque, aviso, n: 0 };
      sql.push(`insert into ejercicios (id, dia_id, perfil_id, orden, bloque, aviso, nombre, config, enlace) values (${q(ej.id)}, ${q(did)}, ${q(P)}, ${ej.orden}, ${q(bloque)}, ${q(aviso)}, ${q(ej.nombre)}, ${q(ej.cfg)}, ${q(ej.enlace && /^https?:\/\//i.test(ej.enlace) ? ej.enlace : null)});`);
    }
    const sid = randomUUID(); nSer++;
    sql.push(`insert into series_prescritas (id, ejercicio_id, perfil_id, orden, reps, rir, descanso, notas) values (${q(sid)}, ${q(ej.id)}, ${q(P)}, ${++ej.n}, ${q(reps)}, ${q(rir)}, ${descanso(de) ?? 'null'}, ${q(nota)});`);
    filas.push({ sid, r, orden: ej.n });
  }
  mic.forEach(m => {
    const datos = filas.filter(f => [0, 1, 2, 3].some(k => String(f.r[m.col + k] ?? '').trim() !== ''));
    if (!m.et && !datos.length) return;
    const fecha = fechaDe(m.et, O.anio), gim = (m.et.split('·')[1] || '').trim();
    const sesId = randomUUID();
    sql.push(`insert into sesiones (id, perfil_id, dia_id, ciclo, fecha, gimnasio_id, gimnasio_libre) values (${q(sesId)}, ${q(P)}, ${q(did)}, ${m.n}, ${q(fecha)}, `
      + (gim ? `(select id from _gim where lower(nombre) = lower(${q(gim)}))` : `(select id from _gim where habitual)`)
      + `, ${gim ? `case when exists (select 1 from _gim where lower(nombre) = lower(${q(gim)})) then null else ${q(gim)} end` : 'null'});`);
    datos.forEach(f => {
      const c = k => String(f.r[m.col + k] ?? '').trim();
      const w = c(0), pn = num(w);
      nReg++;
      sql.push(`insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste) values (${q(sesId)}, ${q(f.sid)}, ${q(P)}, ${f.orden}, ${pn ?? 'null'}, ${pn === null ? q(w) : 'null'}, ${q(c(1))}, ${q(c(2))}, ${q(c(3))});`);
    });
    resumen.push(`${nom} M${m.n} ${fecha || 'sin fecha'}${gim ? ' · ' + gim : ''}: ${datos.length} series`);
  });
  resumen.push(`${nom}: ${oe} ejercicios, ${nSer} series prescritas`);
});
sql.push('commit;');
process.stdout.write(sql.join('\n') + '\n');
process.stderr.write(resumen.join('\n') + '\n');
