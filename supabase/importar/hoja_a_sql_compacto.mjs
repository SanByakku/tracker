// Genera un único DO $$ … $$ con los datos en JSON compacto (mucho más corto que un INSERT por fila)
import { readFileSync } from 'fs';
const V=JSON.parse(readFileSync(process.argv[2],'utf8')), O=JSON.parse(readFileSync(process.argv[3],'utf8'));
const MES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,oct:10,nov:11,dic:12};
const fecha=t=>{const m=String(t||'').split('·')[0].trim().match(/^(\d{1,2})\s*([A-Za-z]{3})/); if(!m) return null; const mes=MES[m[2].toLowerCase()]; if(!mes) return null; const y=mes<7?O.anio+1:O.anio; return `${y}-${String(mes).padStart(2,'0')}-${String(+m[1]).padStart(2,'0')}`;};
const desc=t=>{const m=String(t||'').toLowerCase().match(/([\d.,]+)\s*(min|s)/); if(!m) return null; const v=parseFloat(m[1].replace(',','.')); return Math.round(m[2]==='min'?v*60:v);};
const ley=Object.fromEntries((V.LEYENDA.rows||[]).map(r=>[String(r[0]||'').trim(),String(r[1]||'').trim()]));
const split=ley.Split.split('·').map(x=>x.trim().replace(/^D\d+\s+/,'')).filter(Boolean);
const dias=split.map(nom=>{
  if(/^descanso$/i.test(nom)) return {n:'Descanso',d:1};
  const R=V[nom].rows, L=V[nom].links||{};
  const mic=[]; (R[0]||[]).forEach((c,j)=>{const m=String(c).match(/^\s*(?:MICROCICLO|ROLL)\s+(\d+)/i); if(m){ const cel=String(R[0][j+1]||''), cm=(cel.split('\n')[1]||'').trim().match(/^cardio\s*:\s*(.+)$/i); mic.push({n:+m[1],col:j,et:cel.split('\n')[0].trim(),ca:cm?cm[1].trim():null}); }});
  const ej=[]; let bl='',av='',e=null;
  for(let i=2;i<R.length;i++){ const r=R[i]||[], g=k=>String(r[k]??'').trim();
    const a=g(0),reps=g(2),rir=g(3),de=g(4),nota=g(5);
    if(a&&!reps&&!rir&&!de){bl=a;av=nota;e=null;continue;}
    if(!reps&&!rir&&!de) continue;
    if(a||!e){ const l=L[i+1]; e={n:a||'(sin nombre)',c:g(1)||null,b:bl||null,a:av||null,l:l&&/^https?:\/\//i.test(l)?l:null,s:[]}; ej.push(e); }
    const reg=[]; mic.forEach(m=>{ const c=k=>String(r[m.col+k]??'').trim(); if([0,1,2,3].some(k=>c(k)!=='')) reg.push([m.n,c(0),c(1),c(2),c(3)]); });
    e.s.push([reps||null,rir||null,desc(de),nota||null,reg]);
  }
  const ses=mic.filter(m=>m.et||m.ca||ej.some(x=>x.s.some(s=>s[4].some(r=>r[0]===m.n)))).map(m=>[m.n,fecha(m.et),(m.et.split('·')[1]||'').trim()||null,m.et||null,m.ca]);
  return {n:nom,ej,ses};
});
const J=JSON.stringify({p:O.perfil,r:O.rutina,desde:O.desde,hoja:O.hoja,dias}).replace(/\$/g,'\\u0024');
process.stdout.write(`do $imp$
declare J jsonb := $j$${J}$j$; P uuid; rid uuid; did uuid; eid uuid; spid uuid; sid uuid; d jsonb; e jsonb; s jsonb; g jsonb; x jsonb; io int; eo int; so int; num text;
begin
  P := (J->>'p')::uuid;
  delete from rutinas where perfil_id = P;
  insert into rutinas (perfil_id, nombre, activa, desde) values (P, J->>'r', true, (J->>'desde')::date) returning id into rid;
  update perfiles set hoja = J->>'hoja' where id = P;
  io := 0;
  for d in select * from jsonb_array_elements(J->'dias') loop
    io := io + 1;
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso) values (rid, P, d->>'n', io, coalesce((d->>'d')::int,0)=1) returning id into did;
    if coalesce((d->>'d')::int,0)=1 then continue; end if;
    create temp table if not exists _ses (ciclo int, id uuid) on commit drop; delete from _ses where true;   -- la API exige WHERE en los DELETE
    for g in select * from jsonb_array_elements(d->'ses') loop
      insert into sesiones (perfil_id, dia_id, ciclo, fecha, etiqueta, cardio, gimnasio_id, gimnasio_libre)
      values (P, did, (g->>0)::int, (g->>1)::date, g->>3, g->>4,
        coalesce((select id from gimnasios where perfil_id=P and lower(nombre)=lower(g->>2)), case when g->>2 is null then (select id from gimnasios where perfil_id=P and habitual) end),
        case when g->>2 is not null and not exists (select 1 from gimnasios where perfil_id=P and lower(nombre)=lower(g->>2)) then g->>2 end)
      returning id into sid;
      insert into _ses values ((g->>0)::int, sid);
    end loop;
    eo := 0;
    for e in select * from jsonb_array_elements(d->'ej') loop
      eo := eo + 1;
      insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, enlace)
      values (did, P, eo, e->>'b', e->>'a', e->>'n', e->>'c', e->>'l') returning id into eid;
      so := 0;
      for s in select * from jsonb_array_elements(e->'s') loop
        so := so + 1;
        insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, notas)
        values (eid, P, so, s->>0, s->>1, (s->>2)::int, s->>3) returning id into spid;
        for x in select * from jsonb_array_elements(s->4) loop
          num := replace(btrim(x->>1), ',', '.');
          insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste)
          values ((select id from _ses where ciclo=(x->>0)::int), spid, P, so,
            case when num ~ '^-?\\d+(\\.\\d+)?$' then num::numeric end,
            case when num ~ '^-?\\d+(\\.\\d+)?$' then null else nullif(x->>1,'') end,
            nullif(x->>2,''), nullif(x->>3,''), nullif(x->>4,''));
        end loop;
      end loop;
    end loop;
  end loop;
end $imp$;
`);
