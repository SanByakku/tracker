/* Gestor de TRACKER XLIV (BUILD 112). Se carga solo al entrar en el gestor. */
function estadoHtml(){
  const e=gestEstado; if(!e) return '';
  const av=e.avisos||[], f=String(e.fecha||'').split('-').reverse().join('/');
  if(e.ok) return '<div class="gest-est ok">Sistema al día · comprobado el '+esc(f)+'</div>';
  return '<details class="gest-est"><summary><b>Comprobación del '+esc(f)+'</b>: '+av.length+(av.length===1?' cosa que mirar':' cosas que mirar')+'</summary>'
    +'<ul>'+av.map(a=>'<li>'+esc(a.texto)+(a.tipo==='errores'?' — <button class="lnk" data-err="1">ver errores</button>':'')+'</li>').join('')+'</ul></details>';
}
async function pintaErrores(caja){
  const T=window.TRACKER_SB; if(!caja) return;
  if(!T||!T.errores||!(T.activo&&T.activo())){ caja.innerHTML=''; return; }
  caja.innerHTML='<div class="lab">Errores de la app · 7 días</div><div class="msg">Leyendo…</div>';
  let l=[]; try{ l=await T.errores.lista(7); }catch(e){ caja.innerHTML='<div class="lab">Errores de la app · 7 días</div><div class="msg bad">No he podido leerlos: '+esc((e&&e.message)||e)+'.</div>'; return; }
  if(!l.length){ caja.innerHTML='<div class="lab">Errores de la app · 7 días</div><div class="gley">Ninguno. 👍</div>'; return; }
  const g={}; l.forEach(x=>{ const k=x.mensaje; (g[k]=g[k]||{n:0,quien:{},ult:x.creado_en,x:x}).n++; g[k].quien[(x.perfiles&&x.perfiles.nombre)||'sin sesión']=1; });
  caja.innerHTML='<div class="lab">Errores de la app · 7 días</div><table class="gt gerr"><thead><tr><th>Error</th><th>Veces</th><th>Quién</th><th>Último</th></tr></thead><tbody>'
    +Object.keys(g).map(k=>{ const v=g[k]; return '<tr><td class="ej"><details><summary>'+esc(k)+'</summary><pre>'+esc((v.x.donde?v.x.donde+'\n':'')+(v.x.detalle||'')+'\n'+(v.x.version||'')+'\n'+(v.x.ua||''))+'</pre></details></td><td>'+v.n+'</td><td>'+esc(Object.keys(v.quien).join(', '))+'</td><td>'+new Date(v.ult).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</td></tr>'; }).join('')
    +'</tbody></table><div class="gform" style="margin-top:8px"><div><button id="gErrBorra">Borrar la lista</button></div></div>';
  $('gErrBorra').onclick=async()=>{ if(!confirm('¿Borrar todos los errores apuntados?')) return; try{ await T.errores.borra(); }catch(e){} pintaErrores(caja); };
}
async function refrescaDe(p){
  const ds=(days[p.id]||[]).slice(), hs={}, locs={};
  for(const day of ds){ let l=null; try{ l=await dbGet(dkey(p.id,day)); }catch(e){} if(l){ locs[day]=l; if(l.h) hs[day]=l.h; } }
  let j; try{ j=await api({action:'todo',perfil:p.id,huellas:hs},60000); }catch(e){ refrescoErr=(e&&e.message)||String(e); return false; }
  if(!j||!Array.isArray(j.pestanas)){ refrescoErr='respuesta sin días'; return false; }
  if(j.perfil&&j.perfil!==p.id){ refrescoErr='la respuesta es de otro perfil'; return false; }
  const ahora=Date.now();
  for(const x of j.pestanas){
    ponEnlaces(p.id,x.nombre,x.enlaces);
    if(x.filas){ if(!detect(x.filas)) continue; aplicaCola(x.filas,p.id,x.nombre);
      await dbSet(dkey(p.id,x.nombre),{rows:x.filas,ts:ahora,h:x.huella}); delete rollsUsed[p.id+'|'+x.nombre]; }
    else if(locs[x.nombre]){ locs[x.nombre].ts=ahora; await dbSet(dkey(p.id,x.nombre),locs[x.nombre]); }
  }
  const nombres=j.pestanas.map(x=>x.nombre).filter(t=>!NODAY.test(t));
  if(nombres.length) days[p.id]=nombres;
  return true;
}
async function leeDiasDe(p){
  gestFresco=await refrescaDe(p);
  const out=[], ds=(days[p.id]||[]).slice();
  for(const day of ds){
    let reg=null;
    try{ reg=await dbGet(dkey(p.id,day)); }catch(e){}
    if(!reg||!reg.rows){ try{ reg=await traeDia(p,day); }catch(e){ reg=null; } }
    if(!reg||!reg.rows) continue;
    const rows=reg.rows.map(r=>(r||[]).slice()); aplicaCola(rows,p.id,day);
    const L=detect(rows); if(!L) continue;
    const gy={}; for(let n=1;n<=L.n;n++) gy[n]=gymDe((rows[0]||[])[rollCol(L,n)+1]);
    out.push({day:day,L:L,rows:rows,ex:parseSheet(rows,1,L,day).ex,gy:gy,fu:fueraDe(gy)});
  }
  return out;
}
function avisoSesionGestor(){
  let el=$('gSesAviso'); const T=window.TRACKER_SB, falta=!!(T&&T.faltaSesion&&T.faltaSesion());
  if(!falta){ if(el) el.remove(); return; }
  if(!el){ el=document.createElement('div'); el.id='gSesAviso'; el.className='card'; el.style.cssText='border-color:#4e6318;background:var(--accd)';
    el.innerHTML='<div class="lab" style="color:var(--acc)">Entra con Google en este navegador</div><div class="msg" style="margin:0 0 10px">Aquí no hay sesión en la base de datos, así que el gestor no ve las dietas ni los datos que viven en ella (sí los ve en el otro navegador o en la beta). Entra una vez con Google y se arregla.</div><button class="go" id="gSesBtn" style="max-width:320px">Entrar con Google</button>';
    $('vGest').insertBefore(el,$('vGest').firstChild); }
  $('gSesBtn').onclick=()=>$('bGoogle').click();
}
async function goGest(aUsuarios){
  if(!gestPuede()||!P.id) return;
  // El gestor es de ordenador: en el móvil se trabaja con el tracker.
  if(!EN_PC()){ homeElegido='tracker'; goHome(); return; }
  ['vHome','vPick','vSess','vEx','vSum','vDiet','vProg','vCheck','vAlta'].forEach(v=>$(v).classList.add('hide'));
  document.body.classList.remove('home');
  $('vGest').classList.remove('hide'); $('back').classList.remove('hide');
  document.body.classList.add('ancho'); document.body.classList.remove('elige');
  $('ttl').textContent='Gestor'; $('sub').textContent='Todos los usuarios';
  gestVista='personas'; gestP=null;
  $('gProf').innerHTML=''; $('gModo').innerHTML=''; $('gDias').innerHTML='';
  $('gBody').innerHTML='<div class="msg">Leyendo los usuarios…</div>'; window.scrollTo(0,0);
  setTimeout(avisoSesionGestor,1500);   // cuando el script ya ha dicho si la base está encendida
  if(!gestAvisos) setTimeout(()=>cargaGestAvisos().then(()=>{ if(gestVista==='personas'&&!gestP&&gestAvisos&&gestU) try{ pintaUsuarios(); }catch(e){} }),900);
  // Rápido: se pinta al momento con la última lista guardada y las dos lecturas
  // (perfiles y fichas) van a la vez; al llegar, se pone al día por detrás.
  const pU=api({action:'g_usuarios'}).then(u=>({u}),e=>({e}));
  let deCopia=false;
  try{ const cl=JSON.parse(localStorage.getItem(GESTK+'.lista')||'[]')||[], cu=JSON.parse(localStorage.getItem(GESTK+'.usu')||'null');
    if(cl.length&&cu&&cu.perfiles){ gestLista=cl; gestU=Object.assign(cu,{deCopia:true}); deCopia=true; gestUsuarios(false); } }catch(e){}
  // lista completa de perfiles: de la hoja si hay red; si no, la última guardada
  try{
    const j=await api({action:'perfiles',todos:true});
    if(!j.gestor){ ponGestor(false); salGest(); return; }
    gestLista=(j.todos||[]).filter(x=>x&&x.id).map(x=>({id:String(x.id),name:String(x.name||x.id),dias:(x.dias||[]).map(String),servicio:servicioDe(x)}));
    try{ localStorage.setItem(GESTK+'.lista',JSON.stringify(gestLista)); }catch(e){}
  }catch(e){
    try{ gestLista=JSON.parse(localStorage.getItem(GESTK+'.lista')||'[]')||[]; }catch(e2){ gestLista=[]; }
  }
  if($('vGest').classList.contains('hide')) return;
  if(!gestLista.length){ $('gBody').innerHTML='<div class="msg">No he podido leer la lista de usuarios. Si acabas de cambiar el script, comprueba que has creado una «Nueva versión» de la implementación.</div>'; return; }
  // Desde el inicio del ordenador se entra por la gestión de personas, que es
  // a lo que se viene; desde dentro, a lo último que estuvieras mirando.
  const ru=await pU;
  if(ru.u){ const antes=deCopia?JSON.stringify(Object.assign({},gestU,{deCopia:undefined})):'';
    gestU=ru.u; gestGuardaU();
    if($('vGest').classList.contains('hide')) return;
    // las notas privadas no se guardan en la copia: si la ficha está abierta, se ponen ahora
    const nt=$('gfNot'), F=gestFicha&&fichaDe(gestFicha); if(nt&&F&&!nt.value) nt.value=F.notas||'';
    if(!deCopia) gestUsuarios(false);
    else if(gestVista==='personas'&&!gestFicha&&antes!==JSON.stringify(Object.assign({},gestU,{deCopia:undefined}))) pintaUsuarios();
  } else if(!deCopia) gestUsuarios(true);
}
function gestGuardaU(){ try{ const c=JSON.parse(JSON.stringify(gestU)); (c.perfiles||[]).forEach(x=>{ delete x.notas; }); delete c.deCopia; localStorage.setItem(GESTK+'.usu',JSON.stringify(c)); }catch(e){} }
async function gestCarga(p){
  if(!p) return;
  gestBaja=''; gestEdita='';
  gestP=p; gestPid=p.id; gestDat=null; gestDe=p.id;
  days[p.id]=(p.dias||[]).filter(t=>t&&!NODAY.test(t));
  $('gBody').innerHTML='<div class="msg">Leyendo los días de '+esc(p.name)+'…</div>';
  // su lista de gimnasios, para saber qué microciclos son del habitual
  if(!gestLey[p.id]){
    try{ const ley=await readDay('LEYENDA',p), gl=gymsDe(ley);
      const g=JSON.parse(localStorage.getItem(GYMSK)||'{}')||{}; if(gl.length) g[p.id]=gl; else delete g[p.id];
      localStorage.setItem(GYMSK,JSON.stringify(g)); gestLey[p.id]=true; }catch(e){}
  }
  const out=await leeDiasDe(p);
  if(gestDe!==p.id||$('vGest').classList.contains('hide')) return;
  gestDat=out; if(gestDia>=out.length) gestDia=0;
  renderGest();
}
function gestBarra(){
  const V=gestVista, P2=gestP;
  if(V==='personas'||V==='alta'||V==='panel'){
    $('gProf').innerHTML=(V==='personas')?'' :'<button id="gVolver">‹ Personas</button>';
    $('gModo').innerHTML=''; $('gDias').innerHTML='';
    $('ttl').textContent='Gestor';
    $('sub').textContent=V==='alta'?'Añadir persona':(V==='panel'?'Panel de todos':'¿A quién gestionamos?');
  } else {
    $('gProf').innerHTML='<button id="gVolver">‹ Personas</button>';
    $('gModo').innerHTML=GTABS.filter(t=>t[0]!=='dieta'||servicioDe(P2)!=='entreno')
      .map(t=>'<button class="'+(gestTab===t[0]?'on':'')+'" data-t="'+t[0]+'">'+t[1]+'</button>').join('');
    [...$('gModo').children].forEach(b=>b.onclick=()=>gestPersona(gestP,b.dataset.t));
    $('ttl').textContent=(P2&&P2.name)||'Gestor';   // dentro de una persona manda su nombre
    $('sub').textContent='Gestor';
  }
  const v=$('gVolver'); if(v) v.onclick=()=>gestIr('personas');
}
function gestIr(vista){
  if(MZ){ mzGuardaLocal(); MZ=null; }
  if(DZ){ dzGuardaLocal(); DZ=null; }
  gestVista=vista;
  if(vista==='personas'){ gestP=null; gestPid=''; }
  gestBarra();
  if(vista==='panel'){ gestPanel(); return; }
  pintaUsuarios();
}
async function gestTrasCambio(vista){
  try{ gestU=await api({action:'g_usuarios'}); gestGuardaU(); }catch(e){}
  if($('vGest').classList.contains('hide')) return;
  if(vista==='ficha'&&gestP){ gestVista='persona'; gestTab='ficha'; gestBarra(); pintaUsuarios2Ficha(); return; }
  gestIr('personas');
}
async function gestPersona(p,tab){
  if(!p) return;
  { const q=(gestLista||[]).find(x=>x.id===p.id); if(q) p=q; }
  if(MZ){ mzGuardaLocal(); MZ=null; }
  if(DZ){ dzGuardaLocal(); DZ=null; }
  if($('vGest').classList.contains('hide')){
    ['vHome','vPick','vSess','vEx','vSum','vDiet','vProg','vCheck','vAlta'].forEach(v=>$(v).classList.add('hide'));
    document.body.classList.remove('home'); document.body.classList.add('ancho');
    $('vGest').classList.remove('hide'); $('back').classList.remove('hide'); window.scrollTo(0,0);
  }
  gestVista='persona'; gestTab=tab||gestTab||'resumen'; gestUmsg=null;
  gestP=p; gestPid=p.id; gestFicha=p.id;
  gestBarra();
  if(gestTab!=='entreno'&&gestTab!=='progreso') $('gDias').innerHTML='';
  if(gestTab==='ficha'){ gestVista='persona'; pintaUsuarios2Ficha(); fichaRejilla(); fichaPC(p); pintaGasto(p); pintaHistorial(p); return; }
  if(gestTab==='dieta'){ const F=fichaDe(p.id); if(F){ dietaAbre(F); } else goDieta('gest',p); return; }
  if(gestTab==='resumen'){ pintaResumen(p); pintaCuestionario(p); return; }
  if(gestTab==='semana'){ pintaSemana(p); return; }
  gestModo=(gestTab==='progreso')?(gestModo==='vol'?'vol':'graf'):'tabla';
  await gestCarga(p);
}
async function pintaHistorial(p){
  const F=fichaDe(p.id), T=window.TRACKER_SB; if(!F||!(F.correos||[]).length||!T||!T.gasto||!T.gasto.historial||!(T.activo&&T.activo())) return;
  const id='gHist'; let caja=$(id);
  if(!caja){ caja=document.createElement('div'); caja.className='card gcard'; caja.id=id; caja.style.marginTop='12px'; const g=$('gfGrid'); (g?g.parentNode:$('gBody')).insertBefore(caja,g?g.nextSibling:null); }
  caja.innerHTML='<div class="lab">Histórico de peso y medidas</div><div class="msg" style="margin:0">Leyendo…</div>';
  let lista=[]; try{ const pid=await T.dieta.pid(F.correos); lista=pid?await T.gasto.historial(pid):[]; }catch(e){ caja.innerHTML='<div class="lab">Histórico de peso y medidas</div><div class="msg bad" style="margin:0">No he podido leerlo: '+esc((e&&e.message)||e)+'</div>'; return; }
  if(!$(id)) return;
  let rango='4s';
  const pinta=()=>{ const serie=media7(lista);
    caja.innerHTML='<div class="lab">Histórico de peso y medidas</div>'
      +(serie.length?bloquePeso(lista,rango,'hr'):'<div class="gley">Todavía no ha apuntado ningún peso en CHECK.</div>')
      +(serie.length?'<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--dim)">Todos los pesos ('+serie.length+')</summary><table class="gcq" style="width:100%;border-collapse:collapse;margin-top:6px"><tr><td><b>Fecha</b></td><td><b>Peso</b></td><td><b>Media 7 días</b></td></tr>'
        +serie.slice().reverse().map(x=>'<tr><td>'+new Date(x.fecha).toLocaleDateString('es-ES')+'</td><td>'+n1(x.kg,1)+' kg</td><td>'+n1(x.m7,2)+' kg <small>('+x.n7+')</small></td></tr>').join('')+'</table></details>':'')
      +'<div class="lab" style="margin-top:14px">Perímetros (cm)</div>'+tablaPerim(lista,10);
    caja.querySelectorAll('[data-hr]').forEach(b=>b.onclick=()=>{ rango=b.dataset.hr; pinta(); }); };
  pinta();
}
function calcGasto(d){
  const kg=+d.kg, cm=+d.altura, edad=edadDe(d.nacimiento), h=d.sexo==='h', m=d.sexo==='m';
  if(!(kg>0)||!(cm>0)||edad===null||(!h&&!m)) return { falta:[!(kg>0)?'peso':'',!(cm>0)?'altura':'',edad===null?'fecha de nacimiento':'',(!h&&!m)?'sexo':''].filter(Boolean) };
  const mif=10*kg+6.25*cm-5*edad+(h?5:-161);
  const gr=+d.grasa, conGrasa=gr>2&&gr<60, lbm=conGrasa?kg*(1-gr/100):null;
  const katch=conGrasa?370+21.6*lbm:null, cunn=conGrasa?500+22*lbm:null;
  const basal=conGrasa?(mif+katch+cunn)/3:mif;
  const pasos=0.0005*kg*(+d.pasos||0);
  const entreno=(MET_FUERZA-1)*kg*((+d.min_sesion||0)/60);
  const met=CARDIO_MET[d.cardio_tipo]||0, cardio=met?(met-1)*kg*((+d.cardio_min||0)/60)/7:0;
  const sub=b=>b*1.10;   // + 10 % de efecto térmico
  const D=sub(basal+pasos+cardio), E=sub(basal+pasos+cardio+entreno);
  const dias=Math.min(7,Math.max(0,+d.dias_entreno||0));
  return { edad, kg, mif, katch, cunn, basal, soloMifflin:!conGrasa, pasos, entreno, cardio,
           tefE:E-(basal+pasos+cardio+entreno), tefD:D-(basal+pasos+cardio), E, D, media:(dias*E+(7-dias)*D)/7, dias };
}
function hcAuto(kcal,p,g){
  const k=+kcal||0, r=(k-(+p||0)*4-(+g||0)*9)/4;
  return {hc:k?Math.max(0,Math.round(r)):null, pasa:!!k&&r<0};
}
function refObjetivo(o,gasto,kg){
  const k=+o.kcal||0, p=+o.prot||0, hc=+o.hc||0, g=+o.grasa||0;
  if(!k) return null;
  const sum=p*4+hc*4+g*9;
  return { dif:gasto?k-gasto:null, difPct:gasto?(k-gasto)/gasto*100:null,
    gkg:kg?{p:p/kg,hc:hc/kg,g:g/kg}:null, pct:{p:p*4/k*100,hc:hc*4/k*100,g:g*9/k*100},
    cuadra:!sum||Math.abs(sum-k)<=Math.max(30,k*0.03), sum };
}
async function leeGasto(p,fresco){
  const F=fichaDe(p.id), T=window.TRACKER_SB;
  if(!F||!(F.correos||[]).length||!T||!T.gasto||!(T.activo&&T.activo())) return null;
  if(!fresco&&GASTO[p.id]) return GASTO[p.id];
  try{ GASTO[p.id]=await T.gasto.lee(F.correos); }catch(e){ GASTO[p.id]=null; }
  return GASTO[p.id];
}
function avisoPeso(r){
  if(!r||!r.foto||!r.foto.peso||!r.peso) return '';
  const d=(r.peso.kg-r.foto.peso)/r.foto.peso*100;
  return Math.abs(d)>2?'<div class="gmsg bad" style="margin:6px 0">Su peso ha cambiado un '+n1(d,1)+' % desde el último cálculo ('+n1(r.foto.peso,1)+' → '+n1(r.peso.kg,1)+' kg): revisa el gasto.</div>':'';
}
function gastoResumenHtml(r){
  if(!r) return '';
  const g=calcGasto(datosGasto(r));
  const caja=(nom,gk,o)=>'<div class="dztot"><div class="k1"><span style="margin:0">'+nom+'</span></div>'
    +'<div style="font-size:13px;margin-top:4px">Gasto <b class="kc">'+(gk?n1(gk):'—')+'</b> <span class="kc">kcal</span></div>'
    +(o&&+o.kcal?'<div style="font-size:13px;margin-top:2px">Objetivo <b class="kc">'+n1(o.kcal)+' kcal</b> · '+macTxt([+o.hc||0,+o.prot||0,+o.grasa||0])+'</div>'
       :'<div class="nd">Sin objetivo: ponlo en su Ficha.</div>')+'</div>';
  return avisoPeso(r)
    +(g.falta?'<div class="gley" style="margin:0 2px 8px">Para el gasto falta: '+g.falta.join(', ')+'.</div>':'')
    +'<div class="dzobj" id="dzObjF">'+objEditHtml(r,g)+'</div>';
}
function objEditHtml(r,g){
  const dia=(t,nom,gk)=>{ const o=(r.objetivo||{})[t]||{};
    const c=(k,et,cl)=>'<div><label class="'+cl+'">'+et+'</label><input data-dzo="'+t+'|'+k+'" inputmode="decimal" value="'+esc(o[k]==null?'':String(o[k]))+'"></div>';
    return '<div class="dzo1"><div class="dzoh"><b>'+nom+'</b><span class="gley" style="margin:0">gasto '+(gk?n1(gk):'—')+' kcal</span></div>'
      +'<div class="dzof dzom">'+c('kcal','kcal','kc')+c('prot','Proteína (g)','mp')+c('grasa','Grasa (g)','mg')
      +'<div><label class="mh">Hidratos · auto</label><div class="ggcalc mh" id="dzoHc_'+t+'">—</div></div></div>'
      +'<div class="ggr" id="dzoR_'+t+'"></div></div>'; };
  return dia('entreno','Día de entreno',g.E)+dia('descanso','Día de descanso',g.D)
    +'<div class="dzoft"><button id="dzObjMismo">Misma P y G que entreno</button><span class="dzosp"></span>'
    +'<button class="go2" id="dzObjOk">Guardar objetivo</button><span class="msg" id="dzObjMsg"></span></div>';
}
async function pintaGastoDieta(F){
  const c=$('dzGasto'); if(!c) return;
  const r=await leeGasto({id:F.id}); if(!$('dzGasto')) return;
  c.innerHTML=r?gastoResumenHtml(r):'';
  if(r) ataObjDieta(F,r);
}
function ataObjDieta(F,r){
  const g=calcGasto(datosGasto(r)), num=x=>{ const n=parseFloat(String(x==null?'':x).replace(',','.')); return isNaN(n)?null:n; };
  const lee=()=>{ const o={entreno:{},descanso:{}}; document.querySelectorAll('[data-dzo]').forEach(x=>{ const k=x.dataset.dzo.split('|'); o[k[0]][k[1]]=num(x.value); });
    ['entreno','descanso'].forEach(t=>{ const a=hcAuto(o[t].kcal,o[t].prot,o[t].grasa); o[t].hc=a.hc; o[t].pasa=a.pasa; }); return o; };
  const pinta=()=>{ const o=lee();
    ['entreno','descanso'].forEach(t=>{ const h=$('dzoHc_'+t); if(!h) return;
      h.textContent=o[t].hc==null?'—':o[t].hc+' g';
      const rf=refObjetivo({kcal:o[t].kcal,prot:o[t].prot,hc:o[t].hc,grasa:o[t].grasa},g.falta?null:(t==='descanso'?g.D:g.E),g.kg), R=$('dzoR_'+t);
      R.innerHTML=o[t].pasa?'<b style="color:var(--bad)">La proteína y la grasa ya pasan de las kcal: los hidratos quedan en 0.</b>'
        :(rf&&rf.dif!=null?(rf.dif>0?'+':'')+n1(rf.dif)+' kcal ('+(rf.difPct>0?'+':'')+n1(rf.difPct,1)+' %) frente al gasto'
           +(rf.gkg?' · P '+n1(rf.gkg.p,1)+' g/kg':''):''); }); };
  pinta();
  document.querySelectorAll('[data-dzo]').forEach(x=>{ x.oninput=pinta; });
  if($('dzObjMismo')) $('dzObjMismo').onclick=()=>{ ['prot','grasa'].forEach(k=>{
    const a=document.querySelector('[data-dzo="entreno|'+k+'"]'), z=document.querySelector('[data-dzo="descanso|'+k+'"]'); if(a&&z) z.value=a.value; }); pinta(); };
  if($('dzObjOk')) $('dzObjOk').onclick=async()=>{
    const bt=$('dzObjOk'), m=$('dzObjMsg'), o=lee(), T=window.TRACKER_SB;
    if(!o.entreno.kcal){ m.textContent='Pon al menos las kcal del día de entreno.'; return; }
    bt.disabled=true; m.textContent='Guardando…';
    try{
      for(const t of ['entreno','descanso']){ const x=o[t]; if(x.kcal==null) continue;
        await T.gasto.objetivo(r.pid,t,{kcal:x.kcal,prot:x.prot,hc:x.hc,grasa:x.grasa}); }
      delete GASTO[F.id];
      const nr=await leeGasto({id:F.id},true);
      if(window.DN&&DN.F&&DN.F.id===F.id&&nr){ DN.obj=nr.objetivo||{}; DN.msg=['ok','Objetivo guardado. La dieta ya se compara con él.']; pintaDN(); return; }
      m.textContent='Guardado.'; pintaGastoDieta(F);
    }catch(e){ m.textContent='No se ha podido guardar: '+((e&&e.message)||e); bt.disabled=false; }
  };
}
function fichaRejilla(){
  const d=$('gGastoDet'); if(d&&!$('gfGrid')) d.remove();
  const f=$('gFicha'); if(!f||$('gfGrid')) return;
  const g=document.createElement('div'); g.id='gfGrid'; g.className='gfgrid';
  g.innerHTML='<div id="gfA"></div><div id="gfB"></div><div id="gfC"></div>';
  f.parentNode.insertBefore(g,f); $('gfA').appendChild(f);
  const gu=g.closest('.gu'); if(gu) gu.style.maxWidth='none';
  // B1: las columnas vacías no ocupan sitio; se recuenta cada vez que llega algo
  const cuenta=()=>{ const n=['gfA','gfB','gfC'].filter(i=>{ const e=$(i); return e&&e.children.length; }).length; g.dataset.n=n; };
  cuenta(); try{ new MutationObserver(cuenta).observe(g,{childList:true,subtree:true}); }catch(e){}
}
function objPartes(t){ t=String(t||'').trim(); const m=METAS.find(x=>t===x||t.startsWith(x+' · ')); return m?{meta:m,det:t.slice(m.length).replace(/^ · /,'')}:{meta:'',det:t}; }
function fichaObjetivo(p,F,head){
  const inp=$('gfObj'); if(!inp||$('gfFase')) return;
  const o=objPartes(F.objetivo), cont=inp.parentNode;
  inp.type='hidden';
  cont.querySelector('label').textContent='Fase y objetivo';
  const w=document.createElement('div'); w.className='gfobj';
  w.innerHTML='<div><small>Fase</small><select id="gfFase"><option value="">—</option>'+FASES.map(x=>'<option value="'+x[0]+'">'+esc(x[1])+'</option>').join('')+'</select></div>'
    +'<div><small>Objetivo</small><select id="gfMeta"><option value="">—</option>'+METAS.map(x=>'<option'+(x===o.meta?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></div>'
    +'<div class="det"><small>Detalle (opcional)</small><input type="text" id="gfDet" maxlength="140" value="'+esc(o.det)+'" placeholder="Ej.: llegar a 80 kg lo más limpio posible"></div>';
  cont.appendChild(w);
  const sinc=()=>{ inp.value=objJunta($('gfMeta').value,$('gfDet').value); inp.dispatchEvent(new Event('input',{bubbles:true})); pintaChipFase(); };
  $('gfMeta').onchange=sinc; $('gfDet').oninput=sinc;
  FOBJ.pid=p.id; FOBJ.perfil=''; FOBJ.fase=''; FOBJ.antes=''; FOBJ.cambio=false;
  const fs=$('gfFase'), T=window.TRACKER_SB;
  fs.onchange=()=>{ FOBJ.fase=fs.value; FOBJ.cambio=FOBJ.fase!==FOBJ.antes; pintaChipFase(); fs.dispatchEvent(new Event('input',{bubbles:true})); };
  if(!T||!T.ficha||!T.ficha.dePersona||!T.gasto||!(T.activo&&T.activo())||!(F.correos||[]).length){ fs.disabled=true; fs.title='La fase vive en la base: hace falta su correo y la base'; return; }
  fs.disabled=true;
  T.ficha.dePersona(F.correos).then(r=>{ if(FOBJ.pid!==p.id||!$('gfFase')) return; FOBJ.perfil=r&&r.pid||''; FOBJ.antes=FOBJ.fase=(r&&r.ficha&&r.ficha.fase)||''; fs.value=FOBJ.fase; fs.disabled=!FOBJ.perfil; pintaChipFase(); }).catch(()=>{});
}
function pintaChipFase(){
  const h=$('gfHead'); if(!h) return; let c=$('gfFaseChip');
  const f=FOBJ.fase; if(!f){ if(c) c.remove(); }
  else { if(!c){ c=document.createElement('span'); c.id='gfFaseChip'; c.className='chip fase'; const tx=h.querySelector('.tx'); tx.querySelector('b').after(c); } c.textContent=faseTxt(f); }
  const st=$('gfHeadObj'); const v=($('gfObj')||{}).value||''; if(st) st.textContent=v;
}
function fichaPC(p){
  const g=$('gfGrid'), F=fichaDe(p.id); if(!g||!F||$('gfHead')) return;
  const ini=String(F.nombre||p.name||'?').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x.charAt(0).toUpperCase()).join('');
  const dck=$('gfDck')&&$('gfDck').value, est=F.estado||'activo';
  const head=document.createElement('div'); head.id='gfHead'; head.className='card gfhead';
  head.innerHTML='<span class="av">'+esc(ini)+'</span><div class="tx"><b>'+esc(F.nombre||p.name)+'</b><span id="gfHeadObj" class="d">'+esc(F.objetivo||'')+'</span><span id="gfHeadSub" class="d"></span></div><span class="sp"></span>'
    +'<span class="chip '+(est==='activo'?'ok':est==='pausa'?'avi':'bad')+'">'+esc((EST.find(x=>x[0]===est)||['',est])[1])+'</span>'
    +'<span class="chip">'+esc((SRV.find(x=>x[0]===F.servicio)||['', 'Completo'])[1])+'</span>'
    +(F.inicio?'<span class="d">Desde '+esc(F.inicio)+'</span>':'')
    +'<span class="d'+(dck?'':' avi')+'" id="gfHeadDck">'+(dck?'Check los '+DIAS_SEM[+dck]:'Sin día de check')+'</span>';
  const bar=document.createElement('div'); bar.id='gfSave'; bar.className='resave';
  bar.innerHTML='<div class="t" id="gfSaveT">Sin cambios</div><div class="b"><button id="gfSaveNo" disabled>Descartar</button><button id="gfSaveOk" class="pri" disabled>Guardar ficha</button></div>';
  g.parentNode.insertBefore(bar,g); g.parentNode.insertBefore(head,g);
  fichaObjetivo(p,F,head);
  // día de check: L M X J V S D
  const sel=$('gfDck');
  if(sel){ const w=document.createElement('div'); w.className='gfdck';
    w.innerHTML=['L','M','X','J','V','S','D'].map((x,i)=>'<button type="button" data-dck="'+(i+1)+'"'+(sel.value===String(i+1)?' class="on"':'')+' aria-label="'+DIAS_SEM[i+1]+'">'+x+'</button>').join('');
    sel.style.display='none'; sel.parentNode.appendChild(w); sel.parentNode.style.gridColumn='span 2';
    w.querySelectorAll('[data-dck]').forEach(b=>b.onclick=()=>{ const v=sel.value===b.dataset.dck?'':b.dataset.dck; sel.value=v;
      w.querySelectorAll('[data-dck]').forEach(x=>x.classList.toggle('on',x.dataset.dck===v)); sel.dispatchEvent(new Event('change',{bubbles:true})); }); }
  // abajo: entreno y dieta, hoja, datos y privacidad
  const foot=document.createElement('div'); foot.id='gfFoot'; foot.className='gffoot';
  foot.innerHTML='<div class="card"><div class="lab">Entreno y dieta</div><div class="gform" id="gfFootA"></div><div class="gmsg" id="gfFootAm"></div></div>'
    +'<div class="card"><div class="lab">Hoja de cálculo</div><div id="gfFootB"></div></div>'
    +'<div class="card gfpriv2"><div class="lab">Datos y privacidad</div><div id="gfFootC"></div></div>';
  g.parentNode.insertBefore(foot,g.nextSibling);
  const A=$('gfFootA'); ['gfChk','gfAct','gfMeso','gfMesoEd','gfDieta'].forEach(id=>{ const b=$(id); if(b&&b.parentNode) A.appendChild(b.parentNode); });
  if(F.servicio!=='dieta'){ const d=document.createElement('div'); d.innerHTML='<button id="gfRut">Editar rutina</button>'; A.insertBefore(d,A.firstChild);
    $('gfRut').onclick=async()=>{ await gestPersona(p,'entreno'); const T=window.TRACKER_SB; let ok=reCan[p.id];
      if(ok==null&&T&&T.rutina) ok=reCan[p.id]=!!(await T.rutina.puede(p.id).catch(()=>false)); if(ok&&gestP&&gestP.id===p.id) reAbre(gestP); }; }
  ['gfChkR','gfPlanes'].forEach(id=>{ const m=$(id); if(m) $('gfFootAm').parentNode.appendChild(m); });
  const com=$('gfCom'); if(com&&com.closest('.chk')){ const c=com.closest('.chk'); c.style.gridColumn=''; $('gfFootB').appendChild(c); }
  else $('gfFootB').innerHTML='<div class="d">Sin hoja que compartir: sus datos viven en la base.</div>';
  const pv=$('gfPriv'); if(pv) $('gfFootC').appendChild(pv); else foot.querySelector('.gfpriv2').remove();
  const ok=$('gfOk'); if(ok&&ok.parentNode) ok.parentNode.style.display='none';
  // cambios: la barra se enciende; guardar pulsa los botones de siempre
  const sucio={ficha:false,gasto:false}, pinta=()=>{ const n=(sucio.ficha?1:0)+(sucio.gasto?1:0);
    bar.classList.toggle('on',n>0); $('gfSaveT').textContent=n?'Cambios sin guardar'+(n===2?' · ficha y objetivo':sucio.gasto?' · datos y objetivo':' · ficha'):'Sin cambios';
    $('gfSaveOk').disabled=!n; $('gfSaveNo').disabled=!n; };
  const marca=e=>{ const t=e.target; if(!t||!t.closest) return; if(t.closest('#gFicha')) sucio.ficha=true; else if(t.closest('#gGasto')) sucio.gasto=true; else return; pinta(); };
  g.addEventListener('input',marca); g.addEventListener('change',marca);
  $('gfSaveNo').onclick=()=>gestPersona(p,'ficha');
  $('gfSaveOk').onclick=async()=>{ const b=$('gfSaveOk'); b.disabled=true; $('gfSaveT').textContent='Guardando…';
    if(FOBJ.pid===p.id&&FOBJ.cambio&&FOBJ.perfil){ try{ await window.TRACKER_SB.gasto.ficha(FOBJ.perfil,{fase:FOBJ.fase||null}); FOBJ.cambio=false; FOBJ.antes=FOBJ.fase; if(gestRes&&gestRes[p.id]) gestRes[p.id].fase=FOBJ.fase; }
      catch(e){ $('gfSaveT').textContent='No se ha podido guardar la fase: '+errHumano(e); b.disabled=false; return; } if(!sucio.ficha&&!sucio.gasto){ pinta(); return; } }
    if(sucio.gasto&&$('ggOk')){ await $('ggOk').onclick(); sucio.gasto=false; }
    if(sucio.ficha&&$('gfOk')){ sucio.ficha=false; $('gfOk').click(); return; }
    pinta(); };
}
function fichaHeadSub(d,r){
  if($('gfSave')&&$('ggOk')) $('ggOk').parentNode.style.display='none';
  const s=$('gfHeadSub'); if(!s||!d) return;
  const edad=d.nacimiento?Math.floor((Date.now()-new Date(d.nacimiento+'T12:00'))/31557600000):null;
  const f=(r&&r.ficha)||{};
  s.textContent=[d.sexo==='m'||/^m/i.test(d.sexo)?'Mujer':d.sexo?'Hombre':'', edad?edad+' años':'', d.altura?n1(d.altura)+' cm':'', d.kg?n1(d.kg,1)+' kg':'', f.experiencia||''].filter(Boolean).join(' · ');
}
async function pintaGasto(p){
  const id='gGasto'; let caja=$(id);
  if(!caja){ caja=document.createElement('div'); caja.className='card gcard'; caja.id=id; ($('gfB')||$('gBody')).appendChild(caja); }
  caja.innerHTML='<div class="lab">Gasto y objetivo</div><div class="msg" style="margin:0">Leyendo…</div>';
  const r=await leeGasto(p,true);
  if(!$(id)||gestP!==p&&gestP&&gestP.id!==p.id) return;
  if(!r){ caja.innerHTML='<div class="lab">Gasto y objetivo</div><div class="msg" style="margin:0">Esta persona no está en la base de datos todavía.</div>'; return; }
  const d=datosGasto(r), pesoCheck=!!r.peso;
  const inp=(k,lab,v,extra)=>'<div><label>'+lab+'</label><input data-gg="'+k+'" value="'+esc(v==null?'':String(v))+'" inputmode="decimal" '+(extra||'')+'></div>';
  const op=(k,v)=>'<option'+(v===k?' selected':'')+'>'+k+'</option>';
  let h='<div class="lab">Gasto y objetivo</div>'+avisoPeso(r)
    +'<div class="gform">'
    +'<div><label>Sexo</label><select data-gg="sexo"><option value="">—</option><option value="h"'+(d.sexo==='h'?' selected':'')+'>Hombre</option><option value="m"'+(d.sexo==='m'?' selected':'')+'>Mujer</option></select></div>'
    +'<div><label>Nacimiento</label><input type="date" data-gg="nacimiento" value="'+esc(d.nacimiento||'')+'"></div>'
    +inp('altura','Altura (cm)',d.altura)
    +(pesoCheck?'<div><label>Peso (de CHECK)</label><div class="rv">'+n1(r.peso.kg,1)+' kg <small>('+new Date(r.peso.fecha).toLocaleDateString('es-ES')+')</small></div></div>'
      :inp('peso_manual','Peso (kg, a mano)',d.kg))
    +inp('grasa_pct','% de grasa (opcional)',d.grasa)
    +inp('pasos','Pasos al día',d.pasos)
    +inp('dias_entreno','Días de entreno / semana',d.dias_entreno)
    +inp('min_sesion','Minutos por sesión',d.min_sesion)
    +inp('cardio_min','Cardio (min / semana)',d.cardio_min)
    +'<div><label>Tipo de cardio</label><select data-gg="cardio_tipo"><option value="">—</option>'+Object.keys(CARDIO_MET).map(k=>op(k,d.cardio_tipo)).join('')+'</select></div>'
    +'</div><div class="lab" style="margin-top:14px">Preferencias y restricciones</div><div class="gform">'
    +'<div><label>Alergias e intolerancias</label><input data-gg="alergias" value="'+esc((r.ficha||{}).alergias||'')+'"></div>'
    +'<div><label>No come</label><input data-gg="no_come" value="'+esc((r.ficha||{}).no_come||'')+'"></div>'
    +'<div><label>Cocina disponible</label><input data-gg="cocina" value="'+esc((r.ficha||{}).cocina||'')+'" placeholder="p. ej. solo microondas"></div>'
    +'<div><label>Otras restricciones / notas</label><input data-gg="restricciones" value="'+esc((r.ficha||{}).restricciones||'')+'"></div>'
    +'</div><div class="gley" style="margin:6px 2px 0">El editor de dieta avisa en rojo de los alimentos que chocan con esto y no los propone como alternativa.</div><div id="ggRes"></div>'
    +'<div class="lab" style="margin-top:14px">Objetivo (lo decides tú)</div>'
    +'<div class="ggobox">'
    +['entreno','descanso','alto'].map(t=>{ const o=r.objetivo[t]||{};
      const campo=x=>'<div><label class="'+x[2]+'">'+x[1]+(x[0]==='hc'?' <span class="ggauto">auto</span>':'')+'</label>'
        +(x[0]==='hc'?'<div class="ggcalc mh" id="ggHc_'+t+'">—</div>'
          :'<input data-go="'+t+'|'+x[0]+'" value="'+esc(o[x[0]]==null?'':String(o[x[0]]))+'" inputmode="decimal">')
        +'<div class="ggr" id="ggR_'+t+'_'+x[0]+'"></div></div>';
      return '<div class="ggo"><div class="ggoh"><b>'+(t==='entreno'?'Día de entreno':t==='descanso'?'Día de descanso':'Día alto / refeed <small style="color:var(--dim);font-weight:400">(opcional · su gasto es el de entreno)</small>')+'</b>'
        +(t==='descanso'?'<button type="button" id="ggMismo">Misma P y G que entreno</button>':'')+'</div>'
        +'<div class="gform ggk">'+campo(['kcal','kcal','kc'])+'</div>'
        +'<div class="gform ggm">'+[['prot','Proteína (g)','mp'],['grasa','Grasa (g)','mg'],['hc','Hidratos (g)','mh']].map(campo).join('')+'</div>'
        +'<div class="ggaviso" id="ggAv_'+t+'"></div></div>'; }).join('')
    +'</div>'
    +'<div class="gform" style="margin-top:12px"><div><button class="go2" id="ggOk">Guardar datos y objetivo</button></div><div><span id="ggMsg" class="msg"></span></div></div>';
  caja.innerHTML=h; fichaHeadSub(d,r);
  // En la Ficha, el desglose del gasto se va a la primera columna, debajo de
  // la ficha, que es donde sobra sitio: así todo entra sin arrastrar.
  if($('gfA')&&$('ggRes')){
    let det=$('gGastoDet');
    if(!det){ det=document.createElement('div'); det.className='card gcard'; det.id='gGastoDet';
      det.innerHTML='<div class="lab">Desglose del gasto</div>'; $('gfA').appendChild(det); }
    else det.innerHTML='<div class="lab">Desglose del gasto</div>';
    det.appendChild($('ggRes'));
  }
  const lee=()=>{ const v={}; caja.querySelectorAll('[data-gg]').forEach(x=>{ v[x.dataset.gg]=x.value; }); return v; };
  const objs=()=>{ const o={entreno:{},descanso:{},alto:{}}; caja.querySelectorAll('[data-go]').forEach(x=>{ const k=x.dataset.go.split('|'); o[k[0]][k[1]]=x.value.replace(',','.'); });
    ['entreno','descanso','alto'].forEach(t=>{ const a=hcAuto(o[t].kcal,o[t].prot,o[t].grasa); o[t].hc=a.hc==null?'':String(a.hc); o[t].pasa=a.pasa; }); return o; };
  const num=x=>{ const n=parseFloat(String(x==null?'':x).replace(',','.')); return isNaN(n)?null:n; };
  const recalc=()=>{
    const v=lee(), dd=Object.assign({},d,{sexo:v.sexo,nacimiento:v.nacimiento,altura:num(v.altura),grasa:num(v.grasa_pct),pasos:num(v.pasos),
      dias_entreno:num(v.dias_entreno),min_sesion:num(v.min_sesion),cardio_min:num(v.cardio_min),cardio_tipo:v.cardio_tipo});
    if(!pesoCheck) dd.kg=num(v.peso_manual);
    const g=calcGasto(dd), R=$('ggRes'); if(!R) return null;
    if(g.falta){ R.innerHTML='<div class="gley" style="margin:8px 2px">Para calcular el gasto falta: '+g.falta.join(', ')+'.</div>'; }
    else R.innerHTML='<table class="gcq" style="width:100%;margin-top:10px;border-collapse:collapse">'
      +'<tr><td>Basal'+(g.soloMifflin?' · <b style="color:var(--warn)">solo Mifflin, falta % de grasa</b>':' (media de las tres)')+'</td><td><b class="kc">'+n1(g.basal)+' kcal</b></td></tr>'
      +'<tr><td>&nbsp;&nbsp;Mifflin-St Jeor</td><td>'+n1(g.mif)+'</td></tr>'
      +(g.soloMifflin?'':'<tr><td>&nbsp;&nbsp;Katch-McArdle</td><td>'+n1(g.katch)+'</td></tr><tr><td>&nbsp;&nbsp;Cunningham</td><td>'+n1(g.cunn)+'</td></tr>')
      +'<tr><td>Pasos</td><td>'+n1(g.pasos)+'</td></tr>'
      +'<tr><td>Entreno de fuerza (solo días de entreno)</td><td>'+n1(g.entreno)+'</td></tr>'
      +'<tr><td>Cardio (media diaria)</td><td>'+n1(g.cardio)+'</td></tr>'
      +'<tr><td>Digestión (10 %)</td><td>'+n1(g.tefE)+' / '+n1(g.tefD)+'</td></tr>'
      +'<tr><td><b>Gasto día de entreno</b></td><td><b class="kc">'+n1(g.E)+' kcal</b></td></tr>'
      +'<tr><td><b>Gasto día de descanso</b></td><td><b class="kc">'+n1(g.D)+' kcal</b></td></tr>'
      +'<tr><td>Media semanal ('+g.dias+' días de entreno)</td><td><span class="kc">'+n1(g.media)+' kcal</span></td></tr></table>';
    const o=objs();
    ['entreno','descanso','alto'].forEach(t=>{ const hc=$('ggHc_'+t); if(!hc) return;
      hc.textContent=o[t].hc===''?'—':o[t].hc+' g';
      const rf=refObjetivo(o[t],g.falta?null:(t==='descanso'?g.D:g.E),g.kg||dd.kg), R=k=>$('ggR_'+t+'_'+k);
      R('kcal').innerHTML=rf&&rf.dif!=null?(rf.dif>0?'+':'')+n1(rf.dif)+' kcal ('+(rf.difPct>0?'+':'')+n1(rf.difPct,1)+' %) frente al gasto':'';
      [['prot','p'],['grasa','g'],['hc','hc']].forEach(x=>{ R(x[0]).innerHTML=!rf?'':(rf.gkg?n1(rf.gkg[x[1]],1)+' g/kg · ':'')+n1(rf.pct[x[1]])+' % de las kcal'; });
      $('ggAv_'+t).innerHTML=o[t].pasa?'<b style="color:var(--bad)">La proteína y la grasa ya pasan de las kcal: los hidratos quedan en 0.</b>':''; });
    return {dd,g,o};
  };
  caja.querySelectorAll('input,select').forEach(x=>{ x.oninput=recalc; x.onchange=recalc; });
  $('ggMismo').onclick=()=>{ ['prot','grasa'].forEach(k=>{ caja.querySelector('[data-go="descanso|'+k+'"]').value=caja.querySelector('[data-go="entreno|'+k+'"]').value; }); recalc(); };
  recalc();
  $('ggOk').onclick=async()=>{
    const b=$('ggOk'), m=$('ggMsg'), x=recalc(), v=lee(), T=window.TRACKER_SB;
    b.disabled=true; m.textContent='Guardando…';
    try{
      const campos={sexo:v.sexo||null,nacimiento:v.nacimiento||null,altura:num(v.altura),grasa_pct:num(v.grasa_pct),pasos:num(v.pasos),
        dias_entreno:num(v.dias_entreno),min_sesion:num(v.min_sesion),cardio_min:num(v.cardio_min),cardio_tipo:v.cardio_tipo||null,
        alergias:v.alergias||null,no_come:v.no_come||null};
      if(!pesoCheck) campos.peso_manual=num(v.peso_manual);
      if((v.cocina||'').trim()||(v.restricciones||'').trim()||((r.ficha||{}).cocina!=null)) { campos.cocina=v.cocina||null; campos.restricciones=v.restricciones||null; }
      await T.gasto.ficha(r.pid,campos);
      let hay=false;
      let avisoAlto='';
      for(const t of ['entreno','descanso','alto']){ const o=x.o[t]; if(num(o.kcal)===null) continue; hay=true;
        try{ await T.gasto.objetivo(r.pid,t,{kcal:num(o.kcal),prot:num(o.prot),hc:num(o.hc),grasa:num(o.grasa)}); }
        catch(e){ if(t!=='alto') throw e; avisoAlto=' El objetivo del día alto no se ha guardado: falta un cambio en la base (022c).'; } }
      if(hay&&!x.g.falta) await T.gasto.foto(r.pid,{peso:x.g.kg,datos:x.dd,gasto:{basal:x.g.basal,E:x.g.E,D:x.g.D,media:x.g.media,soloMifflin:x.g.soloMifflin},objetivo:x.o});
      m.textContent='Guardado.'+avisoAlto; delete GASTO[p.id];
    }catch(e){ m.textContent='No se ha podido guardar: '+((e&&e.message)||e); }
    b.disabled=false;
  };
}
async function pintaCuestionario(p){
  const F=fichaDe(p.id), T=window.TRACKER_SB;
  if(!F||!(F.correos||[]).length||!T||!T.ficha||!T.ficha.dePersona||!(T.activo&&T.activo())) return;
  const id='gCuest', caja=document.createElement('div');
  caja.className='card gcard'; caja.id=id;
  caja.innerHTML='<div class="lab">Cuestionario inicial</div><div class="msg" style="margin:0">Leyendo…</div>';
  const ya=$(id); if(ya) ya.remove();
  const dest=(gestTab==='ficha'&&$('gfC'))||(gestTab==='resumen'&&$('rsB'))||$('gBody');
  const nt=dest.id==='rsB'&&$('rsNotas'); if(nt) dest.insertBefore(caja,nt); else dest.appendChild(caja);
  if(dest.id==='rsB'){ caja.classList.add('rscq'); const l=caja.querySelector('.lab'); }
  let r=null; try{ r=await T.ficha.dePersona(F.correos); }catch(e){}
  if(!$(id)||gestP!==p) return;
  const f=r&&r.ficha;
  if(f&&f.fase&&dest.id==='rsB'&&$('rsHead')&&!$('rsFase')) $('rsHead').querySelector('.tx b').insertAdjacentHTML('afterend','<span class="chip fase" id="rsFase">'+esc(faseTxt(f.fase))+'</span>');
  if(!f){ caja.querySelector('.msg').textContent='Todavía no lo ha rellenado.'; return; }
  const filas=CQ.filter(c=>f[c[0]]!=null&&f[c[0]]!=='').map(c=>'<tr><td>'+c[1]+'</td><td><b>'+esc(String(c[2](f[c[0]])))+'</b></td></tr>');
  if(r.peso) filas.splice(3,0,'<tr><td>Peso</td><td><b>'+esc(String(r.peso.kg).replace('.',','))+' kg</b> <small>('+new Date(r.peso.fecha).toLocaleDateString('es-ES')+')</small></td></tr>');
  caja.innerHTML='<div class="lab">Cuestionario inicial'+(f.completada_en?' · rellenado el '+new Date(f.completada_en).toLocaleDateString('es-ES'):' · a medias (paso '+f.paso+')')+'</div>'
    +(dest.id==='rsB'?'<div class="rscqg">'+filas.map(f=>f.replace(/^<tr><td>/,'<div><span>').replace('</td><td>','</span><span>').replace(/<\/td><\/tr>$/,'</span></div>')).join('')+'</div>'
      :'<table class="gcq" style="width:100%;border-collapse:collapse">'+filas.join('')+'</table>');
}
function pintaUsuarios2Ficha(){ const g=gestVista; gestVista='ficha'; pintaUsuarios(); gestVista=g; gestBarra(); }
async function pintaSemana(p){
  const B=$('gBody'); B.innerHTML='<div class="msg"><span class="spin"></span> Juntando su semana…</div>';
  const T=window.TRACKER_SB, enBase=!!(T&&T.activo&&T.activo()), ini=inicioSemana(), hoy=Date.now();
  const fL=ts=>new Date(ts).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  const [ent,pesos,diet]=await Promise.all([
    servicioDe(p)==='dieta'?Promise.resolve(null):api({action:'todo',perfil:p.id},90000).then(t=>({r:panelDe(p,t.pestanas,t.leyenda),t})).catch(e=>({err:errHumano(e)})),
    enBase?T.peso.historial(p.id).catch(()=>null):Promise.resolve(null),
    enBase&&servicioDe(p)!=='entreno'?T.registro.dias(p.id).catch(()=>null):Promise.resolve(null)]);
  if(!gestP||gestP.id!==p.id||gestTab!=='semana') return;
  const card=(t,body)=>'<div class="card gcard sem"><div class="lab">'+t+'</div>'+body+'</div>', fila=(k,v,c)=>'<div class="sf"><span>'+k+'</span><b'+(c?' class="'+c+'"':'')+'>'+v+'</b></div>';
  const txt=[]; let h='<div class="semgrid">';
  // Entreno
  if(ent){ if(ent.err) h+=card('Entreno','<div class="msg bad">'+esc(ent.err)+'</div>');
    else { const r=ent.r, ses=[]; (ent.t.pestanas||[]).filter(x=>x&&x.filas&&!esRest(x.nombre)).forEach(x=>{ const L=detect(x.filas); if(!L) return;
        for(let n=1;n<=L.n;n++){ const ts=fechaTs((x.filas[0]||[])[rollCol(L,n)+1]); if(ts!==null&&ts>=ini) ses.push({d:x.nombre,ts,n}); } });
      ses.sort((a,b)=>a.ts-b.ts);
      const toca=r.ciclo?Math.round(7*r.dias/Math.max(r.ciclo,1)):null;
      h+=card('Entreno',fila('Sesiones esta semana',ses.length+(toca?' de ~'+toca:''),toca&&ses.length<toca-1?'down':'')
        +fila('Última',r.ult===null?'—':(r.hace===0?'hoy':r.hace===1?'ayer':'hace '+r.hace+' días'),r.hace>=4?'down':'')
        +fila('Microciclo en curso',r.mic?r.mic+' · '+r.hechosMic+' de '+r.dias+' días':'—')
        +fila('Récords del microciclo',r.mic?String(r.recs):'—',r.recs?'up':'')+fila('Ejercicios estancados',r.mic?String(r.estanca):'—',r.estanca?'down':'')
        +(ses.length?'<div class="semses">'+ses.map(x=>'<span>'+esc(x.d)+' · '+fL(x.ts)+'</span>').join('')+'</div>':''));
      txt.push('Entreno: '+ses.length+(toca?' de ~'+toca:'')+' sesiones esta semana'+(r.recs?', '+r.recs+' récords':'')+(r.estanca?', '+r.estanca+' ejercicios estancados':'')+'.');
      const c=r.cardio||{min:0,ses:0};
      h+=card('Cardio',fila('Esta semana',c.min+' min')+fila('Sesiones con cardio',String(c.ses)));
      txt.push('Cardio: '+c.min+' min esta semana.'); } }
  // Peso
  if(pesos){ const sp=semanasPeso(pesos), lun=nDia(lunes(diaN(isoDia(new Date(hoy))))), a=sp.find(x=>x.lunes===lun), pre=sp.filter(x=>x.lunes<lun).slice(-1)[0];
    const dif=a&&pre?a.media-pre.media:null, ul=pesos.filter(x=>+x.peso>0).slice(-1)[0];
    const ck=gestAvisos&&gestAvisos[p.id], pe=ck&&checkPendiente(ck.dia,ck.ult);
    h+=card('Peso',fila('Media esta semana',a?n1(a.media,1)+' kg <small>('+a.dias+(a.dias===1?' día':' días')+')</small>':'sin pesos')
      +fila('Semana anterior',pre?n1(pre.media,1)+' kg':'—')+fila('Cambio',dif===null?'—':(dif>0?'+':'')+n1(dif,1)+' kg')
      +fila('Último peso',ul?n1(+ul.peso,1)+' kg · '+String(ul.fecha).split('-').reverse().join('/'):'—')
      +(ck?fila('Check ('+DIAS_SEM[ck.dia]+')',pe?(pe==='hoy'?'toca hoy':'no lo ha hecho'):'hecho',pe?'down':'up'):''));
    txt.push('Peso: '+(a?n1(a.media,1)+' kg de media':'sin pesos esta semana')+(dif!==null?' ('+(dif>0?'+':'')+n1(dif,1)+' kg frente a la anterior)':'')+'.'); }
  // Sensaciones del check (hambre, energía, dieta; nota)
  if(pesos){ const ss=pesos.filter(x=>x&&x.datos&&x.datos.sens).slice(-1)[0];
    if(ss){ const v=ss.datos.sens, f=String(ss.fecha).split('-').reverse().join('/'), est=String(ss.fecha)>=isoDia(new Date(ini));
      h+=card('Sensaciones'+(est?'':' · última, del '+f),fila('Hambre',v.hambre?v.hambre+' / 5':'—',v.hambre>=4?'down':'')+fila('Energía en el gimnasio',v.energia?v.energia+' / 5':'—',v.energia&&v.energia<=2?'down':'')
        +fila('Cumplimiento de la dieta',v.dieta?v.dieta+' / 5':'—',v.dieta&&v.dieta<=2?'down':v.dieta>=4?'up':'')+(v.nota?'<div class="semnota">«'+esc(v.nota)+'»</div>':'')+(est?'<div class="d" style="font-size:12px;opacity:.7">Del '+f+'</div>':''));
      if(est) txt.push('Sensaciones: hambre '+(v.hambre||'—')+', energía '+(v.energia||'—')+', dieta '+(v.dieta||'—')+' (de 5).'); } }
  // Dieta
  if(diet){ const sd=semanasDieta(diet), lun=nDia(lunes(diaN(isoDia(new Date(hoy))))), w=sd.find(x=>x.lunes===lun);
    h+=card('Dieta',w?fila('Días registrados',String(w.dias))+fila('Kcal media',Math.round(w.t[0])+(w.p[0]?' / '+Math.round(w.p[0]):''))
        +fila('Proteína media',Math.round(w.t[1])+(w.p[1]?' / '+Math.round(w.p[1]):'')+' g')+fila('Cumple el plan',w.cumple!=null?Math.round(w.cumple*100)+' %':'—',w.cumple!=null?(w.cumple>=.85?'up':w.cumple<.6?'down':''):'')
      :'<div class="gley">No ha registrado comidas esta semana.</div>');
    txt.push('Dieta: '+(w?w.dias+' días registrados, '+Math.round(w.t[0])+' kcal de media'+(w.cumple!=null?', '+Math.round(w.cumple*100)+' % del plan':''):'sin registrar esta semana')+'.'); }
  if(!enBase) h+=card('Peso y dieta','<div class="gley">Hace falta la base de datos para ver el peso y la dieta.</div>');
  h+='</div><div class="card gcard"><div class="lab">Para su feedback</div><textarea id="semTxt" rows="5" style="width:100%">'+esc(p.name+' · semana del '+new Date(ini).toLocaleDateString('es-ES')+'\n'+txt.join('\n'))+'</textarea>'
    +'<div class="gform" style="margin-top:8px"><div><button id="semCop">Copiar</button></div><div><button id="semRe">Volver a leer</button></div></div></div>';
  B.innerHTML=h;
  $('semCop').onclick=async()=>{ try{ await navigator.clipboard.writeText($('semTxt').value); $('semCop').textContent='Copiado'; }catch(e){ $('semTxt').select(); } };
  $('semRe').onclick=()=>pintaSemana(p);
}
function rsColumnas(){ const g=$('gBody')&&$('gBody').querySelector('.rsgrid'), b=$('rsB'); if(!g||!b) return;
  const algo=[...b.children].some(e=>!e.classList.contains('hide')&&e.offsetHeight>0); g.classList.toggle('dos',algo); }
function rsAvisos(p,F,dias){
  const av=[];
  if(servicioDe(p)!=='dieta'&&!dias.length)
    av.push(['mal','No tiene rutina: móntale un mesociclo para que pueda entrenar','meso','Crear mesociclo']);
  if(F&&!F.correos.length) av.push(['mal','Sin correo de Google: no puede entrar en la app','ficha','Ponerle el correo']);
  if(F&&F.estado==='pausa') av.push(['avi','En pausa: no puede entrar hasta que lo actives','ficha','Activarlo']);
  { const a=gestAvisos&&gestAvisos[p.id], pe=a&&checkPendiente(a.dia,a.ult); if(pe) av.push(['avi',pe==='hoy'?'Hoy le toca check y aún no ha apuntado su peso':'No ha hecho el check del '+DIAS_SEM[a.dia]+(a.ult?' (último peso: '+a.ult.split('-').reverse().join('/')+')':''),'progreso','Ver su progreso']); }
  { const r=(panelDat||[]).find(x=>x.p&&x.p.id===p.id&&!x.error); if(r&&r.hace!==null&&r.hace>=4) av.push(['mal','Lleva '+r.hace+' días sin entrenar','entreno','Ver su entreno']); }
  if(!av.length) return '';
  return '<div class="rsav">'+av.map(a=>'<div class="rsa '+a[0]+'"><span>'+esc(a[1])+'</span>'
    +'<button data-ir="'+a[2]+'">'+esc(a[3])+'</button></div>').join('')+'</div>';
}
function rsSesiones(pest){
  const ses=[], mic={dias:[],n:0};
  (pest||[]).filter(x=>x&&x.filas&&!esRest(x.nombre)).forEach(x=>{
    const rows=x.filas, L=detect(rows); if(!L) return;
    const ex=parseSheet(rows,1,L,x.nombre).ex, hecho={};
    for(let n=1;n<=L.n;n++){
      let series=0, recs=0;
      ex.forEach(e=>e.sets.forEach(st=>{ const c=st.hist[n-1]; if(hasVal(c.w)||hasVal(c.r)){ series++; if(recEn(e,st,n,{})) recs++; } }));
      if(!series) continue;
      const ts=fechaTs((rows[0]||[])[rollCol(L,n)+1]); hecho[n]=ts==null?true:ts;
      ses.push({dia:x.nombre,n,ts,series,recs});
      if(n>mic.n) mic.n=n;
    }
    mic.dias.push({nombre:x.nombre,hecho});
  });
  ses.sort((a,b)=>(b.ts||0)-(a.ts||0)||b.n-a.n);
  return {ses,mic};
}
function pintaResumen(p){
  const F=fichaDe(p.id), dias=(p.dias||[]).filter(t=>t&&!NODAY.test(t)), sv=servicioDe(p);
  const nom=(F&&F.nombre)||p.name||p.id, ini=String(nom).split(/\s+/).filter(Boolean).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('');
  const a=gestAvisos&&gestAvisos[p.id], est=F?(F.gestor?'Gestor':(EST.find(x=>x[0]===F.estado)||['',''])[1]):'';
  const acc=(sv!=='dieta'?'<button data-ir="rutina">Editar rutina</button>':'')
    +(sv!=='entreno'?'<button data-ir="dieta">Exportar dieta</button>':'')
    +(sv!=='dieta'&&dias.length?'<button data-ir="meso">Nuevo mesociclo</button>':'')
    +(sv!=='dieta'&&F&&F.hoja&&dias.length?'<button data-ir="mesoEd">Editar mesociclo</button>':'')
    +(F&&F.hoja?'<a class="minibtn" href="https://docs.google.com/spreadsheets/d/'+encodeURIComponent(F.hoja)+'/edit" target="_blank" rel="noopener">Abrir su hoja</a>':'');
  const k=(id,l)=>'<div class="rsk" id="'+id+'"><span class="l">'+l+'</span><b>—</b><small>&nbsp;</small></div>';
  let h='<div class="gu rs2">'
    +'<div class="card rshead" id="rsHead"><span class="av">'+esc(ini)+'</span><div class="tx"><b>'+esc(nom)+'</b><span class="d">'
      +esc([F&&F.objetivo, dias.length?dias.length+' días: '+dias.join(', '):(sv==='dieta'?'solo dieta':'sin rutina')].filter(Boolean).join(' · '))+'</span></div>'
      +'<span class="sp"></span>'+(est?'<span class="chip '+(F.estado==='activo'?'ok':F.estado==='pausa'?'avi':'')+'">'+esc(est)+'</span>':'')
      +(F?'<span class="chip">'+esc((SRV.find(x=>x[0]===F.servicio)||['',''])[1])+'</span>':'')+(F&&F.inicio?'<span class="d">Desde '+esc(F.inicio)+'</span>':'')
      +'<span class="chip'+(a&&a.dia?'':' avi')+'">'+(a&&a.dia?'Check: '+DIAS_SEM[a.dia]:'Check: sin fijar')+'</span>'
      +(acc?'<div class="rsacc">'+acc+'</div>':'')+'</div>'
    +rsAvisos(p,F,dias)
    +'<div class="rskpis">'+k('rkUlt','Último entreno')+k('rkSem','Esta semana')+k('rkAdh','Adherencia · 4 sem.')+k('rkDie','Dieta')+k('rkPes','Peso · semana')+k('rkCar','Cardio')+'</div>'
    +'<div class="rsgrid dos"><div id="rsA">'
      +(sv!=='dieta'?'<div class="card gcard" id="rsMic"><div class="lab">Microciclo en curso<span class="sp"></span><a data-ir="entreno">Ver entreno ›</a></div><div class="msg" style="margin:0"><span class="spin"></span> Leyendo su rutina…</div></div>'
        +'<div class="card gcard" id="rsSes"><div class="lab">Últimas sesiones<span class="sp"></span><a data-ir="entreno">Ver registros ›</a></div><div class="msg" style="margin:0">…</div></div>':'')
      +'<div class="card gcard" id="rsPeso"><div class="lab">Peso · últimas semanas<span class="sp"></span><a data-ir="progreso">Progreso ›</a></div><div class="msg" style="margin:0">…</div></div>'
    +'</div><div id="rsB">'
      +'<div class="card gcard" id="rsNotas"><div class="lab">Notas del gestor<span class="sp"></span><a data-ir="ficha">Editar en Ficha ›</a></div>'
        +(F&&F.notas?'<div class="rsnota">'+esc(F.notas)+'</div>':'<div class="d" style="font-size:13px;opacity:.65">Sin notas. Se escriben en su Ficha («Notas privadas»).</div>')+'</div>'
    +'</div></div></div>';
  $('gBody').innerHTML=h;
  const guR=$('gBody').querySelector('.gu'); if(guR) guR.style.maxWidth='none';
  [...$('gBody').querySelectorAll('[data-ir]')].forEach(b=>b.onclick=async()=>{
    const k2=b.dataset.ir;
    if(k2==='meso'||k2==='mesoEd'){ const F2=fichaDe(p.id); if(F2) mesoAbre(F2,k2==='mesoEd'?'editar':''); return; }
    if(k2==='rutina'){ await gestPersona(p,'entreno'); const T=window.TRACKER_SB; let ok=reCan[p.id];
      if(ok==null&&T&&T.rutina) ok=reCan[p.id]=!!(await T.rutina.puede(p.id).catch(()=>false)); if(ok&&gestP&&gestP.id===p.id) reAbre(gestP); return; }
    gestPersona(p,k2);
  });
  rsCarga(p);
}
async function rsCarga(p){
  const T=window.TRACKER_SB, enBase=!!(T&&T.activo&&T.activo()), sv=servicioDe(p), vivo=()=>gestP&&gestP.id===p.id&&gestTab==='resumen'&&$('rsHead');
  const pon=(id,b,sm,cls)=>{ const e=$(id); if(!e) return; e.querySelector('b').innerHTML=b; e.querySelector('small').innerHTML=sm||'&nbsp;'; if(cls) e.classList.add(cls); };
  if(enBase&&!gestRes&&T.avisos&&T.avisos.resumen){ try{ gestRes=await T.avisos.resumen(); }catch(e){} }
  if(!vivo()) return;
  const x=gestRes&&gestRes[p.id];
  if(sv!=='entreno') pon('rkDie',x?x.dieta+' / 7':'—',x?'días registrados':enBase?'sin registros':'necesita la base');
  else pon('rkDie','—','solo entreno');
  if(x&&x.peso!=null){ const d=x.pesoAnt!=null?x.peso-x.pesoAnt:null; pon('rkPes',n1(x.peso,1)+' kg',d!=null?'<span class="'+(d<=0?'up':'avi')+'">'+(d>0?'+':'')+n1(d,1)+'</span> frente a la anterior':'media de la semana'); }
  else pon('rkPes','—',enBase?'sin pesos esta semana':'necesita la base');
  // Peso de las últimas 4 semanas
  if(enBase&&T.peso&&T.peso.historial){ T.peso.historial(p.id).then(l=>{ if(!vivo()) return; const sp=semanasPeso(l||[]).slice(-4), c=$('rsPeso'); if(!c) return;
      if(!sp.length){ c.querySelector('.msg').textContent='Todavía no ha apuntado su peso.'; return; }
      const mn=Math.min(...sp.map(w=>w.media))-0.6, mx=Math.max(...sp.map(w=>w.media))+0.2;
      c.querySelector('.msg').outerHTML='<div class="rschart">'+sp.map((w,i)=>'<div><span>'+kgTxt(Math.round(w.media*10)/10)+'</span><i class="'+(i===sp.length-1?'h':'')+'" style="height:'+Math.max(8,Math.round((w.media-mn)/(mx-mn)*100))+'%"></i><em>'+new Date(w.lunes+'T12:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'})+'</em></div>').join('')+'</div>';
    }).catch(()=>{ const c=$('rsPeso'); if(c) c.querySelector('.msg').textContent='No he podido leer su peso.'; }); }
  else { const c=$('rsPeso'); if(c) c.querySelector('.msg').textContent='Hace falta la base de datos para ver el peso.'; }
  if(sv==='dieta'){ ['rkUlt','rkSem','rkAdh','rkCar'].forEach(id=>pon(id,'—','solo dieta')); return; }
  // Su rutina: último entreno, semana, adherencia, cardio, microciclo y sesiones
  let t=null; try{ t=await api({action:'todo',perfil:p.id},90000); }catch(e){
    if(!vivo()) return; ['rsMic','rsSes'].forEach(id=>{ const c=$(id); if(c) c.querySelector('.msg').textContent='No he podido leer su rutina: '+errHumano(e); }); return; }
  if(!vivo()) return;
  const r=panelDe(p,t.pestanas,t.leyenda), q=rsSesiones(t.pestanas);
  pon('rkUlt',r.ult==null?'—':(r.hace===0?'Hoy':r.hace===1?'Ayer':'Hace '+r.hace+' días'),r.ult==null?'sin entrenos con fecha':esc(r.ultDia),r.hace>=4?'mal':'');
  const sem=x?x.ses:r.ses7, nd=r.dias;
  pon('rkSem',sem+(nd?' / '+nd:''),'entrenos'+(nd?'<i class="rsbar"><i style="width:'+Math.min(100,Math.round(sem/nd*100))+'%"></i></i>':''));
  pon('rkAdh',r.adh!=null&&r.ult!=null?r.adh+' %':'—',r.adh!=null&&r.ult!=null?r.ses28+' de '+r.toca28+' en 4 semanas':'aún sin datos');
  pon('rkCar',r.cardio&&r.cardio.ses?r.cardio.min+' min':'0 min',r.cardio&&r.cardio.obj?'de '+r.cardio.obj+' esta semana':'esta semana');
  if(!panelDat) panelDat=[]; const ip=panelDat.findIndex(z=>z.p&&z.p.id===p.id); if(ip>=0) panelDat[ip]=r; else panelDat.push(r);
  const fC=ts=>ts==null||ts===true?'sin fecha':new Date(ts).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  const mc=$('rsMic');
  if(mc){ const n=q.mic.n, sd=(p.dias||[]).length?sugDiaDe(p,q):-1;
    mc.querySelector('.msg').outerHTML=n||q.mic.dias.length?'<div class="d" style="font-size:12.5px;margin:-2px 0 8px;opacity:.7">'+(n?'Microciclo '+n:'Sin empezar')+'</div><div class="rsdias">'+q.mic.dias.map((d,i)=>{ const hc=n&&d.hecho[n];
        return '<div class="rsdia'+(hc?' ok':(i===sd?' now':''))+'"><b>'+esc(d.nombre)+'</b><span>'+(hc?'Hecho · '+fC(hc):(i===sd?'Toca':'Pendiente'))+'</span></div>'; }).join('')+'</div>'
      :'<div class="gley" style="margin:0">Todavía no tiene rutina.</div>'; }
  const sc=$('rsSes');
  if(sc) sc.querySelector('.msg').outerHTML=q.ses.length?q.ses.slice(0,5).map(z=>'<div class="rsses"><span>'+fC(z.ts)+'</span><b>'+esc(z.dia)+'</b><span class="mu">Microciclo '+z.n+' · '+z.series+' series</span><span class="'+(z.recs?'up':'mu')+'">'+(z.recs?z.recs+(z.recs===1?' récord':' récords'):'—')+'</span></div>').join('')
    :'<div class="gley" style="margin:0">Todavía no ha apuntado ninguna sesión.</div>';
}
function sugDiaDe(p,q){ const n=q.mic.n; if(!n) return 0; const i=q.mic.dias.findIndex(d=>!d.hecho[n]); return i; }
async function gestUsuarios(recarga){
  if(MZ){ mzGuardaLocal(); MZ=null; }
  if(DZ){ dzGuardaLocal(); DZ=null; }
  if(gestVista==='persona') gestVista='personas';
  gestBarra();
  if(recarga!==false||!gestU){
    if(!gestU) $('gBody').innerHTML='<div class="msg">Leyendo los usuarios…</div>';
    try{ gestU=await api({action:'g_usuarios'}); gestGuardaU(); }
    catch(e){ $('gBody').innerHTML='<div class="msg bad">No he podido leer los usuarios: '+esc((e&&e.message)||e)+'.</div>'; return; }
  }
  if($('vGest').classList.contains('hide')) return;
  pintaUsuarios();
}
async function pintaPriv(F){
  const c=$('gfPriv'), T=window.TRACKER_SB; if(!c) return;
  if(!T||!T.privacidad||!(T.activo&&T.activo())){ c.innerHTML=''; c.classList.add('hide'); if(typeof rsColumnas==='function') rsColumnas(); return; }
  c.classList.remove('hide');
  c.innerHTML='<div class="lab">Datos y privacidad</div><div class="msg">Mirando…</div>';
  if(typeof rsColumnas==='function') rsColumnas();
  let pid=null, cs=[]; try{ pid=await T.dieta.pid(F.correos); if(pid) cs=await T.consent.dePerfil(pid); }catch(e){}
  if($('gfPriv')!==c||gestFicha!==F.id) return;
  if(!pid){ c.innerHTML='<div class="lab">Datos y privacidad</div><div class="gley" style="margin:0">No tiene datos en la base todavía.</div>'; return; }
  const ult=cs[0];
  c.innerHTML='<div class="lab">Datos y privacidad</div>'
    +(!CONSENT_ON?'':'<div class="gley" style="margin:0 0 8px">'+(ult?'Consentimiento de datos aceptado el <b>'+new Date(ult.aceptado_en).toLocaleDateString('es-ES')+'</b> (texto '+esc(ult.version)+').'
      :'<b style="color:var(--warn)">Sin consentimiento todavía.</b> Se le pedirá la próxima vez que entre en la app.')+'</div>')
    +'<div class="gprivb"><button id="gpExp">Descargar sus datos</button><button id="gpBor" class="dz">Borrar sus datos de la base…</button></div><div id="gpZona"></div><div class="msg" id="gpMsg"></div>';
  $('gpExp').onclick=async()=>{ const b=$('gpExp'); b.disabled=true; b.textContent='Preparando…';
    try{ const d=await T.privacidad.exporta(pid), nom=String(F.nombre||'persona').replace(/[^\wÀ-ÿ -]/g,'').trim().replace(/\s+/g,'-');
      const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='datos-'+nom+'-'+hoyISO()+'.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000);
      $('gpMsg').className='msg'; $('gpMsg').textContent='Descargado. Es todo lo que la base tiene de esta persona: puedes dárselo si te lo pide.'; }
    catch(e){ $('gpMsg').className='msg bad'; $('gpMsg').textContent='No se ha podido descargar: '+((e&&e.message)||e); }
    b.disabled=false; b.textContent='Descargar sus datos'; };
  $('gpBor').onclick=()=>{ const z=$('gpZona');
    z.innerHTML='<div class="gpz"><b>Se borra de la base todo lo de '+esc(F.nombre)+'</b>: rutinas y series, dietas y registro, peso y medidas, ficha y consentimiento. <b>No se puede deshacer.</b> Descarga antes sus datos si los quieres guardar.'
      +'<label>Escribe su nombre para confirmar<input type="text" id="gpNom" autocomplete="off" placeholder="'+esc(F.nombre)+'"></label>'
      +'<div class="gprivb"><button id="gpSi" class="dz" disabled>Borrar definitivamente</button><button id="gpNo">Cancelar</button></div></div>';
    $('gpNom').oninput=()=>{ $('gpSi').disabled=sinTilde($('gpNom').value).trim()!==sinTilde(F.nombre).trim(); };
    $('gpNo').onclick=()=>{ z.innerHTML=''; };
    $('gpSi').onclick=async()=>{ const b=$('gpSi'); b.disabled=true; b.textContent='Borrando…';
      try{ await T.privacidad.borra(pid,$('gpNom').value.trim()); z.innerHTML='';
        $('gpMsg').className='msg'; $('gpMsg').innerHTML='<b>Borrado de la base.</b> Para quitarle también el acceso a la app, pon su Estado en «Baja» y guarda la ficha. Su hoja de cálculo, si tenía, sigue en tu Drive.'; }
      catch(e){ b.disabled=false; b.textContent='Borrar definitivamente'; $('gpMsg').className='msg bad'; $('gpMsg').textContent='No se ha podido borrar: '+((e&&e.message)||e); } }; };
}
function pintaUsuarios(){
  const V=gestVista, U=gestU||{perfiles:[]}, L=U.perfiles||[];
  const act=L.filter(p=>p.estado!=='baja'), baj=L.filter(p=>p.estado==='baja');
  // Arriba los de casa (los usuarios fijos); debajo, los asesorados.
  const casa=act.filter(p=>p.fijo), ases=act.filter(p=>!p.fijo);
  // Nivel 1: a quién vamos a gestionar. Una tarjeta por persona, nada más.
  // Cada tarjeta dice lo que caduca: si no puede entrar, si te espera y, cuando
  // el panel ya se ha leído, cuándo entrenó por última vez.
  const dePanel=id=>{ const r=(panelDat||[]).find(x=>x.p&&x.p.id===id); return (r&&!r.error)?r:null; };
  const tarjeta=p=>{
    const r=dePanel(p.id), al=[];
    if(!p.correos.length) al.push('<span class="mal">sin correo: no puede entrar</span>');
    if(p.estado==='pausa') al.push('<span class="avi">esperando que lo actives</span>');
    { const a=gestAvisos&&gestAvisos[p.id], pe=a&&checkPendiente(a.dia,a.ult); if(pe) al.push('<span class="avi">'+(pe==='hoy'?'hoy toca check':'falta el check del '+DIAS_SEM[a.dia])+'</span>'); }
    if(r&&r.hace!==null&&r.hace>=4&&p.estado==='activo') al.push('<span class="mal">'+r.hace+' días sin entrenar</span>');
    if(r){
      al.push(r.ult===null?'<span class="mal">sin entrenar todavía</span>'
        :'entrenó <b>'+(r.hace===0?'hoy':r.hace===1?'ayer':'hace '+r.hace+' días')+'</b>');
      if(r.mic) al.push('microciclo <b>'+r.mic+'</b>');
    }
    return '<button class="pcard'+(p.estado!=='activo'?' off':'')+'" data-ges="'+esc(p.id)+'">'
      +'<span class="pn">'+esc(p.nombre)+'</span>'
      +'<span class="pe"><span class="sv sv-'+esc(p.servicio)+'">'+esc((SRV.find(x=>x[0]===p.servicio)||['',''])[1])+'</span>'
        +'<span class="pst'+(p.estado==='activo'?' ok':'')+'">'+(p.gestor?'Gestor':esc((EST.find(x=>x[0]===p.estado)||['',''])[1]))+'</span></span>'
      +'<span class="pd">'+(p.objetivo?esc(p.objetivo):'<i>sin objetivo apuntado</i>')+'</span>'
      +(al.length?'<span class="pal">'+al.join('<span class="sepp">·</span>')+'</span>':'')
      +'</button>'; };
  let h='<div class="gu">';
  if(V==='personas'){
    const q=(gestBusca||'').trim().toLowerCase();
    const pasa=p=>!q||String(p.nombre||'').toLowerCase().includes(q)||String(p.objetivo||'').toLowerCase().includes(q);
    // Avisos de cada persona: los mismos de la tarjeta, en corto
    const avisos=p=>{ const o=[], r=dePanel(p.id), x=gestRes&&gestRes[p.id];
      if(!p.correos.length) o.push(['bad','Sin correo']);
      if(p.estado==='pausa') o.push(['avi','Por activar']);
      const a=gestAvisos&&gestAvisos[p.id], pe=a&&checkPendiente(a.dia,a.ult); if(pe) o.push(['avi',pe==='hoy'?'Check hoy':'Falta check']);
      const hace=x&&x.ult?Math.round((diaN(isoDia(new Date()))-diaN(x.ult))):(r&&r.hace!=null?r.hace:null);
      if(p.estado==='activo'&&servicioDe(p)!=='dieta'&&hace!=null&&hace>=4) o.push(['bad',hace+' días sin entrenar']);
      return o; };
    const F=gestFiltro||'todos', cuenta={todos:L.length,avisos:act.filter(p=>avisos(p).length).length,
      check:act.filter(p=>{ const a=gestAvisos&&gestAvisos[p.id]; return checkPendiente(a&&a.dia,a&&a.ult)==='hoy'; }).length,
      pausa:act.filter(p=>p.estado==='pausa').length,baja:baj.length};
    const deF=p=>F==='todos'||(F==='avisos'&&p.estado!=='baja'&&avisos(p).length)||(F==='check'&&cuenta.check&&avisos(p).some(a=>a[1]==='Check hoy'))||(F==='pausa'&&p.estado==='pausa')||(F==='baja'&&p.estado==='baja');
    const ok=p=>pasa(p)&&deF(p);
    const casaF=casa.filter(ok), asesF=ases.filter(ok), bajF=baj.filter(ok);
    const lista=gestPVista!=='tarjetas';
    h+=estadoHtml()+'<div class="pbusca"><input type="search" id="pBusca" placeholder="Buscar persona…" value="'+esc(gestBusca||'')+'">'
      +'<div class="pfil">'+[['todos','Todos'],['avisos','Con avisos'],['check','Check hoy'],['pausa','En pausa'],['baja','De baja']].map(x=>'<button data-pf="'+x[0]+'" class="'+(F===x[0]?'on':'')+'">'+x[1]+'<em>'+cuenta[x[0]]+'</em></button>').join('')+'</div>'
      +'<div class="pacts"><div class="pvis"><button data-pv="lista" class="'+(lista?'on':'')+'">Lista</button><button data-pv="tarjetas" class="'+(lista?'':'on')+'">Tarjetas</button></div>'
      +'<button id="pPanel">Panel de todos</button><button class="go2" id="pAlta">Añadir persona</button></div></div>';
    const hoyN=diaN(isoDia(new Date()));
    const fila=p=>{ const x=gestRes&&gestRes[p.id], r=dePanel(p.id), av=avisos(p), sv=servicioDe(p);
      const ini=String(p.nombre||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w.charAt(0).toUpperCase()).join('');
      const ult=x&&x.ult?x.ult:(r&&r.ult!=null&&r.hace!=null?isoDia(new Date(Date.now()-r.hace*864e5)):null), hace=ult?hoyN-diaN(ult):null;
      const ultT=sv==='dieta'?'<span class="mu">—</span>':hace==null?'<span class="mu">sin datos</span>':'<span class="'+(hace>=4&&p.estado==='activo'?'dn':'')+'">'+(hace===0?'hoy':hace===1?'ayer':'hace '+hace+' días')+'</span>';
      const ses=x?x.ses:null, dias=(((gestLista||[]).find(z=>z.id===p.id)||{}).dias||[]).filter(t=>t&&!NODAY.test(t)&&!esRest(t)).length;
      const semT=sv==='dieta'||ses==null?'<span class="mu">—</span>':'<div class="pmb"><div class="pbar"><i style="width:'+Math.min(100,dias?Math.round(ses/dias*100):ses*25)+'%"></i></div><span>'+ses+(dias?'/'+dias:'')+'</span></div>';
      const dieT=sv==='entreno'||!x?'<span class="mu">—</span>':x.dieta?x.dieta+'/7 días':'<span class="mu">no registra</span>';
      const dp=x&&x.peso!=null&&x.pesoAnt!=null?x.peso-x.pesoAnt:null;
      const pesT=x&&x.peso!=null?n1(x.peso,1)+' kg'+(dp!=null?' <span class="'+(dp<=0?'up':'avi')+'">'+(dp>0?'+':'')+n1(dp,1)+'</span>':''):'<span class="mu">sin pesos</span>';
      return '<button class="pcard prow'+(p.estado!=='activo'?' off':'')+'" data-ges="'+esc(p.id)+'">'
        +'<span class="pn" data-ini="'+esc(ini)+'"><span class="pnt">'+esc(p.nombre)+'<small>'+(x&&x.fase?'<em>'+esc(faseTxt(x.fase))+'</em>':'')+esc(objPartes(p.objetivo).meta||'')+'</small></span></span>'
        +'<span class="psv"><span class="sv sv-'+esc(p.servicio)+'">'+esc((SRV.find(z=>z[0]===p.servicio)||['',''])[1])+'</span></span>'
        +'<span><span class="chip '+(p.estado==='activo'?'ok':p.estado==='pausa'?'avi':'')+'">'+(p.gestor?'Gestor':esc((EST.find(z=>z[0]===p.estado)||['',''])[1]))+'</span></span>'
        +'<span>'+ultT+'</span><span>'+semT+'</span><span>'+dieT+'</span><span>'+pesT+'</span>'
        +'<span class="pav">'+(av.length?av.map(a=>'<span class="chip '+a[0]+'">'+esc(a[1])+'</span>').join(''):'<span class="mu">—</span>')+'</span></button>'; };
    const grupo=(t,l,cls)=>l.length?(lista?'<div class="ptr pg">'+t+'</div>'+l.map(fila).join('')
      :'<div class="lab plab">'+t+'</div><div class="plist'+(cls||'')+'">'+l.map(tarjeta).join('')+'</div>'):'';
    let cuerpo=lista?'<div class="ptabla"><div class="ptr ph"><span>Persona</span><span>Servicio</span><span>Estado</span><span>Último entreno</span><span>Entrenos semana</span><span>Dieta semana</span><span>Peso semana</span><span>Avisos</span></div>'
        +grupo('Los tuyos',casaF)+grupo('Asesorados',asesF)+grupo('De baja',bajF)+'</div>'
      :grupo('Los tuyos',casaF,' casa')+grupo('Asesorados',asesF)+grupo('De baja',bajF);
    if(!casaF.length&&!asesF.length&&!bajF.length) cuerpo='<div class="gley">'+(q?'Nadie con «'+esc(gestBusca)+'».':'Nadie en este filtro.')+'</div>';
    // A la derecha: lo que pide algo hoy y cómo va la semana
    const hoyL=[]; act.forEach(p=>avisos(p).forEach(a=>hoyL.push('<div class="pit"><i class="'+a[0]+'"></i><span><b>'+esc(p.nombre)+'</b>: '+esc(a[1].toLowerCase())+'</span></div>')));
    const R=gestRes||{}, sesT=act.reduce((a,p)=>a+((R[p.id]&&R[p.id].ses)||0),0), dieT=act.filter(p=>servicioDe(p)!=='entreno').reduce((a,p)=>a+((R[p.id]&&R[p.id].dieta)||0),0), nDie=act.filter(p=>servicioDe(p)!=='entreno').length;
    const lado='<div class="pside"><div class="card"><div class="lab">Para hoy</div>'+(hoyL.length?hoyL.join(''):'<div class="gley" style="margin:0">Nada pendiente. 👍</div>')+'</div>'
      +(gestRes?'<div class="card"><div class="lab">Esta semana</div><div class="pit"><span>Entrenos apuntados: <b>'+sesT+'</b></span></div><div class="pit"><span>Días de dieta registrados: <b>'+dieT+'</b> de '+(nDie*((new Date().getDay()+6)%7+1))+'</span></div></div>':'')+'</div>';
    h+='<div class="pgrid'+(lista?'':' tarj')+'"><div>'+cuerpo+'</div>'+lado+'</div>';
  }
  h+=(gestUmsg?'<div class="gmsg '+gestUmsg[0]+'" id="gUmsg">'+gestUmsg[1]+'</div>':'');
  const F=L.find(p=>p.id===gestFicha);
  if(F&&V==='ficha'){
    h+='<div class="card" id="gFicha"><div class="lab">Ficha de '+esc(F.nombre)+'</div><div class="gform">'
      +(F.fijo?'':'<div><label>Nombre</label><input type="text" id="gfNom" maxlength="40" value="'+esc(F.nombre)+'"></div>'
        +'<div><label>Correo de Google</label><input type="email" id="gfCor" maxlength="120" value="'+esc(F.correos.join(', '))+'" placeholder="nombre@correo.com"></div>')
      +'<div><label>Servicio</label><select id="gfSrv">'+opts(SRV,F.servicio)+'</select></div>'
      +'<div><label>Saludo</label><select id="gfSex">'+opts(SEXO,F.sexo||'')+'</select></div>'
      +(F.fijo?'':'<div><label>Estado</label><select id="gfEst">'+opts(EST,F.estado)+'</select></div>')
      +'<div><label>Inicio</label><input type="text" id="gfIni" maxlength="20" value="'+esc(F.inicio)+'" placeholder="dd/mm/aaaa"></div>'
      +'<div><label>Día de check</label><select id="gfDck"><option value="">Sin aviso</option>'+DIAS_SEM.slice(1).map((d,i)=>'<option value="'+(i+1)+'">'+d.charAt(0).toUpperCase()+d.slice(1)+'</option>').join('')+'</select></div>'
      +'<div style="grid-column:1/-1"><label>Objetivo</label><input type="text" id="gfObj" maxlength="160" value="'+esc(F.objetivo)+'"></div>'
      +'<div style="grid-column:1/-1"><label>Notas privadas · el cliente no las ve nunca</label><textarea id="gfNot" rows="5">'+esc(F.notas)+'</textarea></div>'
      +(F.fijo?'':'<div class="chk" style="grid-column:1/-1"><input type="checkbox" id="gfCom"'+(/^s/i.test(F.compartida)?' checked':'')+'><span>Compartir su hoja de cálculo con su correo (no hace falta para usar la app)</span></div>')
      +'<div><button class="go2" id="gfOk">Guardar ficha</button></div>'
      +(F.fijo?'':'<div><button id="gfChk">Comprobar su hoja</button></div>'
        +(F.estado==='pausa'?'<div><button class="go2 go3" id="gfAct">Activar</button></div>':'')
        +(F.estado!=='baja'?'<div><button id="gfMeso">Nuevo mesociclo</button></div>'+(F.hoja&&gestP&&gestP.dias&&gestP.dias.length?'<div><button id="gfMesoEd">Editar mesociclo</button></div>':''):''))
      +(F.estado!=='baja'&&F.servicio!=='entreno'?'<div><button id="gfDieta">Editar dieta</button></div>':'')
      +'</div>'+(F.fijo?'':'<div class="gpriv" id="gfPriv"></div>')
      +(F.fijo?'':'<div class="gmsg" id="gfChkR">'+(F.estado==='pausa'?'En pausa: todavía no puede entrar. «Activar» comprueba antes su hoja.':'')+'</div>')
      +(F.fijo?'<div class="gmsg">Usuario fijo: su correo y su acceso se cambian en el script. Aquí se guardan su servicio y tus notas.</div>':'')
      +'<div class="gmsg" id="gfPlanes"></div></div>';
  }
  if(V==='alta'){
  h+=(BD_SB?'':'<div class="gmsg bad" style="margin:0 0 12px">Hace falta estar trabajando con la base de datos para dar de alta sin hoja y para los enlaces. Ahora mismo la app va contra Google Sheets.</div>')
    +'<div class="card"><div class="lab">Dar de alta a alguien</div><div class="gform">'
    +'<div><label>Nombre</label><input type="text" id="gaNom" maxlength="40" autocomplete="off"></div>'
    +'<div><label>Su correo de Google</label><input type="email" id="gaCor" maxlength="80" autocomplete="off" placeholder="nombre@correo.com"></div>'
    +'<div><label>Servicio</label><select id="gaSrv">'+opts(SRV,'completo')+'</select></div>'
    +'<div><label>Saludo</label><select id="gaSex">'+opts(SEXO,'')+'</select></div>'
    +'<div><label>Plantilla: copiar de</label><select id="gaPl">'+act.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.nombre)+'</option>').join('')+'</select></div>'
    +'<div class="chk"><input type="checkbox" id="gaDie"><span>Copiar también su dieta</span></div>'
    +'<div class="chk"><input type="checkbox" id="gaCom"><span>Compartirle la hoja</span></div>'
    +'<div class="chk"><input type="checkbox" id="gaSin"'+(BD_SB?'':' disabled')+'><span>Sin hoja: solo en la base de datos'
      +'<small>'+(BD_SB?'Lo nuevo: no se le copia ninguna hoja. Su rutina se la montas con el editor de mesociclos, y la primera vez que entre la app le pedirá sus datos.'
                       :'')+'</small></span></div>'
    +'<div><button class="go2" id="gaOk">Dar de alta</button></div></div>'
    +'<div class="card gcard" id="geBox" style="border-color:#4e6318"><div class="lab" style="color:var(--acc)">Enlace de alta</div>'
    +'<div class="msg" style="margin:0 0 10px">Un enlace fijo para todos. Quien lo abre entra con su Google, se le crea la cuenta y rellena sus datos. '
      +'Queda <b>pendiente</b> (en pausa) hasta que lo actives desde su ficha.</div>'
    +(BD_SB?'<div id="geR" class="msg" style="margin:0">Cargando el enlace…</div>'
      :'')+'</div>'
    +'<div class="card gcard"><div class="lab">Invitar con un enlace</div>'
    +'<div class="msg" style="margin:0 0 10px">Le mandas el enlace y se crea la cuenta solo al entrar con su Google. '
      +'Un solo uso, y caduca. El enlace se enseña <b>una vez</b>: si se pierde, haz otra.</div>'
    +(BD_SB?('<div class="g2"><div><label>Nombre</label><input id="giNom" placeholder="Su nombre"></div>'
      +'<div><label>Servicio</label><select id="giSrv"><option value="completo">Completo</option>'
        +'<option value="entreno">Solo entreno</option><option value="dieta">Solo dieta</option></select></div></div>'
      +'<div><label>Caduca en (días)</label><input id="giDias" inputmode="numeric" value="14"></div>'
      +'<div><button class="go2" id="giOk">Crear invitación</button></div>')
      :'')
    +'<div id="giR"></div><div id="giL" class="msg" style="margin-top:10px">Cargando invitaciones…</div></div>'
    +'<div class="gmsg">Se crea una hoja de cálculo nueva en tu Drive, copia de la plantilla pero sin series ni fechas. Con «Entreno» llega sin dieta; con «Dieta», sin días de entrenamiento. La persona entra en la app con «Continuar con Google» y solo ve lo suyo. Tarda alrededor de medio minuto.</div></div>'
    +'<div class="gley">Las fichas y las notas privadas se guardan en tu libro central'
    +(U.central?' · <a href="https://docs.google.com/spreadsheets/d/'+encodeURIComponent(U.central)+'/edit" target="_blank" rel="noopener" style="color:var(--acc)">abrir libro central</a>':'')
    +'. Dar de baja quita el acceso; la hoja de la persona no se borra.</div>';
  }
  h+='</div>';
  $('gBody').innerHTML=h;
  const B=$('gBody');
  [...B.querySelectorAll('[data-ges]')].forEach(b=>b.onclick=()=>{
    const p=gestLista.find(x=>x.id===b.dataset.ges)||{id:b.dataset.ges,name:b.dataset.ges,dias:[]};
    gestFicha=b.dataset.ges; gestDia=0; gestPersona(p,'resumen');
  });
  if($('pAlta')) $('pAlta').onclick=()=>gestIr('alta');
  const bq=$('pBusca'); if(bq){ bq.oninput=()=>{ gestBusca=bq.value;
    const x=bq.selectionStart; pintaUsuarios();
    const n=$('pBusca'); if(n){ n.focus(); try{ n.setSelectionRange(x,x); }catch(e){} } }; }
  if($('pPanel')) $('pPanel').onclick=()=>gestPanel();
  B.querySelectorAll('[data-pf]').forEach(x=>x.onclick=()=>{ gestFiltro=x.dataset.pf; pintaUsuarios(); });
  B.querySelectorAll('[data-pv]').forEach(x=>x.onclick=()=>{ gestPVista=x.dataset.pv; try{ localStorage.setItem('trackerb.gestor.vista',gestPVista); }catch(e){} pintaUsuarios(); });
  if(F&&V==='ficha'){
    if($('gfPriv')) pintaPriv(F);
    api({action:'g_planes',id:F.id}).then(r=>{ const c=$('gfPlanes'); if(!c||gestFicha!==F.id) return;
      c.innerHTML=(r.planes||[]).length?'<b>Historial de planes</b><br>'+r.planes.slice().reverse().map(x=>esc(x.fecha)+' · '+esc(x.tipo)+' · '+esc(x.plan)+(x.comentario?' — '+esc(x.comentario):'')).join('<br>'):'Sin planes anotados todavía.'; }).catch(()=>{});
    { const T=window.TRACKER_SB, sel=$('gfDck');
      if(sel){ if(T&&T.avisos&&T.activo&&T.activo()){ sel.disabled=true; T.avisos.diaLee(F.id).then(d=>{ sel.value=d?String(d):''; sel.dataset.ini=sel.value; sel.disabled=false; }).catch(()=>{ sel.disabled=false; sel.dataset.ini=''; }); }
        else { sel.disabled=true; sel.title='Hace falta la base de datos'; } } }
    $('gfOk').onclick=async()=>{
      { const sel=$('gfDck'), T=window.TRACKER_SB; if(sel&&!sel.disabled&&sel.value!==(sel.dataset.ini||'')&&T&&T.avisos){
          try{ await T.avisos.diaPon(F.id,sel.value?+sel.value:null); sel.dataset.ini=sel.value; gestAvisos=null; }catch(e){ gestUmsg=['bad','No se ha podido guardar el día de check: '+esc((e&&e.message)||e)+'.']; } } }
      if(gestU&&gestU.deCopia){ $('gBody').querySelector('#gfOk').textContent='Un momento, poniendo al día…'; return; }
      const campos={ servicio:$('gfSrv').value, sexo:$('gfSex').value, inicio:$('gfIni').value.trim(), objetivo:$('gfObj').value.trim(), notas:$('gfNot').value };
      if(!F.fijo){
        campos.nombre=$('gfNom').value.trim(); campos.estado=$('gfEst').value;
        if($('gfCor').value.trim().toLowerCase()!==F.correos.join(', ')) campos.correo=$('gfCor').value.trim();
        if($('gfCom').checked!==/^s/i.test(F.compartida)) campos.compartir=$('gfCom').checked;
      }
      $('gfOk').disabled=true; $('gfOk').textContent='Guardando…';
      try{ await api({action:'g_ficha',id:F.id,campos:campos},60000); gestUmsg=['ok','Ficha de '+esc(campos.nombre||F.nombre)+' guardada.']; }
      catch(e){ gestUmsg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)+'.']; }
      await gestRefresca(); await gestTrasCambio('ficha');
    };
    const pinta=(r,cab)=>{ const c=$('gfChkR'); if(c) c.innerHTML=cab+(r.lineas.length?'<br>'+r.lineas.map(esc).join('<br>'):''); };
    if($('gfMeso')) $('gfMeso').onclick=()=>mesoAbre(F);
    if($('gfMesoEd')) $('gfMesoEd').onclick=()=>mesoAbre(F,'editar');
    if($('gfDieta')) $('gfDieta').onclick=()=>dietaAbre(F);
    if($('gfChk')) $('gfChk').onclick=async()=>{
      const b=$('gfChk'); b.disabled=true; b.textContent='Comprobando…';
      try{ const r=await compruebaHoja(F); pinta(r,r.ok?'<b>La hoja está bien</b>: la app la sabe leer.':'<b>La hoja tiene problemas</b>:'); }
      catch(e){ pinta({lineas:[]},'No se ha podido comprobar: '+esc((e&&e.message)||e)+'.'); }
      b.disabled=false; b.textContent='Comprobar su hoja';
    };
    if($('gfAct')) $('gfAct').onclick=async()=>{
      const b=$('gfAct'); b.disabled=true; b.textContent='Comprobando su hoja…';
      try{
        const r=await compruebaHoja(F);
        if(!r.ok){ pinta(r,'<b>No se activa</b>: antes hay que arreglar su hoja.'); b.disabled=false; b.textContent='Activar'; return; }
        b.textContent='Activando…';
        await api({action:'g_ficha',id:F.id,campos:{estado:'activo'}},60000);
        gestUmsg=['ok','<b>'+esc(F.nombre)+'</b> activado: ya puede entrar con «Continuar con Google»'+(F.correos.length?' usando '+esc(F.correos.join(', ')):'')+'.'];
      }catch(e){ gestUmsg=['bad','No se ha podido activar: '+esc((e&&e.message)||e)+'.']; }
      await gestRefresca(); await gestTrasCambio('ficha');
    };
  }
  if(V!=='alta') return;
  pintaInvitaciones(); if(BD_SB) pintaEnlace();
  if($('giOk')) $('giOk').onclick=async()=>{
    const nom=String($('giNom').value).trim();
    if(!nom){ $('giR').innerHTML='<div class="msg bad">Ponle un nombre.</div>'; return; }
    const b=$('giOk'); b.disabled=true; b.textContent='Creando…';
    try{
      const r=await api({action:'g_invita',nombre:nom,servicio:$('giSrv').value,dias:$('giDias').value},60000);
      const enl=new URL('./?inv='+encodeURIComponent(r.codigo),location.href).href;
      $('giR').innerHTML='<div class="card" style="border-color:#4e6318;background:var(--accd);margin-top:10px">'
        +'<div class="lab" style="color:var(--acc)">Enlace para '+esc(nom)+'</div>'
        +'<div class="msg" style="margin:0 0 8px;word-break:break-all;color:var(--txt)">'+esc(enl)+'</div>'
        +'<button class="minibtn" id="giCopia">Copiar el enlace</button>'
        +'<div class="msg" style="margin:8px 0 0">Cópialo ahora: no vuelve a salir. Caduca el '
          +esc(new Date(r.caduca).toLocaleDateString('es-ES'))+'.</div></div>';
      const bc=$('giCopia'); if(bc) bc.onclick=async()=>{
        try{ await navigator.clipboard.writeText(enl); bc.textContent='Copiado'; }
        catch(e){ bc.textContent='Cópialo a mano'; } };
      $('giNom').value='';
      pintaInvitaciones();
    }catch(e){ $('giR').innerHTML='<div class="msg bad">No se ha podido crear: '+esc((e&&e.message)||e)+'.</div>'; }
    b.disabled=false; b.textContent='Crear invitación';
  };
  const sinH=()=>$('gaSin')&&$('gaSin').checked;
  const sv=()=>{ const d=$('gaSrv').value==='entreno', h=sinH();
    $('gaDie').disabled=d||h; if(d||h) $('gaDie').checked=false;
    // sin hoja no hay nada que copiar ni que compartir
    ['gaPl','gaCom'].forEach(i=>{ const e=$(i); if(e){ e.disabled=h; if(h&&e.type==='checkbox') e.checked=false; } });
    const o=$('gaOk'); if(o) o.textContent=h?'Dar de alta':'Dar de alta y crear su hoja'; };
  $('gaSrv').onchange=sv; if($('gaSin')) $('gaSin').onchange=sv; sv();
  $('gaOk').onclick=async()=>{
    const nom=String($('gaNom').value).trim(), cor=String($('gaCor').value).trim().toLowerCase();
    if(!nom){ gestUmsg=['bad','Falta el nombre.']; pintaUsuarios(); return; }
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cor)){ gestUmsg=['bad','Escribe su correo de Google: sin él no puede entrar.']; pintaUsuarios(); $('gaNom').value=nom; return; }
    const sh=sinH();
    const cuerpo={action:'g_alta',nombre:nom,correo:cor,plantilla:$('gaPl').value,servicio:$('gaSrv').value,sexo:$('gaSex').value,conDieta:$('gaDie').checked,compartir:$('gaCom').checked,sinHoja:sh};
    $('gaOk').disabled=true; $('gaOk').textContent=sh?'Dando de alta…':'Creando su hoja…';
    try{
      const r=await api(Object.assign({clave:nom.toLowerCase()+'|'+cor+'|'+Date.now()},cuerpo),180000);
      gestFicha=r.id;
      if(r.sinHoja){
        gestUmsg=['ok','<b>'+esc(nom)+'</b> dado de alta <b>sin hoja</b>, en la base de datos. '
          +'Pásale la dirección de la app: al entrar con Google usando '+esc(cor)+' le pedirá sus datos. '
          +'Mientras tanto queda en pausa; móntale el mesociclo desde su ficha y actívalo.'];
        await gestRefresca(); await gestTrasCambio('personas'); return;
      }
      const enl=' <a href="https://docs.google.com/spreadsheets/d/'+encodeURIComponent(r.hoja)+'/edit" target="_blank" rel="noopener" style="color:var(--acc)">Abrir su hoja</a>';
      const av=(r.avisos||[]).length?'<br>Avisos: '+r.avisos.map(x=>esc(x.mensaje)).join(' · '):'';
      gestUmsg=['ok',r.estado==='pausa'
        ?'<b>'+esc(nom)+'</b> dado de alta <b>en pausa</b>: todavía no puede entrar. Prepara su rutina y su dieta en su hoja y, cuando esté lista, pulsa «Activar» en su ficha.'+av+enl
        :'<b>'+esc(nom)+'</b> ya tiene acceso. Pásale la dirección de la app y que entre con «Continuar con Google» usando '+esc(cor)+'.'+enl];
    }catch(e){
      const m=(e&&e.message)||String(e), val=e&&e.datos&&e.datos.validacion;
      if(val){ gestUmsg=['bad','No se ha dado de alta: la hoja copiada no es válida y se ha mandado a la papelera.<br>'
        +(val.errores||[]).slice(0,8).map(x=>esc((x.pestana?x.pestana+' ':'')+(x.celda?x.celda+': ':'')+x.mensaje)).join('<br>')]; await gestRefresca(); await gestTrasCambio('personas'); return; }
      gestUmsg=['bad',/abort|tiempo|timeout/i.test(m)?'La respuesta ha tardado demasiado. Puede que el alta se haya completado igualmente: mira la lista antes de repetirla.':'No se ha podido dar de alta: '+esc(m)+'.'];
    }
    await gestRefresca(); await gestTrasCambio('personas');
  };
}
async function pintaEnlace(cuerpo){
  const c=$('geR'); if(!c) return;
  let r;
  try{ r=await api(Object.assign({action:'g_enlace'},cuerpo||{}),45000); }
  catch(e){ c.innerHTML='<span class="bad">No he podido leer el enlace: '+esc((e&&e.message)||e)+'.</span>'; return; }
  if(!$('geR')) return;
  const enl=new URL('./?inv='+encodeURIComponent(r.codigo),location.href).href;
  c.innerHTML='<div style="word-break:break-all;color:var(--txt);margin-bottom:8px'+(r.on?'':';opacity:.45;text-decoration:line-through')+'">'+esc(enl)+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
    +(r.on?'<button class="minibtn" id="geCopia" style="margin:0">Copiar el enlace</button>':'')
    +'<button class="minibtn" id="geOn" style="margin:0">'+(r.on?'Apagar':'Encender')+'</button>'
    +'<button class="minibtn" id="geNuevo" style="margin:0">Cambiar el enlace</button></div>'
    +'<div style="margin-top:8px"><small>'+(r.on?'Activo':'<b>Apagado</b>: nadie puede darse de alta con él')
    +' · '+r.altas+' alta'+(r.altas===1?'':'s')+' con este enlace'+(r.ultima?' · la última el '+new Date(r.ultima).toLocaleDateString('es-ES'):'')+'</small></div>';
  const bc=$('geCopia'); if(bc) bc.onclick=async()=>{
    try{ await navigator.clipboard.writeText(enl); bc.textContent='Copiado'; }catch(e){ bc.textContent='Cópialo a mano'; } };
  $('geOn').onclick=()=>{ $('geOn').disabled=true; pintaEnlace({on:!r.on}); };
  $('geNuevo').onclick=()=>{
    if($('geNuevo').dataset.ok!=='1'){ $('geNuevo').dataset.ok='1'; $('geNuevo').textContent='¿Seguro? El viejo deja de valer'; return; }
    $('geNuevo').disabled=true; pintaEnlace({nuevo:true}); };
}
async function pintaInvitaciones(){
  const c=$('giL'); if(!c) return;
  try{
    const r=await api({action:'g_invitaciones'},45000), l=(r.lista||[]);
    if(!l.length){ c.innerHTML='Ninguna invitación por ahora.'; return; }
    const hoy=Date.now();
    c.innerHTML=l.map(x=>{
      const est=x.usada?('usada el '+new Date(x.usada).toLocaleDateString('es-ES')+(x.id?' · '+esc(x.id):''))
        :(x.caduca&&x.caduca<hoy?'caducada':'sin usar · caduca el '+new Date(x.caduca).toLocaleDateString('es-ES'));
      return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line)">'
        +'<span><b>'+esc(x.nombre||'(sin nombre)')+'</b> · '+esc(x.servicio)+'<br><small>'+est+'</small></span>'
        +'<button class="minibtn" data-inv="'+esc(x.h)+'" style="margin:0;flex:0 0 auto">Quitar</button></div>';
    }).join('');
    [...c.querySelectorAll('[data-inv]')].forEach(b=>b.onclick=async()=>{
      b.disabled=true; b.textContent='…';
      try{ await api({action:'g_invita_baja',h:b.dataset.inv},45000); }catch(e){}
      pintaInvitaciones();
    });
  }catch(e){ c.textContent='No he podido leer las invitaciones: '+((e&&e.message)||e)+'.'; }
}
async function compruebaHoja(F){
  const lineas=[]; let ok=true;
  const v=await api({action:'g_valida',perfil:F.id},90000);
  (v.errores||[]).forEach(x=>{ ok=false; lineas.push('✗ '+(x.pestana?x.pestana+' ':'')+(x.celda?x.celda+': ':'')+x.mensaje); });
  (v.avisos||[]).forEach(x=>lineas.push('· '+(x.pestana?x.pestana+': ':'')+x.mensaje));
  if(ok&&F.servicio!=='dieta'){
    const t=await api({action:'todo',perfil:F.id},90000), ps=t.pestanas||[];
    if(!ps.length){ ok=false; lineas.push('✗ No tiene ningún día de entrenamiento'); }
    ps.forEach(x=>{ const k='\u0000chk|'+x.nombre, bien=usaRolls(k,x.filas||[]); delete rollsUsed[k];
      if(!bien){ ok=false; lineas.push('✗ '+x.nombre+': la app no sabe leer esta pestaña'); } });
  }
  return {ok:ok,lineas:lineas};
}
function mzGuardaLocal(){
  try{ const all=JSON.parse(localStorage.getItem(MESOK)||'{}')||{};
    if(MZ&&MZ.b){ const s=MZ.dias.filter(d=>d.sucio); if(s.length) all[mzId()]={hoja:MZ.b.hoja,dias:MZ.dias.map(mzCopia),sel:MZ.sel}; else delete all[mzId()]; }
    localStorage.setItem(MESOK,JSON.stringify(all)); }catch(e){}
}
function mzOlvidaLocal(id){ try{ const all=JSON.parse(localStorage.getItem(MESOK)||'{}')||{}; delete all[id]; localStorage.setItem(MESOK,JSON.stringify(all)); }catch(e){} }
async function mesoAbre(F,modo){
  MZ={F:F,b:null,dias:[],sel:0,bib:(MZ&&MZ.bib)||null,msg:null,confirma:'',modo:modo||''};
  $('sub').textContent=(modo==='editar'?'Editar mesociclo · ':'Mesociclo nuevo · ')+F.nombre;
  $('gBody').innerHTML='<div class="msg">Buscando su borrador…</div>';
  if(!MZ.bib) api({action:'g_biblio'},120000).then(r=>{ if(MZ){ MZ.bib=r.lista||[]; mzDatalist(); } }).catch(()=>{});
  let r;
  try{ r=await api({action:'g_meso_lee',id:F.id},90000); }
  catch(e){ $('gBody').innerHTML='<div class="msg bad">No he podido leer el borrador: '+esc((e&&e.message)||e)+'.</div>'+mzVolverBtn(); mzVolverOn(); return; }
  if(!MZ||MZ.F.id!==F.id) return;
  mzCarga(r);
  pintaMeso();
}
function mzCarga(r){
  MZ.b=r.borrador||null;
  MZ.dias=(r.dias||[]).map(d=>mzCopia(Object.assign({},d,{antes:d.nombre})));
  if(MZ.b){
    try{ const loc=(JSON.parse(localStorage.getItem(MESOK)||'{}')||{})[mzId()];
      if(loc&&loc.hoja===MZ.b.hoja&&loc.dias){
        // lo que quedó sin guardar en este ordenador manda sobre lo del borrador
        const srv={}; MZ.dias.forEach(d=>srv[d.antes]=d);
        MZ.dias=loc.dias.filter(d=>d.sucio||srv[d.antes]).map(d=>d.sucio?mzCopia(d):srv[d.antes]);
        Object.keys(srv).forEach(k=>{ if(!MZ.dias.some(d=>d.antes===k)) MZ.dias.push(srv[k]); });
        MZ.sel=Math.min(loc.sel||0,Math.max(0,MZ.dias.length-1));
        if(MZ.dias.some(d=>d.sucio)) MZ.msg=['ok','He recuperado los cambios sin guardar que dejaste en este ordenador.'];
      }
    }catch(e){}
  } else mzOlvidaLocal(mzId());
  if(MZ.sel>=MZ.dias.length) MZ.sel=0;
}
function mzVolverOn(){ const b=$('mzVolver'); if(b) b.onclick=()=>{ mzGuardaLocal(); const id=mzId(); MZ=null; gestFicha=id; gestUsuarios(false); }; }
function mzDatalist(){
  let dl=$('mzBib'); if(!dl){ dl=document.createElement('datalist'); dl.id='mzBib'; document.body.appendChild(dl); }
  dl.innerHTML=((MZ&&MZ.bib)||[]).map(x=>'<option value="'+esc(x.n)+'">'+esc((x.g?x.g+' · ':'')+(x.l?'con vídeo':'sin vídeo'))+'</option>').join('');
}
function pintaMeso(){
  if(!MZ) return;
  mzDatalist();
  const F=MZ.F, msg=MZ.msg?'<div class="gmsg '+MZ.msg[0]+'" id="mzMsg">'+MZ.msg[1]+'</div>':'';
  if(!MZ.b){
    $('gBody').innerHTML='<div class="gu"><div class="card"><div class="lab">Mesociclo nuevo de '+esc(F.nombre)+'</div>'
      +'<div class="gmsg" style="margin:0 0 12px">'+(MZ.modo==='editar'?'Se crea una copia de su hoja en uso, con lo que ya ha registrado. Cambias lo que quieras y lo aplicas con «Aplicar cambios»: los ejercicios que sigan igual conservan sus series; los nuevos o con otro nombre empiezan vacíos. Hasta entonces '+esc(F.nombre)+' sigue con su rutina de ahora.':'Se crea una hoja borrador aparte, con su LEYENDA y su dieta. '+esc(F.nombre)+' sigue con su rutina de ahora hasta que pulses «Activar».')+'</div>'
      +'<div class="gform"><div><label>Empezar</label><select id="mzDesde">'+((F.hoja&&(fichaDe(F.id)||{}).hoja&&(gestP&&gestP.dias&&gestP.dias.length))?(MZ.modo==='editar'?'<option value="editar" selected>Editar el mesociclo en curso (conserva lo registrado)</option><option value="actual">Nuevo, desde su rutina actual</option>':'<option value="actual">Desde su rutina actual</option><option value="editar">Editar el mesociclo en curso (conserva lo registrado)</option>'):'')+'<option value="plantilla">Desde mi plantilla (mis días, sin series)</option><option value="blanco">En blanco</option></select></div>'
      +'<div id="mzMicroBox"><label>Microciclos</label><select id="mzMicro">'+Array.from({length:12},(_,i)=>'<option'+(i+1===6?' selected':'')+'>'+(i+1)+'</option>').join('')+'</select></div>'
      +'<div><button class="go2" id="mzCrea">Crear borrador</button></div></div>'+msg+'</div>'+mzVolverBtn()+'</div>';
    mzVolverOn();
    const mzDs=()=>{ const ed=$('mzDesde').value==='editar'; $('mzMicroBox').classList.toggle('hide',ed); $('mzCrea').textContent=ed?'Abrir la edición':'Crear borrador'; };
    $('mzDesde').onchange=mzDs; mzDs();
    $('mzCrea').onclick=async()=>{
      const b=$('mzCrea'); b.disabled=true; b.textContent='Creando el borrador…';
      try{
        await api({action:'g_meso_nuevo',id:F.id,micro:+$('mzMicro').value,desde:$('mzDesde').value},300000);
        mzCarga(await api({action:'g_meso_lee',id:F.id},120000)); MZ.msg=['ok',MZ.b&&MZ.b.desde==='editar'?'Edición abierta: es una copia de su hoja en uso.':'Borrador creado.'];
      }catch(e){ MZ.msg=['bad','No se ha podido crear: '+esc((e&&e.message)||e)+'.']; }
      pintaMeso();
    };
    return;
  }
  const D=MZ.dias[MZ.sel]||null, url='https://docs.google.com/spreadsheets/d/'+encodeURIComponent(MZ.b.hoja)+'/edit';
  const conf=k=>MZ.confirma===k, ED=MZ.b.desde==='editar', mic0=ED?(MZ.b.micro0||MZ.b.micro):1;
  let h='<div class="mz"><div class="card"><div class="lab">'+(ED?'Editando el mesociclo en curso de '+esc(F.nombre):'Mesociclo nuevo de '+esc(F.nombre)+' · borrador')+'</div>'
    +'<div class="mzbar"><label>Microciclos <select id="mzMicro">'+Array.from({length:12},(_,i)=>i+1).filter(n=>n>=mic0).map(n=>'<option'+(n===MZ.b.micro?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'
    +'<button id="mzChk">Comprobar</button>'
    +'<button class="mzgo" id="mzAct">'+(conf('act')?(ED?'Pulsa otra vez para aplicar':'Pulsa otra vez para activar'):(ED?'Aplicar cambios':'Activar'))+'</button>'
    +'<a class="mzlink" href="'+url+'" target="_blank" rel="noopener">Abrir el borrador</a>'
    +'<span class="mzsep"></span><button id="mzDes" class="'+(conf('des')?'pel':'')+'">'+(conf('des')?'Pulsa otra vez: a la papelera':(ED?'Descartar la edición':'Descartar borrador'))+'</button></div>'
    +msg+'</div>'
    +'<div class="mzdias">'+MZ.dias.map((d,i)=>'<button class="'+(i===MZ.sel?'on':'')+(esDescanso(d.nombre)?' mzrest':'')+'" data-i="'+i+'">'+esc(d.nombre||'(sin nombre)')+(d.sucio?' <i>•</i>':'')+'</button>').join('')
    +'<button data-nuevo="dia">+ Día</button><button data-nuevo="descanso">+ Descanso</button>'+(mzPlOk()?'<button data-plv="dia">+ Día de plantilla</button>':'')+'</div>'
    +(MZ.pl&&MZ.pl.tipo==='dia'?'<div class="card">'+mzPlHtml()+'</div>':'');
  if(D){
    h+='<div class="card"><div class="gform mzcab"><div><label>Pestaña</label><input type="text" id="mzNom" maxlength="60" value="'+esc(D.nombre)+'"></div>'
      +'<div style="grid-column:span 2"><label>Título (fila 1)</label><input type="text" id="mzTit" maxlength="120" value="'+esc(D.titulo)+'" placeholder="DIA 1 · ESPALDA · BÍCEPS"></div>'
      +'<div class="mzac"><button data-mv="-1" title="Mover a la izquierda">◀</button><button data-mv="1" title="Mover a la derecha">▶</button>'
      +'<button data-quita="1" class="'+(conf('quita')?'pel':'')+'">'+(conf('quita')?'¿Seguro?':'Quitar día')+'</button></div></div>';
    if(esDescanso(D.nombre)&&!D.filas.length) h+='<div class="gmsg">Día de descanso. Puede ir vacío o llevar algo suave (abdomen, cardio): añádelo abajo.</div>';
    D.filas.forEach((f,i)=>{
      const mv='<span class="mzac"><button data-up="'+i+'" title="Subir">↑</button><button data-dn="'+i+'" title="Bajar">↓</button><button data-del="'+i+'" title="Quitar">✕</button></span>';
      if(f.t==='g'){ h+='<div class="mzg"><input type="text" data-g="'+i+'" maxlength="200" value="'+esc(f.txt)+'" placeholder="BLOQUE · por ejemplo DORSAL — nota para todo el bloque">'+mv+'</div>'; return; }
      const bb=mzBibDe(f.ej), guardable=f.ej.trim()&&(!bb||(f.link&&bb.l!==f.link));
      h+='<div class="mze"><div class="mzer"><input type="text" class="mzn" data-ej="'+i+'" list="mzBib" maxlength="120" value="'+esc(f.ej)+'" placeholder="Ejercicio (empieza a escribir para buscar)">'
        +'<input type="url" class="mzl" data-ln="'+i+'" maxlength="500" value="'+esc(f.link)+'" placeholder="Enlace al vídeo (opcional)">'
        +(f.link&&/^https?:\/\//i.test(f.link)?'<a class="mzlink" href="'+esc(f.link)+'" target="_blank" rel="noopener">ver</a>':'')
        +(guardable?'<button data-bib="'+i+'" title="Guardar en la biblioteca">★ Biblioteca</button>':'')+(mzPlOk()&&f.ej.trim()?'<button data-plg="'+i+'" title="Guardar ejercicio con sus series como plantilla">☆ Plantilla</button>':'')+mv+'</div>'
        +'<table class="mzt"><thead><tr><th>#</th><th>Config</th><th>Reps</th><th>RIR</th><th>Descanso</th><th>Notas / técnica</th><th></th></tr></thead><tbody>'
        +f.series.map((s,j)=>'<tr><td>'+(j+1)+'</td>'+['cfg','reps','rir','desc','notas'].map(k=>'<td><input type="text" data-s="'+i+'|'+j+'|'+k+'" value="'+esc(s[k])+'" maxlength="'+(k==='notas'?500:k==='cfg'?60:20)+'"'
          +'></td>').join('')
          +'<td><button data-sdel="'+i+'|'+j+'" title="Quitar serie">✕</button></td></tr>').join('')
        +'</tbody></table><div class="mzac"><button data-sadd="'+i+'">+ Serie</button></div></div>';
    });
    h+='<div class="mzac mzadd"><button data-add="g">+ Bloque</button><button data-add="e">+ Ejercicio</button>'
      +(mzPlOk()?'<button data-plv="ejercicio">+ Ejercicio de plantilla</button><button data-plgd="1">☆ Guardar día como plantilla</button>':'')+'</div>'
      +(MZ.pl&&MZ.pl.tipo==='ejercicio'?mzPlHtml():'')
      +'<div class="gform" style="margin-top:12px"><div><button class="go2" id="mzSave">'+(D.sucio||!D.antes?'Guardar día':'Guardado')+'</button></div></div>'
      +'<div class="gmsg" id="mzDmsg"></div></div>';
  } else h+='<div class="card"><div class="gmsg">El borrador no tiene días todavía. Pulsa «+ Día».</div></div>';
  h+=mzVolverBtn()+'<div class="gley">Cada día se guarda entero en el borrador. Reps, RIR o descanso: cada serie necesita al menos uno. '
    +'Lo que no has guardado se queda en este ordenador. '+(MZ.b.desde==='editar'
      ?'«Aplicar cambios» recoge lo que haya registrado hasta ese momento: cada ejercicio que siga con el mismo nombre conserva sus series (si cambias un nombre, ese empieza vacío). Lo de los ejercicios quitados queda en la hoja de archivo. Se pueden añadir microciclos, no quitarlos.'
      :'«Activar» copia la LEYENDA y la dieta que tenga en ese momento, cambia su ficha a la hoja nueva y deja la antigua de archivo.')+'</div></div>';
  $('gBody').innerHTML=h;
  mzVolverOn(); mzEventos();
}
function mzSucio(){ const D=MZ.dias[MZ.sel]; if(!D) return; if(!D.sucio){ D.sucio=true; const b=$('mzSave'); if(b) b.textContent='Guardar día';
  const c=document.querySelector('.mzdias button.on'); if(c&&!c.querySelector('i')) c.insertAdjacentHTML('beforeend',' <i>•</i>'); } mzGuardaLocal(); }
function mzEventos(){
  const B=$('gBody'), D=MZ.dias[MZ.sel], Q=s=>[...B.querySelectorAll(s)];
  const re=()=>{ MZ.confirma=''; pintaMeso(); };
  Q('.mzdias [data-i]').forEach(b=>b.onclick=()=>{ MZ.sel=+b.dataset.i; MZ.msg=null; re(); });
  Q('.mzdias [data-nuevo]').forEach(b=>b.onclick=()=>{
    const rest=b.dataset.nuevo==='descanso', base=rest?'DESCANSO ':'DIA ';
    let k=1; while(MZ.dias.some(d=>d.nombre.toUpperCase()===base+k)) k++;
    MZ.dias.push({nombre:base+k,antes:'',titulo:rest?'DESCANSO':'',sucio:true,filas:rest?[]:[{t:'e',ej:'',link:'',series:[mzSerie({desc:'2 min'})]}]});
    MZ.sel=MZ.dias.length-1; MZ.msg=null; mzGuardaLocal(); re(); });
  const mm=$('mzMicro'); if(mm) mm.onchange=async()=>{
    const n=+mm.value; mm.disabled=true; MZ.msg=['ok','Rehaciendo los días con '+n+' microciclos…']; pintaMeso();
    try{ const r=await api({action:'g_meso_micro',id:mzId(),micro:n},300000); MZ.b=r.borrador; MZ.msg=['ok','Ahora lleva '+MZ.b.micro+' microciclos.']; }
    catch(e){ MZ.msg=['bad','No se ha podido cambiar: '+esc((e&&e.message)||e)+'.']; }
    pintaMeso(); };
  if($('mzChk')) $('mzChk').onclick=async()=>{ const b=$('mzChk'); b.disabled=true; b.textContent='Comprobando…'; MZ.msg=await mzComprueba(); re(); };
  if($('mzAct')) $('mzAct').onclick=async()=>{
    if(MZ.dias.some(d=>d.sucio)){ MZ.msg=['bad','Antes guarda los días con cambios (los marcados con •).']; re(); return; }
    if(MZ.confirma!=='act'){ MZ.confirma='act'; pintaMeso(); return; }
    const b=$('mzAct'); b.disabled=true; b.textContent='Activando…';
    try{
      const r=await api({action:'g_meso_activa',id:mzId()},300000);
      const id=mzId(), nom=MZ.F.nombre; mzOlvidaLocal(id); MZ=null;
      gestUmsg=['ok',(r.editado?'<b>Cambios aplicados</b> al mesociclo de '+esc(nom)+(r.conservadas!=null?' ('+r.conservadas+' series registradas conservadas)':'')+'.':'<b>Mesociclo nuevo activado</b> para '+esc(nom)+'.')+' Su app lo verá al abrirla. La hoja anterior queda de archivo. '
        +'<a href="https://docs.google.com/spreadsheets/d/'+encodeURIComponent(r.hoja)+'/edit" target="_blank" rel="noopener" style="color:var(--acc)">Abrir su hoja nueva</a>'];
      gestFicha=id; delete gestLey[id]; await gestRefresca(); await gestTrasCambio('personas'); return;
    }catch(e){
      const val=e&&e.datos&&e.datos.validacion;
      MZ.msg=['bad',val?'<b>No se activa</b>: el borrador tiene errores.<br>'+(val.errores||[]).slice(0,10).map(x=>esc((x.pestana?x.pestana+' ':'')+(x.celda?x.celda+': ':'')+x.mensaje)).join('<br>')
        :'No se ha podido activar: '+esc((e&&e.message)||e)+'.'];
    }
    re(); };
  if($('mzDes')) $('mzDes').onclick=async()=>{
    if(MZ.confirma!=='des'){ MZ.confirma='des'; pintaMeso(); return; }
    try{ const r=await api({action:'g_meso_descarta',id:mzId(),seguro:'DESCARTAR'},60000); mzOlvidaLocal(mzId()); MZ.b=null; MZ.dias=[];
      MZ.msg=['ok',r.papelera===false?'Borrador descartado. No he podido mandarlo a la papelera: lo he renombrado «DESCARTADO · …» para que lo borres tú en Drive.':'Borrador descartado: está en la papelera de tu Drive.']; }
    catch(e){ MZ.msg=['bad','No se ha podido descartar: '+esc((e&&e.message)||e)+'.']; }
    re(); };
  mzPlEventos(B,D);
  if(!D) return;
  $('mzNom').oninput=e=>{ D.nombre=e.target.value; mzSucio(); };
  $('mzNom').onchange=()=>re();
  $('mzTit').oninput=e=>{ D.titulo=e.target.value; mzSucio(); };
  Q('[data-mv]').forEach(b=>b.onclick=async()=>{
    const j=MZ.sel+(+b.dataset.mv); if(j<0||j>=MZ.dias.length) return;
    const x=MZ.dias.splice(MZ.sel,1)[0]; MZ.dias.splice(j,0,x); MZ.sel=j; mzGuardaLocal(); re();
    await mzOrden(); });
  Q('[data-quita]').forEach(b=>b.onclick=async()=>{
    if(MZ.confirma!=='quita'){ MZ.confirma='quita'; pintaMeso(); return; }
    try{ if(D.antes) await api({action:'g_meso_quita',id:mzId(),nombre:D.antes},60000);
      MZ.dias.splice(MZ.sel,1); MZ.sel=Math.max(0,MZ.sel-1); MZ.msg=['ok','Día quitado.']; mzGuardaLocal(); }
    catch(e){ MZ.msg=['bad','No se ha podido quitar: '+esc((e&&e.message)||e)+'.']; }
    re(); });
  Q('[data-g]').forEach(x=>x.oninput=()=>{ D.filas[+x.dataset.g].txt=x.value; mzSucio(); });
  Q('[data-ej]').forEach(x=>{
    x.oninput=()=>{ const f=D.filas[+x.dataset.ej]; f.ej=x.value; mzSucio(); };
    x.onchange=()=>{ const f=D.filas[+x.dataset.ej], bb=mzBibDe(f.ej); if(bb){ f.ej=bb.n; if(!f.link&&bb.l) f.link=bb.l; } mzSucio(); re(); };
  });
  Q('[data-ln]').forEach(x=>{ x.oninput=()=>{ D.filas[+x.dataset.ln].link=x.value.trim(); mzSucio(); }; x.onchange=()=>re(); });
  Q('[data-s]').forEach(x=>x.oninput=()=>{ const p=x.dataset.s.split('|'); D.filas[+p[0]].series[+p[1]][p[2]]=x.value; mzSucio(); });
  Q('[data-sadd]').forEach(b=>b.onclick=()=>{ const f=D.filas[+b.dataset.sadd], u=f.series[f.series.length-1]; f.series.push(mzSerie(u?Object.assign({},u,{notas:''}):{desc:'2 min'})); mzSucio(); re(); });
  Q('[data-sdel]').forEach(b=>b.onclick=()=>{ const p=b.dataset.sdel.split('|'), f=D.filas[+p[0]]; f.series.splice(+p[1],1); if(!f.series.length) D.filas.splice(+p[0],1); mzSucio(); re(); });
  const mueve=(i,k)=>{ const j=i+k; if(j<0||j>=D.filas.length) return; const x=D.filas.splice(i,1)[0]; D.filas.splice(j,0,x); mzSucio(); re(); };
  Q('[data-up]').forEach(b=>b.onclick=()=>mueve(+b.dataset.up,-1));
  Q('[data-dn]').forEach(b=>b.onclick=()=>mueve(+b.dataset.dn,1));
  Q('[data-del]').forEach(b=>b.onclick=()=>{ D.filas.splice(+b.dataset.del,1); mzSucio(); re(); });
  Q('[data-add]').forEach(b=>b.onclick=()=>{ D.filas.push(b.dataset.add==='g'?{t:'g',txt:''}:{t:'e',ej:'',link:'',series:[mzSerie({desc:'2 min'})]}); mzSucio(); re();
    const ins=B.querySelectorAll(b.dataset.add==='g'?'[data-g]':'[data-ej]'); if(ins.length) ins[ins.length-1].focus(); });
  Q('[data-bib]').forEach(b=>b.onclick=async()=>{
    const f=D.filas[+b.dataset.bib]; let g=''; for(let k=+b.dataset.bib;k>=0;k--) if(D.filas[k].t==='g'){ g=D.filas[k].txt.split(/\s+[—–-]\s+/)[0]; break; }
    b.disabled=true;
    try{ await api({action:'g_biblio_pon',nombre:f.ej.trim(),enlace:f.link,grupo:g},60000);
      const bb=mzBibDe(f.ej); if(bb){ bb.l=f.link||bb.l; } else (MZ.bib=MZ.bib||[]).push({n:f.ej.trim(),l:f.link,g:g,de:['biblioteca']});
      MZ.msg=['ok','«'+esc(f.ej.trim())+'» guardado en la biblioteca.']; }
    catch(e){ MZ.msg=['bad','No se ha podido guardar en la biblioteca: '+esc((e&&e.message)||e)+'.']; }
    re(); });
  $('mzSave').onclick=()=>mzGuardaDia();
}
function mzPlHtml(){
  const P=MZ.pl, esD=P.tipo==='dia';
  if(P.cargando) return '<div class="mzpl"><div class="msg"><span class="spin"></span> Leyendo plantillas…</div></div>';
  const q=sinTilde(P.q||'').trim(), l=(P.lista||[]).map((x,i)=>({x,i})).filter(o=>!q||sinTilde(o.x.nombre).includes(q));
  const res=o=>{ const d=o.x.datos||{};
    const det=esD?((d.filas||[]).filter(f=>f.t==='e').length+' ejercicios'):((d.series||[]).length+' series'+((d.series||[])[0]?' · '+[d.series[0].reps,d.series[0].rir?'RIR '+d.series[0].rir:'',d.series[0].desc].filter(Boolean).join(' · '):''));
    return '<div class="mzplr"><button class="mzplu" data-plu="'+o.i+'">'+esc(o.x.nombre)+' <small>· '+esc(det)+'</small></button><button data-plx="'+o.i+'" class="'+(MZ.confirma==='plx'+o.i?'pel':'')+'" title="Borrar plantilla">'+(MZ.confirma==='plx'+o.i?'¿Borrar?':'✕')+'</button></div>'; };
  return '<div class="mzpl"><div class="mzplh"><b>'+(esD?'Días de plantilla':'Ejercicios de plantilla')+'</b><input type="text" id="mzPlQ" placeholder="Buscar" value="'+esc(P.q||'')+'"><button data-plc="1">Cerrar</button></div>'
    +(l.length?l.map(res).join(''):'<div class="gley">'+(P.lista&&P.lista.length?'Nada con ese nombre.':(esD?'Aún no hay días guardados: pulsa «☆ Guardar día como plantilla» en un día.':'Aún no hay ejercicios guardados: pulsa «☆ Plantilla» en un ejercicio.'))+'</div>')+'</div>';
}
function mzPlEventos(B,D){
  const Q=s=>[...B.querySelectorAll(s)], re=()=>{ MZ.confirma=''; pintaMeso(); }, T=window.TRACKER_SB;
  Q('[data-plv]').forEach(b=>b.onclick=async()=>{
    const tipo=b.dataset.plv; if(MZ.pl&&MZ.pl.tipo===tipo){ MZ.pl=null; re(); return; }
    MZ.pl={tipo,cargando:true,q:''}; re();
    try{ const l=await T.rutinaPl.lista(tipo); if(MZ&&MZ.pl&&MZ.pl.tipo===tipo){ MZ.pl.lista=l; MZ.pl.cargando=false; } }
    catch(e){ MZ.pl=null; MZ.msg=['bad','No he podido leer las plantillas: '+esc((e&&e.message)||e)+'.']; }
    re(); });
  Q('[data-plc]').forEach(b=>b.onclick=()=>{ MZ.pl=null; re(); });
  const qi=$('mzPlQ'); if(qi){ qi.oninput=()=>{ MZ.pl.q=qi.value; const pos=qi.selectionStart; pintaMeso(); const n=$('mzPlQ'); if(n){ n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} } }; }
  Q('[data-plu]').forEach(b=>b.onclick=()=>{
    const x=MZ.pl.lista[+b.dataset.plu], d=x.datos||{};
    if(MZ.pl.tipo==='ejercicio'){ if(!D) return; D.filas.push(mzEjCopia(d)); MZ.pl=null; mzSucio(); MZ.msg=['ok','Añadido «'+esc(x.nombre)+'» al final del día: muévelo con ↑ si hace falta.']; re(); return; }
    let base=String(x.nombre).toUpperCase().replace(/[\[\]\*\?\/\\:]/g,' ').trim().slice(0,50)||'DIA', nom=base, k=2;
    while(MZ.dias.some(dd=>String(dd.nombre||'').toUpperCase()===nom)) nom=base+' '+(k++);
    MZ.dias.push({nombre:nom,antes:'',titulo:String(d.titulo||x.nombre),sucio:true,filas:mzFilasCopia(d.filas)});
    MZ.sel=MZ.dias.length-1; MZ.pl=null; MZ.msg=['ok','Día «'+esc(nom)+'» creado desde la plantilla. Revísalo y pulsa «Guardar día».']; mzGuardaLocal(); re(); });
  Q('[data-plx]').forEach(b=>b.onclick=async()=>{
    const i=+b.dataset.plx; if(MZ.confirma!=='plx'+i){ MZ.confirma='plx'+i; pintaMeso(); return; }
    try{ await T.rutinaPl.quita(MZ.pl.lista[i].id); MZ.pl.lista.splice(i,1); }catch(e){ MZ.msg=['bad','No se ha podido borrar: '+esc((e&&e.message)||e)+'.']; }
    re(); });
  Q('[data-plg]').forEach(b=>b.onclick=async()=>{
    const f=D.filas[+b.dataset.plg]; b.disabled=true;
    try{ await T.rutinaPl.pon('ejercicio',f.ej.trim(),{ej:f.ej.trim(),link:f.link||'',series:f.series.map(mzSerie)}); if(MZ.pl&&MZ.pl.tipo==='ejercicio') MZ.pl=null;
      MZ.msg=['ok','«'+esc(f.ej.trim())+'» guardado como plantilla con sus '+f.series.length+' series.']; }
    catch(e){ MZ.msg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)+'.']; }
    re(); });
  Q('[data-plgd]').forEach(b=>b.onclick=async()=>{
    if(!D) return; b.disabled=true; const nom=(D.titulo||D.nombre||'').trim()||'Día';
    try{ await T.rutinaPl.pon('dia',nom,{titulo:D.titulo||'',filas:mzFilasCopia(D.filas)}); if(MZ.pl&&MZ.pl.tipo==='dia') MZ.pl=null;
      MZ.msg=['ok','Día guardado como plantilla: «'+esc(nom)+'».']; }
    catch(e){ MZ.msg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)+'.']; }
    re(); });
}
function mzErrores(D){
  const er=[], n=String(D.nombre||'').trim();
  if(!n) er.push('Falta el nombre de la pestaña.');
  else if(NODAY.test(n)||/^_/.test(n)) er.push('«'+n+'» no vale como nombre de día.');
  if(MZ.dias.some(d=>d!==D&&String(d.nombre||'').trim().toUpperCase()===n.toUpperCase())) er.push('Ya hay otro día que se llama «'+n+'».');
  const ejs=D.filas.filter(f=>f.t==='e');
  if(!ejs.length&&!esDescanso(n)) er.push('El día no tiene ejercicios.');
  ejs.forEach((f,i)=>{ const nm=f.ej.trim()||('ejercicio '+(i+1));
    if(!f.ej.trim()) er.push('Hay un ejercicio sin nombre.');
    if(f.link.trim()&&!/^https?:\/\/\S+$/i.test(f.link.trim())) er.push(nm+': el enlace debe empezar por https://');
    if(!f.series.length) er.push(nm+': no tiene series.');
    f.series.forEach((s,j)=>{ if(!s.reps.trim()&&!s.rir.trim()&&!s.desc.trim()) er.push(nm+' · serie '+(j+1)+': pon reps, RIR o descanso.'); }); });
  return er;
}
async function mzGuardaDia(){
  const D=MZ.dias[MZ.sel], m=$('mzDmsg'); if(!D) return;
  const er=mzErrores(D);
  if(er.length){ m.className='gmsg bad'; m.innerHTML=er.slice(0,8).map(esc).join('<br>'); return; }
  const b=$('mzSave'); b.disabled=true; b.textContent='Guardando…';
  const dia={nombre:D.nombre.trim(),titulo:D.titulo.trim(),filas:D.filas.filter(f=>f.t==='e'||f.txt.trim())};
  try{
    const r=await api({action:'g_meso_dia',id:mzId(),antes:D.antes||undefined,dia:dia},180000);
    const nuevo=!D.antes;
    Object.assign(D,mzCopia(Object.assign({},r.dia,{antes:r.dia.nombre})),{sucio:false});
    mzGuardaLocal(); MZ.msg=['ok','«'+esc(D.nombre)+'» guardado.']; MZ.confirma='';
    if(nuevo) await mzOrden(true);
  }catch(e){ MZ.msg=['bad','No se ha podido guardar «'+esc(D.nombre)+'»: '+esc((e&&e.message)||e)+'.']; }
  pintaMeso();
}
async function mzOrden(silencio){
  const orden=MZ.dias.filter(d=>d.antes).map(d=>d.antes);
  if(orden.length<2) return;
  try{ await api({action:'g_meso_orden',id:mzId(),orden:orden},60000); }
  catch(e){ if(!silencio){ MZ.msg=['bad','No he podido cambiar el orden en el borrador: '+esc((e&&e.message)||e)+'.']; pintaMeso(); } }
}
async function mzComprueba(){
  const lineas=[]; let ok=true;
  if(MZ.dias.some(d=>d.sucio)) lineas.push('· Hay días sin guardar: no cuentan hasta que los guardes.');
  try{
    const v=await api({action:'g_meso_valida',id:mzId()},90000);
    (v.errores||[]).forEach(x=>{ ok=false; lineas.push('✗ '+(x.pestana?x.pestana+' ':'')+(x.celda?x.celda+': ':'')+x.mensaje); });
    (v.avisos||[]).forEach(x=>lineas.push('· '+(x.pestana?x.pestana+': ':'')+x.mensaje));
  }catch(e){ return ['bad','No se ha podido comprobar: '+esc((e&&e.message)||e)+'.']; }
  if(!MZ.dias.some(d=>esDescanso(d.nombre))) lineas.push('· Sin días de descanso: la app colocará los descansos con la línea «Split» de la LEYENDA.');
  return [ok?'ok':'bad',(ok?'<b>El borrador está bien</b>: se puede activar.':'<b>El borrador tiene problemas</b>:')+(lineas.length?'<br>'+lineas.map(esc).join('<br>'):'')];
}
function dzDesdeFilas(rows){
  const o={bloques:[],kcal:[],sup:'',mensual:'',otros:[]}; let act=null;
  (rows||[]).forEach(r=>{
    const n=String(r[0]||'').trim(), c=String(r[1]||'').trim(), t=String(r[2]||'').trim(), d=String(r[3]||'').trim();
    if(!n&&!t) return;
    const nl=n.toLowerCase();
    if(nl==='@kcal'){ const v=t.split(';').map(x=>x.trim()); o.kcal.push({al:c,k:v[0]||'',hc:v[1]||'',p:v[2]||'',g:v[3]||'',u:d||'100 g'}); return; }
    if(nl==='@sup'){ o.sup=o.sup?o.sup+'; '+t:t; return; }
    if(nl==='@mensual'){ o.mensual=o.mensual?o.mensual+'; '+t:t; return; }
    if(n.charAt(0)==='@'){ o.otros.push([n,c,t,d]); return; }
    if(!act||act.n!==n){ act={n:n,c:c,l:[]}; o.bloques.push(act); }
    const alt=alternativas(t);
    act.l.push({d:d.toLowerCase(),t:alt?'':t,alts:alt?alt.map(a=>({e:a.e,t:a.t,raw:a.e===a.t})):null});
  });
  return o;
}
function dzAFilas(o){
  const out=[];
  o.bloques.forEach(b=>{ const n=b.n.trim(); if(!n) return;
    b.l.forEach(x=>{
      const t=x.alts?x.alts.filter(a=>a.t.trim()).map(a=>(a.raw&&a.e===a.t)||!a.e.trim()?a.t.trim():a.e.trim()+' = '+a.t.trim()).join(' | '):x.t.trim();
      if(t) out.push([n,b.c.trim(),t,x.d||'']);
    }); });
  o.kcal.forEach(k=>{ if(k.al.trim()&&String(k.k).trim()!=='') out.push(['@kcal',k.al.trim(),[k.k,k.hc,k.p,k.g].map(v=>String(v).trim()||'0').join('; '),k.u||'100 g']); });
  if(o.sup.trim()) out.push(['@sup','',o.sup.trim(),'']);
  if(o.mensual.trim()) out.push(['@mensual','',o.mensual.trim(),'']);
  o.otros.forEach(r=>out.push(r.slice()));
  return out;
}
function dzGuardaLocal(){
  try{ const all=JSON.parse(localStorage.getItem(DIETAEK)||'{}')||{};
    if(DZ&&DZ.sucio) all[DZ.F.id]={base:DZ.base,o:DZ.o}; else if(DZ) delete all[DZ.F.id];
    localStorage.setItem(DIETAEK,JSON.stringify(all)); }catch(e){}
}
function dnPieComida(c,ci){
  const t=dnTotComida(c,'entreno'), ob=dnObjComida(c,DN.obj.entreno);
  const fila=(cl,et,html)=>'<div class="dnl dnpf '+cl+'"><span></span><span></span><span class="dnpet">'+et+'</span><span></span>'+html+'<span></span></div>';
  let h='<div class="dnpie" id="dnPie'+ci+'">'+fila('suma','Suma de la comida',dnMacHtml(t));
  if(ob){
    // El pautado de cada comida se puede escribir a mano, en kcal o en gramos:
    // por detrás se guarda como % del día, que es lo que vive en la base.
    const inp=(k,v,cl)=>'<span class="dnoi '+cl+'"><input type="text" inputmode="decimal" maxlength="6"'
      +' data-dno="'+ci+'|'+k+'" value="'+(k==='k'?String(Math.round(v)):String(dnR1(v)).replace('.',','))+'"></span>';
    h+=fila('obj','Pautado <small>manda esto</small>','<span class="dnm dnoe">'+inp('k',ob.k,'kc')+inp('p',ob.p,'mp')
      +inp('hc',ob.hc,'mh')+inp('g',ob.g,'mg')+'</span>');
    const d=(v,ob2,ex,dec)=>{ const x=v-ob2, cl=Math.abs(x)<(ex||1)?'fok':(x>0?'fpasa':'ffalta');
      return '<span class="'+cl+'">'+(Math.abs(x)<(ex||1)?'±0':(x>0?'+':'−')+n1(Math.abs(x),dec))+'</span>'; };
    h+=fila('dif','Diferencia','<span class="dnm">'+d(t.k,ob.k,10,0)+d(t.p,ob.p,1,1)+d(t.hc,ob.hc,1,1)+d(t.g,ob.g,1,1)+'</span>')
      // C1: las tres acciones en un solo menú por comida
      +'<div class="dnpb"><span class="dnmenu dnder"><button data-menu="pie'+ci+'"'+(DN.menu==='pie'+ci?' class="on"':'')+'>Ajustar cantidades ▾</button>'
      +(DN.menu==='pie'+ci?'<div class="dnmenuc">'
      +'<button data-dnaju="'+ci+'" title="Cambia las cantidades de los alimentos hasta que la comida sume lo pautado">Ajustar a lo pautado</button>'
      +'<button data-dnpau="'+ci+'" title="Al revés: deja pautado lo que ahora mismo suman los alimentos de esta comida">Pautar lo que suma</button>'
      +'<button data-dnred="'+ci+'" title="Deja las cantidades en números cómodos de pesar: de 5 en 5, y medias unidades">Redondear cantidades</button>'
      +'</div>':'')+'</span></div>';
  } else h+=fila('obj','Pautado','<span class="dnm dnsinobj">pon su objetivo en la Ficha</span>');
  return h+'</div>';
}
function dnRedondeaComida(c){
  let n=0;
  (c.lineas||[]).forEach(l=>(l.alts||[]).forEach(a=>{
    if(!a.alim) return;
    const v=parseFloat(String(a.cant==null?'':a.cant).replace(',','.'));
    if(isNaN(v)||v<=0) return;
    const r=dnRedondea(v,a.alim);
    if(r>0&&Math.abs(r-v)>1e-9){ a.cant=r; a.cantAuto=false; n++; }
  }));
  return n;
}
function dnPctIni(cs){ const sin=cs.some(c=>!c.pct||DNM.some(m=>c.pct[m]==null||isNaN(c.pct[m])));
  if(sin) cs.forEach(c=>{ c.pct={p:100/cs.length,hc:100/cs.length,g:100/cs.length}; }); }
function dnPctNueva(cs,nueva){
  DNM.forEach(m=>{ const libres=cs.filter(c=>!c.bloq).length, fijo=cs.filter(c=>c.bloq).reduce((t,c)=>t+(c.pct[m]||0),0);
    nueva.pct[m]=libres?Math.max(0,100-fijo)/libres:0; dnRellena(cs,m,nueva); });
}
function dnPctPon(cs,i,m,v){
  const c=cs[i];
  c.pct[m]=Math.max(0,v);
  dnRellena(cs,m,c);
}
function dnPctPeri(cs,antes,despues){
  const lib=cs.filter(c=>!c.bloq), fijo=cs.filter(c=>c.bloq).reduce((t,c)=>t+(c.pct.hc||0),0);
  const w=c=>(c===cs[antes]||c===cs[despues])?2:1, W=lib.reduce((t,c)=>t+w(c),0);
  lib.forEach(c=>{ c.pct.hc=Math.max(0,100-fijo)*w(c)/W; });
}
function dnEquiv(orig,alim){
  const m=dnMac(orig); if(!m||!alim) return null;
  const c=[['p',m.p*4,alim.prot],['hc',m.hc*4,alim.hc],['g',m.g*9,alim.grasa]].sort((a,b)=>b[1]-a[1])[0];
  if(!(c[1]>0)||!(c[2]>0)) return null;
  const gramos=m[c[0]], ud=alim.por==='unidad'||alim.por==='ración';
  const q=ud?gramos/c[2]:gramos/c[2]*100;
  const r=ud?Math.max(0.5,Math.round(q*2)/2):Math.max(5,Math.round(q/5)*5);
  return {cant:r,macro:c[0]};
}
function dnAjustePlan(d,dia,texto,macros){
  const t=String(texto||'').trim().replace(',','.'), n=parseFloat(t);
  if(isNaN(n)) return {error:'Escribe unas kcal (2400) o una diferencia (-150).'};
  const antes=dnTotDia(d,dia), obj=/^[+-]/.test(t)?antes.k+n:n, delta=obj-antes.k;
  macros=(macros&&macros.length)?macros:['hc','g'];
  const cand=[]; let kc=0, otros=false;
  d.comidas.forEach((c,ci)=>c.lineas.forEach((l,li)=>{ if(l.dia!=='ambos'&&l.dia!==dia) return;
    const a0=l.alts[0], m=dnMac(a0); if(!m||!a0.alim||a0.alim.por==='ración'||!(m.k>0)) return;
    if(macros.indexOf(dnPrincipal(m))<0) return;
    cand.push({ci,li,l}); kc+=m.k; if(l.dia==='ambos') otros=true; }));
  if(!cand.length||!(kc>0)) return {error:'No hay líneas que puedan absorber el cambio con esos macros.'};
  const f=(kc+delta)/kc;
  if(!(f>0.1)) return {error:'El cambio es demasiado grande para esas líneas: habría que dejarlas casi a cero.'};
  const lineas=[]; cand.forEach(x=>x.l.alts.forEach((a,ai)=>{ if(!a.alim||a.alim.por==='ración'||!(dnNum(a.cant)>0)) return;
    const des=dnRedondea(dnNum(a.cant)*f,a.alim);
    lineas.push({ci:x.ci,li:x.li,ai:ai,comida:d.comidas[x.ci].nombre,nombre:a.alim.nombre,ud:dnUd(a.alim),antes:dnNum(a.cant),despues:des}); }));
  const copia=JSON.parse(JSON.stringify(d)); lineas.forEach(x=>{ copia.comidas[x.ci].lineas[x.li].alts[x.ai].cant=x.despues; });
  return {dia,objetivo:obj,factor:f,lineas,antes,despues:dnTotDia(copia,dia),tocaElOtro:otros};
}
function dnAjusteAplica(d,plan){ plan.lineas.forEach(x=>{ d.comidas[x.ci].lineas[x.li].alts[x.ai].cant=x.despues; }); }
function dnLineasClave(d){
  const out={};
  (d.comidas||[]).forEach(c=>(c.lineas||[]).forEach(l=>{ const a0=l.alts[0]; if(!a0||!a0.alim) return;
    const k=(c.nombre||'').trim().toLowerCase()+'|'+l.dia+'|'+a0.alim.id;
    out[k]={comida:c.nombre,dia:l.dia,nombre:a0.alim.nombre,cant:dnNum(a0.cant),ud:dnUd(a0.alim),
      alts:l.alts.slice(1).filter(a=>a.alim).map(a=>a.alim.nombre+' '+n1(dnNum(a.cant),1)+' '+dnUd(a.alim)).join(' · ')}; }));
  return out;
}
function dnCompara(A,B){
  const a=dnLineasClave(A), b=dnLineasClave(B), cam=[];
  Object.keys(b).forEach(k=>{ const x=a[k], y=b[k];
    if(!x) cam.push({tipo:'añadida',l:y});
    else{ if(Math.abs(x.cant-y.cant)>1e-9) cam.push({tipo:'cantidad',l:y,de:x.cant});
      if(x.alts!==y.alts) cam.push({tipo:'alternativas',l:y,de:x.alts}); } });
  Object.keys(a).forEach(k=>{ if(!b[k]) cam.push({tipo:'quitada',l:a[k]}); });
  return { tot:{entreno:[dnTotDia(A,'entreno'),dnTotDia(B,'entreno')],descanso:[dnTotDia(A,'descanso'),dnTotDia(B,'descanso')]}, cambios:cam };
}
function dnVersHtml(){
  const V=DN.vers; if(!V) return '';
  if(V.cargando) return '<div class="dnaj">Leyendo versiones…</div>';
  if(!V.lista.length) return '<div class="dnaj">Todavía no hay versiones guardadas. <button id="vNo">Cerrar</button></div>';
  const op=sel=>V.lista.map((v,i)=>'<option value="'+i+'"'+(i===sel?' selected':'')+'>'+dnFecha(v)+(v.id===V.vig?' (vigente)':'')+'</option>').join('');
  let h='<div class="dnaj"><div class="dnajf"><b>Versiones</b><span style="color:var(--dim)">'+V.lista.length+' guardadas</span><button id="vNo">Cerrar</button></div>'
    +'<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'
    +V.lista.map((v,i)=>{ const e=dnTotDia(v,'entreno'), d=dnTotDia(v,'descanso');
      return '<tr><td>'+dnFecha(v)+(v.id===V.vig?' <b style="color:var(--acc)">· vigente</b>':'')+'<br><small>'+v.comidas.length+' comidas · entreno <span class="kc">'+n1(e.k)+'</span> · descanso <span class="kc">'+n1(d.k)+'</span> kcal</small></td>'
        +'<td style="text-align:right">'+(v.id===V.vig?'':'<button data-vres="'+i+'">Restaurar</button>')+'</td></tr>'; }).join('')+'</table>';
  if(V.lista.length>1){
    h+='<div class="dnajf" style="margin-top:10px"><b>Comparar</b><select id="vA">'+op(V.a)+'</select> con <select id="vB">'+op(V.b)+'</select></div>';
    const A=V.lista[V.a], B=V.lista[V.b];
    if(A&&B&&V.a!==V.b){ const c=dnCompara(A,B), T=(t,x)=>'<tr><td>'+(t==='entreno'?'Día de entreno':'Día de descanso')+'</td><td>'+dnTotHtml(x[0])+'<br>→ '+dnTotHtml(x[1])+'</td></tr>';
      h+='<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:6px">'+T('entreno',c.tot.entreno)+T('descanso',c.tot.descanso)
        +(c.cambios.length?c.cambios.map(x=>'<tr><td>'+esc(x.l.comida)+' · '+esc(x.l.nombre)+(x.l.dia!=='ambos'?' <small>('+x.l.dia+')</small>':'')+'</td><td>'
          +(x.tipo==='añadida'?'<b style="color:var(--acc)">añadida</b> · '+n1(x.l.cant,1)+' '+x.l.ud
           :x.tipo==='quitada'?'<b style="color:var(--bad)">quitada</b>'
           :x.tipo==='cantidad'?n1(x.de,1)+' → <b>'+n1(x.l.cant,1)+' '+x.l.ud+'</b>'
           :'alternativas: '+esc(x.de||'ninguna')+' → <b>'+esc(x.l.alts||'ninguna')+'</b>')+'</td></tr>').join('')
         :'<tr><td colspan="2">Las líneas son iguales.</td></tr>')+'</table>'; }
  }
  return h+'</div>';
}
function dnPrepara(v){ v.comidas.forEach(c=>{ c.lineas.forEach(l=>l.alts.forEach(a=>{ a.txt=a.alim?a.alim.nombre:''; })); c.bloq=!!c.bloqueada;
  c.pct=(c.obj_prot!=null&&c.obj_hc!=null&&c.obj_grasa!=null)?{p:+c.obj_prot,hc:+c.obj_hc,g:+c.obj_grasa}:null; });
  if(v.comidas.length) dnPctIni(v.comidas); return v; }
function dnEscala(dieta,obj){
  const out=dnCopia(dieta), res={};
  ['entreno','descanso'].forEach(dia=>{ const o=obj&&obj[dia], antes=dnTotDia(out,dia);
    if(!o||!(+o.kcal>0)||!(antes.k>0)){ res[dia]={antes,despues:antes,sin:true}; return; }
    const pl=dnAjustePlan(out,dia,String(+o.kcal));
    if(pl.error){ res[dia]={antes,despues:antes,error:pl.error}; return; }
    dnAjusteAplica(out,pl); res[dia]={antes,despues:dnTotDia(out,dia)}; });
  return {dieta:out,res};
}
function dnEscalaComida(c,kcal){
  const tmp={comidas:[dnCopia(c)]}; if(!(kcal>0)) return tmp.comidas[0];
  const pl=dnAjustePlan(tmp,'entreno',String(kcal)); if(!pl.error) dnAjusteAplica(tmp,pl); return tmp.comidas[0];
}
function dnPlHtml(){
  const P=DN.pl; if(!P) return '';
  const esP=P.tipo==='plantilla';
  if(P.cargando) return '<div class="dnaj">Leyendo…</div>';
  let h='<div class="dnaj"><div class="dnajf"><b>'+(esP?'Plantillas de dieta':'Comidas guardadas')+'</b>'
    +(esP?'<input type="text" id="plNom" placeholder="Nombre para guardar esta dieta" maxlength="60" style="width:240px"><button id="plGuarda">Guardar como plantilla</button>':'')
    +'<button id="plNo">Cerrar</button></div>';
  if(P.prev){ const r=P.prev.res, fila=(t,x)=>'<tr><td>'+(t==='entreno'?'Día de entreno':'Día de descanso')+'</td><td>'+dnTotHtml(x.antes)+'<br>→ '+(x.sin?'sin objetivo en su Ficha: se queda igual':x.error?'<span style="color:var(--bad)">'+esc(x.error)+'</span>':dnTotHtml(x.despues,DN.obj[t]))+'</td></tr>';
    h+='<div style="margin-top:8px"><b>«'+esc(P.prev.nombre)+'» escalada a su objetivo</b><table class="gcq" style="width:100%;border-collapse:collapse;margin-top:4px">'+fila('entreno',r.entreno)+fila('descanso',r.descanso)+'</table>'
      +'<div class="gley" style="margin:4px 2px">Sustituye la dieta que hay ahora en el editor (puedes deshacer con Ctrl+Z, y nada se guarda hasta que pulses «Guardar dieta»).</div>'
      +'<div class="mzbar"><button class="mzgo" id="plAplica">Aplicar</button><button id="plCancela">Cancelar</button></div></div>'; }
  else if(!P.lista.length) h+='<div class="gley" style="margin:8px 2px 0">Todavía no hay '+(esP?'plantillas. Guarda una con el nombre de arriba.':'comidas guardadas. Usa «Guardar comida» en cualquier comida.')+'</div>';
  else h+='<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'+P.lista.map((v,i)=>{ const e=dnTotDia(v,'entreno'), d2=dnTotDia(v,'descanso');
      return '<tr><td><b>'+esc(v.nombre||'(sin nombre)')+'</b><br><small>'+(esP?v.comidas.length+' comidas · entreno <span class="kc">'+n1(e.k)+'</span> · descanso <span class="kc">'+n1(d2.k)+'</span> kcal'
        :(v.comidas[0]?v.comidas[0].lineas.length:0)+' líneas · <span class="kc">'+n1(e.k)+'</span> kcal en entreno')+'</small></td>'
        +'<td style="text-align:right;white-space:nowrap">'+(esP?'<button data-plc="'+i+'">Cargar</button>'
          :'<label style="font-size:12px;color:var(--dim)"><input type="checkbox" data-pesc="'+i+'" checked> escalar a su objetivo</label> <button data-pli="'+i+'">Insertar</button>')
        +' <button data-plx="'+i+'" title="Borrar">✕</button></td></tr>'; }).join('')+'</table>';
  return h+'</div>';
}
function dnChoca(alim,f){
  if(!alim||!f) return '';
  const txt=sinTilde([f.alergias,f.no_come,f.restricciones].filter(Boolean).join(' · '));
  for(const e of (alim.etiquetas||[])){ const t=sinTilde(e);
    if(t==='necesita cocina'){ const c=sinTilde(f.cocina||''); if(/microondas|sin cocina|no tiene cocina|ninguna/.test(c)) return 'necesita cocina'; continue; }
    if(t&&txt.indexOf(t)>=0) return e; }
  const n=sinTilde(alim.nombre).split(/\s+/)[0]; if(n.length>3&&sinTilde(f.no_come||'').split(/[,;.\n]/).some(x=>x.trim()&&n.indexOf(x.trim().split(/\s+/)[0])===0)) return 'no lo come';
  return '';
}
function dnSugeridas(l,cat,f){
  const a0=l.alts[0]; if(!a0||!a0.alim||!a0.alim.grupo||a0.alim.grupo==='otro'||!(dnNum(a0.cant)>0)) return [];
  const ya=l.alts.map(a=>a.alim&&a.alim.id);
  return cat.filter(x=>x.grupo===a0.alim.grupo&&ya.indexOf(x.id)<0&&!dnChoca(x,f))
    .map(x=>({alim:x,eq:dnEquiv(a0,x)})).filter(x=>x.eq).slice(0,4);
}
function dnCompra(d,dias){
  const tot={};
  ['entreno','descanso','alto'].forEach(t=>{ const n=+dias[t]||0; if(!n) return;
    d.comidas.forEach(c=>c.lineas.forEach(l=>{ if(l.dia!=='ambos'&&l.dia!==t) return; const a=l.alts[0]; if(!a||!a.alim) return;
      const k=a.alim.id; (tot[k]=tot[k]||{nombre:a.alim.nombre,ud:dnUd(a.alim),q:0}).q+=dnNum(a.cant)*n; })); });
  return Object.values(tot).sort((x,y)=>x.nombre.localeCompare(y.nombre,'es'));
}
function dnExpDias(d,obj){
  const hay=k=>d.comidas.some(c=>c.lineas.some(l=>l.dia===k));
  const dias=[['entreno','Día de entreno'],['descanso','Día de descanso']].concat(hay('alto')||(obj&&obj.alto&&+obj.alto.kcal)?[['alto','Día alto']]:[]);
  const igual=!hay('entreno')&&!hay('descanso')&&!hay('alto');
  return {dias,igual};
}
function dnPdfHtml(nombre,d,obj,desde){
  const {dias,igual}=dnExpDias(d,obj);
  const mac=(t,peq)=>'<span class="k">'+n1(t.k)+' kcal</span>'+(peq?'':'')+'<span class="m"><i class="p">P '+n1(t.p)+'</i><i class="h">HC '+n1(t.hc)+'</i><i class="g">G '+n1(t.g)+'</i></span>';
  const fecha=new Date(desde||Date.now()).toLocaleDateString('es-ES');
  let h='<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Dieta · '+esc(nombre)+'</title><style>'
    +'@page{size:A4;margin:0}*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#15161a;margin:0;padding:12mm 13mm;font-size:12px;line-height:1.35}'
    +'.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #15161a;padding-bottom:6px}.top h1{font-size:21px;margin:0;letter-spacing:-.01em}.top .marca{font-size:10px;font-weight:800;letter-spacing:.14em;color:#6b6f7a}.top .f{font-size:11px;color:#6b6f7a;text-align:right}'
    +'.tot{display:flex;gap:8px;margin:10px 0 12px}.tot div{flex:1;border:1px solid #e2e3e8;border-radius:8px;padding:7px 10px}.tot b{display:block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#6b6f7a;margin-bottom:2px}'
    +'.k{font-weight:800;color:#15161a;margin-right:8px}.m i{font-style:normal;margin-right:7px;font-size:11px}.p{color:#b0652b}.h{color:#2a78c9}.g{color:#a4810f}'
    +'.grid{columns:2;column-gap:12px}.c{break-inside:avoid;border:1px solid #e2e3e8;border-radius:8px;margin:0 0 10px;overflow:hidden}'
    +'.c header{display:flex;justify-content:space-between;align-items:baseline;gap:6px;background:#f3f4f7;padding:6px 10px}.c header b{font-size:13px}.c header small{font-size:10.5px}'
    +'.l{padding:5px 10px;border-top:1px solid #eef0f3}.l:first-of-type{border-top:0}.l .a,.l .o{display:flex;justify-content:space-between;align-items:baseline;gap:6px}.l .a>span:first-child{font-weight:600}.l .o{color:#5b5f6a;font-size:11px;padding-left:12px}.l .o>span:first-child:before{content:"o ";color:#9a9ea8}.mc{white-space:nowrap;font-size:9.5px;color:#7a7e88;font-weight:400}.mc b{color:#15161a;font-weight:700}'
    +'.et{display:inline-block;font-size:9.5px;font-weight:700;border:1px solid #c9ccd4;border-radius:4px;padding:0 4px;margin-left:5px;color:#5b5f6a;vertical-align:1px}'
    +'.ins{break-inside:avoid;border:1px solid #e2e3e8;border-radius:8px;padding:8px 12px;margin-top:2px}.ins b{display:block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#6b6f7a;margin-bottom:4px}.ins ul{margin:0;padding-left:16px}.ins li{margin:2px 0}'
    +'.pie{margin-top:10px;font-size:10px;color:#8a8e98;text-align:center}'
    +'</style></head><body>'
    +'<div class="top"><div><div class="marca">TRACKER XLIV</div><h1>Dieta · '+esc(nombre)+'</h1></div><div class="f">Desde el '+fecha+'</div></div>';
  // Lo que suma la dieta (por tipo de día; uno solo si son iguales)
  h+='<div class="tot">'+(igual?'<div><b>Cada día</b>'+mac(dnTotDia(d,'entreno'))+'</div>'
      :dias.map(x=>'<div><b>'+x[1]+'</b>'+mac(dnTotDia(d,x[0]))+'</div>').join(''))+'</div>';
  h+='<div class="grid">';
  d.comidas.forEach(c=>{ const ls=c.lineas.filter(l=>l.alts.some(a=>a.alim)); if(!ls.length) return;
    const t=dnTotComida(c,'entreno');
    h+='<section class="c"><header><b>'+esc(c.nombre)+(c.hora?' <small style="font-weight:400;color:#6b6f7a">· '+esc(c.hora)+'</small>':'')+'</b><small>'+mac(t)+'</small></header>';
    const mc=a=>{ const m=dnMac(a); return m&&m.k>0?'<span class="mc"><b>'+n1(m.k)+'</b> · P '+n1(m.p)+' · HC '+n1(m.hc)+' · G '+n1(m.g)+'</span>':''; };
    ls.forEach(l=>{ const v=l.alts.filter(a=>a.alim), et=dnDiaEt(l);
      h+='<div class="l"><div class="a"><span>'+esc(dnCantTxt(v[0])+v[0].alim.nombre)+(et?'<span class="et">'+et+'</span>':'')+'</span>'+mc(v[0])+'</div>'
        +v.slice(1).map(a=>'<div class="o"><span>'+esc(dnCantTxt(a)+a.alim.nombre)+'</span>'+mc(a)+'</div>').join('')+'</div>'; });
    h+='</section>'; });
  h+='</div>';
  const ins=String(d.notas||'').split('\n').map(x=>x.replace(/^\s*[-•·*]\s*/,'').trim()).filter(Boolean);
  if(ins.length) h+='<div class="ins"><b>Instrucciones</b><ul>'+ins.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>';
  h+='<div class="pie">Pesos en crudo. Las alternativas de cada línea son equivalentes: elige una.</div>';
  return h+'</body></html>';
}
function dnCopiaED(d){
  let n=0;
  d.comidas.forEach(c=>{ const out=[];
    c.lineas.filter(l=>l.dia!=='descanso').forEach(l=>{ out.push(l);
      if(l.dia==='entreno'){ out.push({dia:'descanso',alts:l.alts.map(a=>({alim:a.alim,txt:a.txt,cant:a.cant}))}); n++; } });
    c.lineas=out; });
  return n;
}
function dnHist(){ const H=DN.h||(DN.h={u:[],r:[],ult:JSON.stringify(DN.d),t:0}); return H; }
function dnAnota(){
  const H=dnHist(), ahora=JSON.stringify(DN.d), t=Date.now();
  if(ahora===H.ult) return;
  if(t-H.t>700){ H.u.push(H.ult); if(H.u.length>80) H.u.shift(); }
  H.r=[]; H.ult=ahora; H.t=t;
}
function dnDeshace(re){
  const H=dnHist(), de=re?H.r:H.u, a=re?H.u:H.r;
  if(!de.length) return false;
  a.push(JSON.stringify(DN.d)); H.ult=de.pop(); H.t=0; DN.d=JSON.parse(H.ult); DN.sucio=true; return true;
}
function dnAJson(d){
  return { notas:(d.notas||'').trim(), desde:d.desde||'', comidas:d.comidas.map((c,i)=>({ orden:i+1, nombre:c.nombre.trim(), hora:(c.hora||'').trim(),
    obj_kcal:null, obj_prot:c.pct?dnR1(c.pct.p):null, obj_hc:c.pct?dnR1(c.pct.hc):null, obj_grasa:c.pct?dnR1(c.pct.g):null, bloqueada:!!c.bloq,
    items:[].concat(...c.lineas.map((l,li)=>l.alts.filter(a=>a.alim).map((a,ai)=>({grupo:li+1,orden:ai,tipo_dia:l.dia,alimento_id:a.alim.id,cantidad:dnNum(a.cant),unidad:dnUd(a.alim)})))) })) };
}
function dnErrores(d){
  const er=[];
  d.comidas.forEach((c,i)=>{ if(!c.nombre.trim()) er.push('La comida '+(i+1)+' no tiene nombre.');
    c.lineas.forEach(l=>l.alts.forEach(a=>{ if(a.txt&&!a.alim) er.push('«'+a.txt+'» no está en el catálogo: créalo o elige otro.');
      else if(a.alim&&!(dnNum(a.cant)>0)) er.push('Falta la cantidad de «'+a.alim.nombre+'» en '+(c.nombre||'la comida '+(i+1))+'.'); })); });
  const nom=d.comidas.map(c=>c.nombre.trim().toLowerCase()); if(nom.some((x,i)=>x&&nom.indexOf(x)!==i)) er.push('Hay dos comidas con el mismo nombre.');
  return er;
}
async function dietaNuevaAbre(F,pre){
  DN={F:F,pid:pre.pid,cat:[],d:pre.dieta||{comidas:[]},sucio:false,msg:null,obj:{},prog:pre.programada||null,ficha:{},frases:null};
  DN.d.notas=DN.d.notas||''; DN.d.desde='';
  DN.d.comidas.forEach(c=>{ c.lineas.forEach(l=>l.alts.forEach(a=>{ a.txt=a.alim?a.alim.nombre:''; }));
    c.bloq=!!c.bloqueada; c.pct=(c.obj_prot!=null&&c.obj_hc!=null&&c.obj_grasa!=null)?{p:+c.obj_prot,hc:+c.obj_hc,g:+c.obj_grasa}:null; });
  if(DN.d.comidas.length) dnPctIni(DN.d.comidas);
  $('ttl').textContent=F.nombre; $('sub').textContent='Gestor · Dieta';
  $('gBody').innerHTML='<div class="msg">Leyendo el catálogo de alimentos…</div>';
  try{ DN.cat=await window.TRACKER_SB.dieta.catalogo(); }catch(e){ DN.msg=['bad','No he podido leer el catálogo: '+esc((e&&e.message)||e)]; }
  const g=await leeGasto({id:F.id},true); if(g){ DN.obj=g.objetivo||{}; DN.ficha=g.ficha||{}; }
  try{ DN.frases=await window.TRACKER_SB.dieta.frases(); }catch(e){ DN.frases=null; }
  const T=window.TRACKER_SB.dieta;
  try{ const it=await T.pautadas(); DN.paut=dnPautaMapa(it); DN.frec={}; it.forEach(x=>{ DN.frec[x.alimento_id]=(DN.frec[x.alimento_id]||0)+1; }); }catch(e){ DN.paut={}; DN.frec={}; }
  try{ DN.eqs=T.equivalencias?await T.equivalencias():[]; }catch(e){ DN.eqs=[]; }
  if(g) DN.kg=datosGasto(g).kg;
  if(!DN||DN.F.id!==F.id) return;
  DN.base=JSON.stringify(DN.d); DN.nueva=!pre.dieta;
  // borrador sin guardar de este navegador
  const bo=dnBorrTodo()[DN.pid];
  if(bo&&bo.d&&bo.d.comidas&&JSON.stringify(bo.d)!==DN.base){ DN.d=dnReata(bo.d); DN.d.notas=DN.d.notas||''; DN.sucio=true;
    const f=new Date(bo.t); DN.borr=f.toLocaleDateString('es-ES')+' a las '+f.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}); }
  pintaDN();
  // registro real de los últimos 7 días, por detrás
  if(T.registro){ const x=new Date(Date.now()-7*864e5), desde=x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2);
    T.registro(DN.pid,desde).then(l=>{ if(!DN||DN.F.id!==F.id) return; DN.regDias=l||[]; DN.regRes=dnRegResumen(DN.regDias); if(Object.keys(DN.regRes).length) pintaDN(); }).catch(()=>{}); }
}
function dnRefresca(){
  const t=$('dnTot'); if(t) t.innerHTML=dnResumen();
  DN.d.comidas.forEach((c,ci)=>{
    c.lineas.forEach((l,li)=>l.alts.forEach((a,ai)=>{ const el=document.querySelector('[data-dnm="'+ci+'|'+li+'|'+ai+'"]'); if(el) el.outerHTML=dnMacHtml(dnMac(a)).replace('class="dnm"','class="dnm" data-dnm="'+ci+'|'+li+'|'+ai+'"');
      const u=document.querySelector('[data-dnu="'+ci+'|'+li+'|'+ai+'"]'); if(u) u.textContent=dnUd(a.alim); }));
    const ol=$('dnOl'+ci); if(ol) ol.innerHTML=dnObjLinea(c); const og=$('dnOg'+ci); if(og) og.innerHTML=dnObjTxt(c);
    const pf=$('dnPie'+ci); if(pf&&!pf.contains(document.activeElement)) pf.outerHTML=dnPieComida(c,ci);
    DNM.forEach(m=>{ const x=document.querySelector('[data-dnp="'+ci+'|'+m+'"]'); if(x&&document.activeElement!==x) x.value=String(dnR1(c.pct[m])).replace('.',','); }); });
  if(DN.ataPie) DN.ataPie();
  const b=$('dnSave'); if(b) b.textContent=DN.sucio?'Guardar':'Guardada';
  const rp=$('dnRep'); if(rp) rp.innerHTML=dnRepHtml(); const av=$('dnAvs'); if(av) av.innerHTML=dnAvsHtml();
  const bp=$('dnBarPc'); if(bp) bp.classList.toggle('sucio',!!DN.sucio);
  const e=$('dnEst'); if(e){ e.textContent=DN.sucio?'sin guardar':'guardada'; e.className='dnest'+(DN.sucio?' sucio':''); }
}
function dnAjHtml(){
  const A=DN.aj; if(!A) return '';
  let h='<div class="dnaj"><div class="dnajf"><b>Ajustar</b><select id="ajDia"><option value="entreno"'+(A.dia==='entreno'?' selected':'')+'>Día de entreno</option><option value="descanso"'+(A.dia==='descanso'?' selected':'')+'>Día de descanso</option>'+(dnHayAlto()?'<option value="alto"'+(A.dia==='alto'?' selected':'')+'>Día alto</option>':'')+'</select>'
    +'a <input type="text" id="ajK" value="'+esc(A.txt||'')+'" placeholder="2400 o -150" maxlength="8"> kcal · lo absorben '
    +[['p','P','mp'],['hc','HC','mh'],['g','G','mg']].map(x=>'<label class="'+x[2]+'"><input type="checkbox" data-ajm="'+x[0]+'"'+(A.m.indexOf(x[0])>=0?' checked':'')+'> '+x[1]+'</label>').join(' ')
    +'<button id="ajVer">Ver el cambio</button><button id="ajNo">Cerrar</button></div>';
  const P=A.plan;
  if(P&&P.error) h+='<div class="gmsg bad" style="margin:8px 0 0">'+esc(P.error)+'</div>';
  else if(P) h+='<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'
      +P.lineas.map(x=>'<tr><td>'+esc(x.comida)+' · '+esc(x.nombre)+'</td><td>'+n1(x.antes,1)+' → <b>'+n1(x.despues,1)+' '+x.ud+'</b></td></tr>').join('')
      +'<tr><td><b>Total del día</b></td><td>'+dnTotHtml(P.antes)+'<br>→ '+dnTotHtml(P.despues)+'</td></tr></table>'
      +(P.tocaElOtro?'<div class="gley" style="margin:6px 2px">Ojo: hay líneas marcadas «Siempre», así que el otro tipo de día también cambia.</div>':'')
      +'<div class="mzbar" style="margin-top:8px"><button class="mzgo" id="ajOk">Aplicar</button></div>';
  return h+'</div>';
}
function dnCompHtml(){
  const C=DN.comp; if(!C) return '';
  const l=dnCompra(DN.d,C.dias);
  return '<div class="dnaj"><div class="dnajf"><b>Lista de la compra semanal</b>'
    +[['entreno','Entreno'],['descanso','Descanso'],['alto','Alto']].map(x=>'<label>'+x[1]+' <input type="text" data-cpd="'+x[0]+'" value="'+(C.dias[x[0]]||0)+'" inputmode="numeric" style="width:44px"> días</label>').join('')
    +'<button id="cpCopia">Copiar como texto</button><button id="cpPdf">PDF</button><button id="cpNo">Cerrar</button></div>'
    +(l.length?'<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'+dnCompraSecc(DN.d,C.dias).map(z=>'<tr><th style="text-align:left;padding-top:8px">'+z[0]+'</th></tr>'+dnCompraTxt(z[1]).split('\n').map(x=>'<tr><td>'+esc(x.slice(2))+'</td></tr>').join('')).join('')+'</table>':'<div class="gley" style="margin:8px 2px 0">Nada que comprar todavía.</div>')
    +'<div class="gley" style="margin:6px 2px 0">Con la primera alternativa de cada línea. La app de la persona tiene su propia lista, con lo que tenga elegido.</div></div>';
}
function dnCatHtml(){
  if(!DN.catOn) return '';
  return '<div class="dnaj"><div class="dnajf"><b>Catálogo común</b><span style="color:var(--dim)">'+DN.cat.length+' alimentos · el grupo sirve para las alternativas automáticas y las etiquetas para los avisos de la ficha</span><button id="caNo">Cerrar</button></div>'
    +'<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'+DN.cat.map((a,i)=>'<tr><td>'+esc(a.nombre)+' <small>· '+esc(a.por)+' · <span class="kc">'+n1(a.kcal)+'</span> <span class="mp">P '+n1(a.prot,1)+'</span> <span class="mh">HC '+n1(a.hc,1)+'</span> <span class="mg">G '+n1(a.grasa,1)+'</span></small></td>'
      +'<td><select data-cag="'+i+'"><option value="">—</option>'+[['hc','HC'],['prot','Proteína'],['grasa','Grasa'],['otro','Otro']].map(x=>'<option value="'+x[0]+'"'+(a.grupo===x[0]?' selected':'')+'>'+x[1]+'</option>').join('')+'</select></td>'
      +'<td><input type="text" data-cae="'+i+'" value="'+esc((a.etiquetas||[]).join(', '))+'" placeholder="lácteo, gluten…" style="width:100%"></td></tr>').join('')+'</table></div>';
}
function dnPautaMapa(items){
  const g={}, out={};
  (items||[]).forEach(x=>{ const k=x.comida_id+'|'+x.grupo; (g[k]=g[k]||[]).push(x); });
  Object.values(g).forEach(L=>{ if(L.length<2) return; L.sort((a,b)=>a.orden-b.orden);
    const p=L[0], q0=+p.cantidad; if(!(q0>0)) return;
    L.slice(1).forEach(x=>{ if(!(+x.cantidad>0)||x.alimento_id===p.alimento_id) return;
      const m=(out[p.alimento_id]=out[p.alimento_id]||{}); (m[x.alimento_id]=m[x.alimento_id]||[]).push(+x.cantidad/q0); }); });
  const res={};
  Object.keys(out).forEach(pid=>{ res[pid]=Object.keys(out[pid]).map(id=>{ const rs=out[pid][id].slice().sort((a,b)=>a-b);
      return {id:id,n:rs.length,r:rs[Math.floor((rs.length-1)/2)]}; }).sort((a,b)=>b.n-a.n); });
  return res;
}
function dnAltsPautadas(a0){
  if(!a0||!a0.alim) return [];
  const ya={}, L=dnEqDe(a0.alim.id).concat((DN.paut||{})[a0.alim.id]||[]).filter(x=>!ya[x.id]&&(ya[x.id]=1));
  return L.map(x=>({alim:DN.cat.find(c=>c.id===x.id),r:x.r}))
    .filter(x=>x.alim&&!dnChoca(x.alim,DN.ficha)).slice(0,4);
}
function dnPonPautadas(l){
  const a0=l.alts[0]; if(!a0||!a0.alim) return 0;
  if(l.alts.slice(1).some(a=>(a.alim||a.txt)&&!a.auto)) return 0;
  const P=dnAltsPautadas(a0); if(!P.length){ l.alts=[a0]; return 0; }
  const q0=dnNum(a0.cant);
  l.alts=[a0].concat(P.map(x=>({alim:x.alim,txt:x.alim.nombre,cant:q0>0?dnRedondea(q0*x.r,x.alim):'',auto:true,r:x.r})));
  return P.length;
}
function dnSiguePautadas(l){ const q0=dnNum(l.alts[0]&&l.alts[0].cant);
  l.alts.slice(1).forEach(a=>{ if(a.auto&&a.r&&a.alim) a.cant=q0>0?dnRedondea(q0*a.r,a.alim):''; }); }
function dnCantAuto(c,li,alim){
  if(!alim||alim.por==='ración') return null;
  const l=c.lineas[li], dia=dnDiaDe(l), o=dnObjComida(c,DN.obj[dia]); if(!o) return null;
  const t={k:0,p:0,hc:0,g:0}; c.lineas.forEach((x,i)=>{ if(i!==li&&(x.dia==='ambos'||x.dia===dia)) dnSuma(t,dnMac(x.alts[0])); });
  const m=[['p',alim.prot*4],['hc',alim.hc*4],['g',alim.grasa*9]].sort((a,b)=>b[1]-a[1])[0][0];
  const per=m==='p'?alim.prot:m==='hc'?alim.hc:alim.grasa; if(!(per>0)) return null;
  const falta=o[m]-t[m]; if(!(falta>0)) return null;
  return dnRedondea(alim.por==='unidad'?falta/per:falta/per*100,alim);
}
function dnAjustaComida(c){
  let n=0;
  DN_DIAS().forEach(x=>{ const dia=x[0], o=dnObjComida(c,DN.obj[dia]); if(!o) return;
    const lin=c.lineas.filter(l=>l.dia===dia||(l.dia==='ambos'&&dia==='entreno')); if(!lin.length) return;
    const vale=l=>{ const a=l.alts[0]; return a&&a.alim&&a.alim.por!=='ración'&&dnNum(a.cant)>0; };
    for(let it=0;it<5;it++) DNM.forEach(m=>{ const tot=dnTotComida(c,dia), mios=lin.filter(l=>vale(l)&&dnPrincipal(dnMac(l.alts[0]))===m);
      const s=mios.reduce((t,l)=>t+dnMac(l.alts[0])[m],0); if(!(s>0)) return;
      const f=Math.max(0.1,(o[m]-(tot[m]-s))/s);
      mios.forEach(l=>l.alts.forEach(a=>{ if(a.alim&&a.alim.por!=='ración'&&dnNum(a.cant)>0) a.cant=dnNum(a.cant)*f; })); });
    lin.forEach(l=>l.alts.forEach(a=>{ if(a.alim&&a.alim.por!=='ración'&&dnNum(a.cant)>0){ a.cant=dnRedondea(dnNum(a.cant),a.alim); n++; } })); });
  return n;
}
function dnCplHtml(ci){
  const C=DN.cpl; if(!C||C.ci!==ci) return '';
  if(C.cargando) return '<div class="dnaj">Leyendo plantillas…</div>';
  const n=dnSlot(DN.d.comidas[ci],ci), suyas=C.lista.filter(v=>dnSlotsDe(v.nombre).indexOf(n)>=0), otras=C.lista.filter(v=>suyas.indexOf(v)<0);
  const fila=v=>{ const i=C.lista.indexOf(v), e=dnTotDia(v,'entreno'), c0=v.comidas[0];
    return '<tr><td><b>'+esc(v.nombre||'(sin nombre)')+'</b><br><small>'+(c0?c0.lineas.map(l=>l.alts[0]&&l.alts[0].alim?esc(l.alts[0].alim.nombre):'').filter(Boolean).join(' · '):'')+' · <span class="kc">'+n1(e.k)+'</span> kcal tal cual</small></td>'
      +'<td style="text-align:right;white-space:nowrap"><button data-cplu="'+i+'">Usar</button> <button data-cplx="'+i+'" title="Borrar plantilla">✕</button></td></tr>'; };
  let h='<div class="dnaj"><div class="dnajf"><b>Plantillas para C'+n+'</b><span style="color:var(--dim)">Se ajustan solas al objetivo de esta comida. Sustituyen lo que tenga.</span><button data-cplno="1">Cerrar</button></div>';
  h+=suyas.length?'<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'+suyas.map(fila).join('')+'</table>'
    :'<div class="gley" style="margin:8px 2px 0">No hay plantillas de C'+n+' todavía. Monta la comida y pulsa «Guardar como plantilla C'+n+'».</div>';
  if(otras.length) h+=C.todas?'<div class="gley" style="margin:10px 2px 2px">Otras comidas</div><table class="gcq" style="width:100%;border-collapse:collapse">'+otras.map(fila).join('')+'</table>'
    :'<div class="mzbar" style="margin-top:6px"><button data-cpltodas="1">Ver las otras '+otras.length+'</button></div>';
  return h+'</div>';
}
function dnObjLinea(c){
  const o=dnObjComida(c,DN.obj.entreno); if(!o) return '<span style="color:var(--dim)">Sin objetivo del día: ponlo en su Ficha.</span>';
  const t=dnTotComida(c,'entreno'), f=o.k-t.k;
  const fz=(v,cl,lb)=>'<span class="'+cl+'">'+lb+' '+(v>=0?n1(v):'+'+n1(-v))+'</span>';
  return '<span class="dnolo">objetivo <b class="kc">'+n1(o.k)+'</b></span> · llevas <b class="kc">'+n1(t.k)+'</b> · '
    +(Math.abs(f)<25?'<b class="fok">cuadra</b>':f>0?'faltan <b class="kc">'+n1(f)+'</b> kcal':'te pasas <b class="kc" style="color:var(--bad)">'+n1(-f)+'</b> kcal')
    +' <small>('+fz(o.p-t.p,'mp','P')+' · '+fz(o.hc-t.hc,'mh','HC')+' · '+fz(o.g-t.g,'mg','G')+')</small>';
}
function dnRepHtml(){
  const d=DN.d, dia=DN.barDia||'entreno', ts=d.comidas.map(c=>dnTotComida(c,dia).k), tot=ts.reduce((a,b)=>a+b,0)||1;
  return '<div class="lab">Reparto por comida · '+(dia==='descanso'?'descanso':dia==='alto'?'día alto':'entreno')+'</div>'
    +d.comidas.map((c,i)=>'<div class="dnrep"><span>C'+(i+1)+'</span><i><b style="width:'+Math.round(ts[i]/tot*100)+'%"></b></i><b>'+n1(ts[i])+'</b></div>').join('');
}
function dnAvsTodos(){
  const d=DN.d, rep=[];
  DNM.forEach(m=>{ const su=d.comidas.reduce((x,c)=>x+(+((c.pct||{})[m])||0),0);
    if(Math.abs(su-100)>1) rep.push('Las comidas reparten el <b>'+Math.round(su)+' %</b> de '+(m==='p'?'la proteína':m==='hc'?'los hidratos':'la grasa')+' del día: '+(su<100?'falta por repartir':'te pasas')); });
  return rep.concat(dnAvisos());
}
function dnAvsHtml(){ const t=dnAvsTodos(); if(!t.length) return '';
  return '<div class="card dnavc"><div class="lab">'+t.length+(t.length===1?' aviso':' avisos')+'</div>'+t.map(x=>'<div>'+x+'</div>').join('')+'</div>'; }
function dnResumen(){
  const d=DN.d, desc=dnHayDescanso(d)||d.comidas.some(c=>c.lineas.some(l=>l.dia==='entreno'));
  const dias=DN_DIAS().filter(x=>x[0]!=='descanso'||desc);
  const dia=DN.barDia&&dias.some(x=>x[0]===DN.barDia)?DN.barDia:dias[0][0];
  const t=dnTotDia(d,dia), ob=DN.obj[dia]||{}, ok=+ob.kcal>0, df=t.k-(+ob.kcal||0);
  const mac=(v,obj,cl,et)=>{
    const dif=v-obj, ex=et==='P'?5:et==='HC'?10:4;
    const col=!obj?'':Math.abs(dif)<ex?'fok':dif>0?'fpasa':'ffalta';
    return '<span class="dncm"><span class="dncl '+cl+'"><span class="et">'+et+'</span>'
      +'<span class="v"><b>'+n1(v)+'</b>'+(obj?' <span class="ob">/ '+n1(obj)+'</span> <span class="'+col+'">'+(dif>0?'+':'−')+n1(Math.abs(dif))+'</span>':'')+'</span></span>'
      +'<span class="dnbr"><i style="width:'+(obj?Math.min(100,Math.max(0,v/obj*100)):0)+'%;background:var(--'+cl+')"></i></span></span>'; };
  const av=dnAvisos(), rep=[];
  DNM.forEach(m=>{ const su=d.comidas.reduce((x,c)=>x+(+((c.pct||{})[m])||0),0);
    if(Math.abs(su-100)>1) rep.push('Las comidas reparten el <b>'+Math.round(su)+' %</b> de '
      +(m==='p'?'la proteína':m==='hc'?'los hidratos':'la grasa')+' del día: '+(su<100?'falta por repartir':'te pasas')); });
  const todos=rep.concat(av);
  const nota=!desc?'<span class="dnnota">descanso igual que entreno</span>':'';
  let h='<div class="dnfila">'
    +(dias.length>1
      ?'<span class="dndsel">'+dias.map(x=>'<button data-dndia="'+x[0]+'"'+(x[0]===dia?' class="on"':'')+'>'+dnNomDia(x)+'</button>').join('')+'</span>'
      :'<span class="dndsel"><span class="uno">'+dnNomDia(dias[0])+'</span></span>')
    +'<span class="dnkc"><span class="n">'+n1(t.k)+'</span>'+(ok?'<span class="de">/ '+n1(+ob.kcal)+' kcal</span><span class="df '+(Math.abs(df)<30?'fok':df>0?'fpasa':'ffalta')+'">'+(df>0?'+':'−')+n1(Math.abs(df))+'</span>':'<span class="de">kcal</span>')+'</span>'
    +nota+(t.f>0?'<span class="dnnota dnfib" title="'+(t.fn?'Hay alimentos sin dato de fibra':'Fibra del día')+'">fibra '+n1(t.f)+' g'+(t.fn?'*':'')+'</span>':'')+'<span class="dnmac">'+mac(t.p,+ob.prot||0,'mp','P')+mac(t.hc,+ob.hc||0,'mh','HC')+mac(t.g,+ob.grasa||0,'mg','G')+'</span>'
    +'<span class="dnpils">'
    +(todos.length?'<button class="dnpil av'+(DN.barAv?' on':'')+'" id="dnPilAv">⚠ '+todos.length+(todos.length===1?' aviso':' avisos')+' '+(DN.barAv?'▴':'▾')+'</button>':'')
    +'<button class="dnpil'+(DN.barObj?' on':'')+'" id="dnPilObj">Su objetivo '+(ok?'<b>'+n1(+ob.kcal)+'</b> ':'')+(DN.barObj?'▴':'▾')+'</button>'
    +'</span></div>';
  if(DN.barAv&&todos.length) h+='<div class="dndesp"><div class="dnavs">'+todos.map(x=>'<div>'+x+'</div>').join('')+'</div></div>';
  if(DN.barObj) h+='<div class="dndesp"><div class="dnobox" id="dzGasto"></div></div>';
  return h;
}
function dnAvisos(){
  const d=DN.d, out=[], cs=d.comidas;
  cs.forEach((c,i)=>{ const al=c.lineas.map(l=>l.alts[0]).filter(a=>a&&a.alim&&dnNum(a.cant)>0); if(!al.length) return;
    if(!al.some(a=>a.alim.grupo==='prot'||dnPrincipal(dnMac(a))==='p')) out.push('<b>'+esc(c.nombre||'Comida '+(i+1))+'</b> no lleva fuente de proteína'); });
  let pre=DN.pre!=null&&DN.preFija?DN.pre:cs.findIndex(c=>/pre.?entreno|antes de entrenar/i.test((c.nombre||'')+' '+(c.hora||'')));
  if(pre>=0&&cs[pre]){ const g=dnTotComida(cs[pre],'entreno').g; if(g>DN_GRASA_PRE) out.push('<b>'+esc(cs[pre].nombre)+'</b> (antes de entrenar) lleva '+n1(g)+' g de grasa: más de '+DN_GRASA_PRE+' g'); }
  const kg=+DN.kg||0;
  if(kg>0) DN_DIAS().forEach(x=>{ const t=dnTotDia(d,x[0]); if(t.k>0&&t.p/kg<DN_PROT_KG) out.push(x[1]+': '+n1(t.p/kg,1)+' g/kg de proteína (menos de '+String(DN_PROT_KG).replace('.',',')+' g/kg con '+n1(kg,1)+' kg)'); });
  if(cs.length>=3){ const ids=cs.map(c=>new Set(c.lineas.map(l=>l.alts[0]&&l.alts[0].alim&&l.alts[0].alim.id).filter(Boolean)));
    [...ids[0]].filter(id=>ids.every(s=>s.has(id))).forEach(id=>{ const a=DN.cat.find(z=>z.id===id); if(a) out.push('<b>'+esc(a.nombre)+'</b> está en todas las comidas'); }); }
  return out;
}
function dnUsa(alim){ if(!alim) return; const r=dnRecientes().filter(x=>x!==alim.id); r.unshift(alim.id); try{ localStorage.setItem(DNRECK,JSON.stringify(r.slice(0,25))); }catch(e){} }
function dnCatOrden(){
  const rec=dnRecientes(), fr=DN.frec||{}, pos=id=>{ const i=rec.indexOf(id); return i<0?999:i; };
  return DN.cat.slice().sort((a,b)=>pos(a.id)-pos(b.id)||((fr[b.id]||0)>=3||(fr[a.id]||0)>=3?(fr[b.id]||0)-(fr[a.id]||0):0)||a.nombre.localeCompare(b.nombre,'es'));
}
function dnEqDe(id){
  const out=[]; (DN.eqs||[]).forEach(e=>{ if(e.base_id===id) out.push({id:e.alt_id,r:+e.factor}); else if(e.alt_id===id) out.push({id:e.base_id,r:1/(+e.factor)}); });
  return out;
}
function dnEqHtml(){
  if(!DN.eqOn) return '';
  const nom=id=>{ const a=DN.cat.find(x=>x.id===id); return a?a.nombre:'(borrado)'; }, E=DN.eqs||[];
  return '<div class="dnaj"><div class="dnajf"><b>Equivalencias</b><span style="color:var(--dim)">Mandan sobre las que salen de tus dietas al poner alternativas.</span><button id="eqNo">Cerrar</button></div>'
    +(E.length?'<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:8px">'+E.map((e,i)=>'<tr><td>'+esc(nom(e.base_id))+' = <b>'+esc(nom(e.alt_id))+'</b> × '+String(n1(+e.factor,2)).replace('.',',')+'</td><td style="text-align:right"><button data-eqx="'+i+'" title="Quitar">✕</button></td></tr>').join('')+'</table>'
      :'<div class="gley" style="margin:8px 2px 0">Todavía no hay. Ejemplo: por cada 100 g de arroz, 130 g de avena → arroz, avena, 1,3.</div>')
    +'<div class="dnajf" style="margin-top:8px"><input id="eqBase" list="dnCat" placeholder="Principal (arroz)" autocomplete="off"> = <input id="eqAlt" list="dnCat" placeholder="Alternativa (avena)" autocomplete="off"> × <input id="eqF" placeholder="1,3" inputmode="decimal" style="width:60px"><button id="eqOk">Añadir</button></div></div>';
}
function dnCmpHtml(){
  if(!DN.cmpOn) return '';
  const d=DN.d, dias=DN_DIAS(), lin=(c,dia)=>c.lineas.filter(l=>l.dia==='ambos'||l.dia===dia).map(l=>l.alts[0]).filter(a=>a&&a.alim)
    .map(a=>(a.alim.por==='ración'?'':String(n1(dnNum(a.cant),1))+' '+dnUd(a.alim)+' ')+esc(a.alim.nombre)).join('<br>')||'<span style="color:var(--dim)">—</span>';
  return '<div class="dnaj"><div class="dnajf"><b>Lado a lado</b><button id="cmNo">Cerrar</button></div><table class="gcq dncmp" style="width:100%;border-collapse:collapse;margin-top:8px"><tr><th></th>'+dias.map(x=>'<th>'+x[1].replace('Día de ','').replace('Día ','')+'</th>').join('')+'</tr>'
    +d.comidas.map(c=>'<tr><td><b>'+esc(c.nombre)+'</b></td>'+dias.map(x=>'<td>'+lin(c,x[0])+'<br><small class="kc">'+n1(dnTotComida(c,x[0]).k)+' kcal</small></td>').join('')+'</tr>').join('')
    +'<tr><td><b>Día</b></td>'+dias.map(x=>'<td>'+dnTotHtml(dnTotDia(d,x[0]))+'</td>').join('')+'</tr></table></div>';
}
function dnFrasesHtml(){
  const N=sinTilde(DN.d.notas||'');
  return '<input type="text" id="dnFrQ" placeholder="Buscar frase…" autocomplete="off">'
    +'<div class="dnfrl">'+(DN.frases.length?DN.frases.map((f,i)=>{ const ya=N.indexOf(sinTilde(f.texto))>=0;
      return '<div class="dnfr" data-frtxt="'+esc(sinTilde(f.texto))+'"><button data-frp="'+i+'"'+(ya?' class="ya" title="Ya está en las instrucciones"':'')+'>'+(ya?'✓ ':'')+esc(f.texto)+'</button><button data-frx="'+i+'" title="Borrar la frase">✕</button></div>'; }).join('')
      :'<div class="gley" style="margin:4px">Sin frases guardadas.</div>')+'</div>'
    +'<div class="dnfrn"><input type="text" id="dnFrNueva" placeholder="Frase nueva" maxlength="300"><button id="dnFrOk">Guardar</button></div>';
}
function dnCambiosTxt(c,nueva){
  if(nueva) return 'Tienes dieta nueva.';
  const p=[];
  ['entreno','descanso'].forEach(t=>{ const x=c.tot[t]; if(x&&Math.abs(x[0].k-x[1].k)>=10) p.push((t==='entreno'?'Entreno':'Descanso')+' '+n1(x[0].k)+' → '+n1(x[1].k)+' kcal'); });
  const l=c.cambios.slice(0,6).map(x=>x.tipo==='añadida'?'añadido '+x.l.nombre+' en '+x.l.comida:x.tipo==='quitada'?'quitado '+x.l.nombre+' de '+x.l.comida
    :x.tipo==='cantidad'?x.l.comida+': '+x.l.nombre+' '+n1(x.de,1)+' → '+n1(x.l.cant,1)+' '+x.l.ud:x.l.comida+': alternativas de '+x.l.nombre);
  return (p.concat(l).join('; ')||'Cambios en las instrucciones').slice(0,500)+(c.cambios.length>6?'; y '+(c.cambios.length-6)+' cambios más':'')+'.';
}
function dnGuardaHtml(){
  const Q=DN.qc; if(!Q) return '';
  const c=Q.c;
  let h='<div class="dnaj dnqc"><div class="dnajf"><b>Qué cambia</b><span style="color:var(--dim)">'+(Q.nueva?'Es su primera dieta en la base.':c.cambios.length+' cambio'+(c.cambios.length===1?'':'s')+' frente a la que tiene ahora')+'</span></div>';
  if(!Q.nueva){ h+='<table class="gcq" style="width:100%;border-collapse:collapse;margin-top:6px">'
    +['entreno','descanso'].map(t=>'<tr><td>'+(t==='entreno'?'Entreno':'Descanso')+'</td><td>'+dnTotHtml(c.tot[t][0])+'<br>→ '+dnTotHtml(c.tot[t][1])+'</td></tr>').join('')
    +c.cambios.slice(0,20).map(x=>'<tr><td>'+esc(x.l.comida)+' · '+esc(x.l.nombre)+(x.l.dia!=='ambos'?' <small>('+x.l.dia+')</small>':'')+'</td><td>'
      +(x.tipo==='añadida'?'<b style="color:var(--acc)">añadida</b> · '+n1(x.l.cant,1)+' '+x.l.ud:x.tipo==='quitada'?'<b style="color:var(--bad)">quitada</b>'
        :x.tipo==='cantidad'?n1(x.de,1)+' → <b>'+n1(x.l.cant,1)+' '+x.l.ud+'</b>':'alternativas: '+esc(x.de||'—')+' → <b>'+esc(x.l.alts||'—')+'</b>')+'</td></tr>').join('')
    +(c.cambios.length>20?'<tr><td colspan="2"><small>y '+(c.cambios.length-20)+' más</small></td></tr>':'')+'</table>'; }
  h+='<label class="dnqca"><input type="checkbox" id="qcAvisa"'+(Q.avisa?' checked':'')+'> Avisarle en su app</label>'
    +'<textarea id="qcTxt" rows="4" maxlength="500"'+(Q.avisa?'':' disabled')+'>'+esc(Q.txt)+'</textarea>'
    +'<div class="mzbar" style="margin-top:8px"><button class="mzgo" id="qcOk">Guardar'+(DN.d.desde?' (desde el '+new Date(DN.d.desde+'T12:00').toLocaleDateString('es-ES')+')':'')+'</button><button id="qcNo">Seguir editando</button></div></div>';
  return h;
}
function dnReata(d){ const por={}; DN.cat.forEach(a=>{ por[a.id]=a; });
  const cs=d.comidas||(d.lineas?[d]:[{lineas:[d]}]);
  cs.forEach(c=>c.lineas.forEach(l=>l.alts.forEach(a=>{ if(a.alim&&por[a.alim.id]) a.alim=por[a.alim.id]; }))); return d; }
function dnRegResumen(dias){
  const out={}; if(!dias||!dias.length) return out;
  DN.d.comidas.forEach((c,ci)=>{ const nm=String(c.nombre||'').trim(); let n=0,h=0,s=0,cam=0,tl=0,kh=0,kp=0;
    dias.forEach(x=>{ const L=x.estado&&x.estado.l; if(!L) return; const modo=x.tipo||'entreno', pre=modo+'|'+nm+'#';
      const ks=Object.keys(L).filter(k=>k.indexOf(pre)===0); if(!ks.length) return;
      n++; tl+=c.lineas.filter(l=>l.dia==='ambos'||l.dia===modo).length;
      ks.forEach(k=>{ const v=L[k]; if(v.e==='h'){ h++; kh+=+v.k||0; if(v.qs) cam++; } else if(v.e==='s') s++; });
      (x.estado.x||[]).forEach(e=>{ if(String(e.c||'')===nm) kh+=+e.k||0; });
      kp+=dnTotComida(c,modo).k; });
    if(!n) return;
    const dk=(kh-kp)/n;
    out[ci]='<b>Últimos 7 días</b> · '+n+' día'+(n>1?'s':'')+' registrado'+(n>1?'s':'')+': '+(tl?Math.round(h/tl*100):0)+' % de líneas hechas'
      +(s?' · <span style="color:var(--bad)">'+s+' saltada'+(s>1?'s':'')+'</span>':'')+(cam?' · '+cam+' con la cantidad cambiada':'')
      +' · <span class="kc">'+(dk>0?'+':'')+n1(dk)+' kcal</span> de media frente al plan'; });
  return out;
}
function dnSeccion(a){ const et=(a.etiquetas||[]).map(sinTilde);
  if(et.indexOf('lacteo')>=0||et.indexOf('lactosa')>=0) return 'Lácteos';
  if(DN_FV.test(a.nombre)||et.indexOf('fruta')>=0||et.indexOf('verdura')>=0) return 'Fruta y verdura';
  return a.grupo==='prot'?'Proteínas':a.grupo==='hc'?'Hidratos':a.grupo==='grasa'?'Grasas':'Otros'; }
function dnCompraSecc(d,dias){
  const l=dnCompra(d,dias), alim={}; d.comidas.forEach(c=>c.lineas.forEach(x=>x.alts.forEach(a=>{ if(a.alim) alim[a.alim.nombre]=a.alim; })));
  const g={}; l.forEach(x=>{ const s=alim[x.nombre]?dnSeccion(alim[x.nombre]):'Otros'; (g[s]=g[s]||[]).push(x); });
  return DN_SECC.filter(s=>g[s]).map(s=>[s,g[s]]);
}
function dnTexto(nombre,d,obj){
  // Para WhatsApp: solo la opción principal de cada línea (la que cuentan los totales), con sus kcal y macros
  const {dias,igual}=dnExpDias(d,obj);
  const mac=t=>n1(t.k)+' kcal · P '+n1(t.p)+' · HC '+n1(t.hc)+' · G '+n1(t.g);
  let s='*DIETA · '+nombre+'*\n';
  if(igual) s+='Cada día: '+mac(dnTotDia(d,'entreno'))+'\n';
  else dias.forEach(x=>{ s+=x[1]+': '+mac(dnTotDia(d,x[0]))+'\n'; });
  d.comidas.forEach(c=>{ const ls=c.lineas.filter(l=>l.alts.some(a=>a.alim)); if(!ls.length) return;
    s+='\n*'+c.nombre.toUpperCase()+'*'+(c.hora?' · '+c.hora:'')+' — '+mac(dnTotComida(c,'entreno'))+'\n';
    ls.forEach(l=>{ const a=l.alts.find(x=>x.alim), et=dnDiaEt(l), m=dnMac(a);
      s+='• '+dnCantTxt(a)+a.alim.nombre+(et?' ('+et.toLowerCase()+')':'')+(m&&m.k>0?' — '+mac(m):'')+'\n'; }); });
  const ins=String(d.notas||'').split('\n').map(x=>x.replace(/^\s*[-•·*]\s*/,'').trim()).filter(Boolean);
  if(ins.length) s+='\n*INSTRUCCIONES*\n'+ins.map(x=>'• '+x).join('\n')+'\n';
  s+='\n_Pesos en crudo._\n';
  return s;
}
function dnTeclas(){
  if(window.__dnTeclas) return; window.__dnTeclas=true;
  document.addEventListener('keydown',e=>{ if(!DN||!$('dnSave')||!(e.ctrlKey||e.metaKey)) return; const k=e.key.toLowerCase();
    if(k==='s'){ e.preventDefault(); $('dnSave').click(); return; }
    if(k==='d'){ const ae=document.activeElement, key=ae&&(ae.dataset&&(ae.dataset.dna||ae.dataset.dnq)); if(!key) return; e.preventDefault();
      const p=key.split('|').map(Number), L=DN.d.comidas[p[0]].lineas, c=dnReata(dnCopia(L[p[1]])); L.splice(p[1]+1,0,c);
      DN.sucio=true; DN.msg=null; dnAnota(); dnBorrLuego(); pintaDN(); const f=document.querySelector('[data-dnq="'+p[0]+'|'+(p[1]+1)+'|0"]'); if(f){ f.focus(); f.select(); } return; }
    if(k!=='z'&&k!=='y') return; if(document.activeElement&&document.activeElement.id==='dnNotas') return; e.preventDefault();
    if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
    if(dnDeshace(k==='y'||(k==='z'&&e.shiftKey))){ DN.msg=null; dnBorrLuego(); pintaDN(); } });
  document.addEventListener('click',e=>{ if(!DN||!DN.menu||!$('dnSave')) return; const t=e.target, m=t.closest&&t.closest('.dnmenu');
    if(m&&!(t.tagName==='BUTTON'&&t.closest('.dnmenuc')&&!t.closest('.dnfrm')&&!(t.dataset.ok==='1'&&t.isConnected))) return; DN.menu=null; pintaDN(); });
  let rt=null; window.addEventListener('resize',()=>{ clearTimeout(rt); rt=setTimeout(()=>{ if(DN&&$('dnSave')&&(window.innerWidth>=1400)!==!!DN.ancho&&!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) pintaDN(); },250); });
}
function pintaDN(){
  if(!DN) return;
  let d=DN.d; const F=DN.F;
  const dsel=(nm,ci,li,v)=>'<select class="dndia" tabindex="-1" data-dnd="'+ci+'|'+li+'">'+[['ambos','siempre'],['entreno','entreno'],['descanso','descanso'],['alto','día alto']].map(o=>'<option value="'+o[0]+'"'+(v===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>';
  const menu=(id,lab,items,cls)=>'<span class="dnmenu'+(cls?' '+cls:'')+'"><button data-menu="'+id+'"'+(DN.menu===id?' class="on"':'')+'>'+lab+'</button>'+(DN.menu===id?'<div class="dnmenuc">'+items+'</div>':'')+'</span>';
  const rige=d.desde?'rige desde el '+new Date(d.desde+'T12:00').toLocaleDateString('es-ES'):'rige hoy';
  // ---- barra de botones y paneles: en PC (ancho) van en la barra fija de arriba; en estrecho, en su tarjeta
  const tbH='<div class="dnbar"><span class="dnsave"><button class="mzgo" id="dnSave">'+(DN.sucio?'Guardar':'Guardada')+'</button>'+menu('rige',esc(rige)+' ▾','<label>Rige desde <input type="date" id="dnDesde" value="'+esc(d.desde||'')+'" min="'+hoyIsoL()+'"></label><span class="gley" style="margin:0">Vacío = desde hoy. Con una fecha futura queda programada y la de ahora sigue hasta ese día.</span>')+'</span>'
    +'<button id="dnVer">Ver como la ve</button>'
    +menu('ed','Editar ▾','<button id="dnED">Copiar entreno → descanso</button><button id="dnAjB">Ajustar a X kcal</button><button id="dnCmpB">Entreno y descanso lado a lado</button>')
    +menu('bib','Biblioteca ▾','<button id="dnPlB">Plantillas de dieta</button><button id="dnCgB">Comidas guardadas</button><button id="dnEqB">Equivalencias</button><button id="dnCatB">Catálogo</button>')
    +menu('exp','Exportar ▾','<button id="dnPdf">PDF</button><button id="dnCompB">Lista de la compra</button><button id="dnTxt">Copiar como texto</button>')
    +'<button id="dnVerB">Versiones</button></div>';
  const panH=(DN.msg?'<div class="gmsg '+DN.msg[0]+'">'+DN.msg[1]+'</div>':'')
    +(DN.borr?'<div class="gmsg ok" style="margin:8px 0 0">He recuperado los cambios sin guardar que dejaste el '+esc(DN.borr)+'. <button id="dnBorrNo">Descartarlos</button></div>':'')
    +(DN.prog?'<div class="gmsg ok" style="margin:8px 0 0">Próxima dieta: desde el <b>'+new Date(DN.prog.vigente_desde).toLocaleDateString('es-ES')+'</b>. <button id="dnProgVer">Verla y editarla</button> <button id="dnProgNo">Cancelarla</button></div>':'')
    +dnGuardaHtml()+dnAjHtml()+dnVersHtml()+(DN.pl&&DN.pl.tipo==='comida'?'':dnPlHtml())+dnCompHtml()+dnCatHtml()+dnEqHtml()+dnCmpHtml();
  let izq='<div class="card dntop"><div class="dntit"><span class="lab" style="margin:0">Dieta de '+esc(F.nombre)+'</span><span class="dnest'+(DN.sucio?' sucio':'')+'" id="dnEst">'+(DN.sucio?'sin guardar':'guardada')+'</span>'
    +'<button class="dnayuda" title="Teclado: Tab pasa de alimento a cantidad y a la línea siguiente · Enter en la cantidad crea una línea · ↑ y ↓ en la cantidad suben o bajan 5 g (media unidad) · Supr en una línea vacía la borra · Ctrl+S guarda · Ctrl+D duplica la línea · Ctrl+Z deshace y Ctrl+Y rehace. Los totales cuentan la primera alternativa de cada línea." aria-label="Atajos de teclado">?</button></div>'
    +tbH+panH+'</div>';
  // ---- columna derecha: resumen fijo, comidas, «+ Comida», instrucciones
  const res='<div class="dncnt" id="dnTot">'+dnResumen()+'</div>'; let der='';
  d.comidas.forEach((c,ci)=>{
    const slot=dnSlot(c,ci), distintos=dnDiasDistintos(c);
    der+='<div class="card dnc" data-dncard="'+ci+'"><div class="dnch"><span class="dnslot" draggable="true" data-dncdrag="'+ci+'" title="Arrastra para mover la comida">C'+slot+'</span>'
      +'<input type="text" data-dncn="'+ci+'" value="'+esc(c.nombre)+'" placeholder="Nombre de la comida" maxlength="60">'
      +'<input type="text" class="dnhora" data-dnch="'+ci+'" value="'+esc(c.hora||'')+'" placeholder="Cuándo" maxlength="60">'
      +'<button class="dnlk'+(c.bloq?' on':'')+'" data-dnlock="'+ci+'" title="'+(c.bloq?'Fijada: no se toca al reajustar las demás':'Fijar: que no cambie al reajustar las demás')+'">'+(c.bloq?'🔒':'🔓')+'</button><span class="dnsp"></span>'
      +'<button data-dncpl="'+ci+'">Rellenar con plantilla</button>'
      +menu('c'+ci,'⋯','<button data-dncg="'+ci+'">Guardar como plantilla C'+slot+'</button><button data-dncdup="'+ci+'">Duplicar comida</button><button data-dncu="'+ci+'">Subir</button><button data-dncd="'+ci+'">Bajar</button><button data-dncx="'+ci+'">Quitar comida</button>','dnder')+'</div>'
      +'<div class="dnobj"><span class="dnpct dnpctv" title="Parte del día que se lleva esta comida. Sale de lo que escribas en «Pautado», abajo.">'
      +[['p','P','mp'],['hc','HC','mh'],['g','G','mg']].map(x=>'<span class="'+x[2]+'"><b>'+String(dnR1(c.pct[x[0]])).replace('.',',')+' %</b> '+x[1]+'</span>').join('')
      +(c.bloq?'<span class="dnfij">fijada</span>':'')+'</span>'
      +(distintos?'<div class="dnog" id="dnOg'+ci+'">'+dnObjTxt(c)+'</div>':'')
      +(DN.regRes&&DN.regRes[ci]?'<div class="dnseg">'+DN.regRes[ci]+'</div>':'')+'</div>'+dnCplHtml(ci)
      +(ci===0?'<div class="dnhead"><span></span><span>Día</span><span>Alimento</span><span>Cantidad</span>'
      +'<span class="dnm"><span class="kc">kcal</span><span class="mp">P</span><span class="mh">HC</span><span class="mg">G</span></span><span></span></div>':'');
    c.lineas.forEach((l,li)=>{ const abierta=l.alts.length<2||!!(DN.abre&&DN.abre[ci+'|'+li]);
      l.alts.forEach((a,ai)=>{ if(ai&&!abierta) return; const k=ci+'|'+li+'|'+ai, nuevo=a.txt&&!a.alim;
      der+='<div class="dnl'+(ai?' alt':'')+(a.auto?' auto':'')+'"'+(ai?'':' data-dnrow="'+ci+'|'+li+'"')+'>'
        +(ai?'<span></span><span class="dno"'+(a.auto?' title="Alternativa que sueles pautar con este alimento, en la misma proporción">o bien ·</span>':'>o bien</span>'):'<span class="dnasa" draggable="true" data-dnldrag="'+ci+'|'+li+'" title="Arrastra para mover la línea">⋮⋮</span>'+dsel('',ci,li,l.dia))
        +'<input type="text" list="dnCat" data-dna="'+k+'" value="'+esc(a.txt||'')+'" placeholder="Alimento" autocomplete="off"'+(nuevo?' style="border-color:var(--warn)"':(dnChoca(a.alim,DN.ficha)?' style="border-color:var(--bad);color:var(--bad)" title="Choca con su ficha: '+esc(dnChoca(a.alim,DN.ficha))+'"':''))+'>'
        +'<span class="dnq"><input type="text" data-dnq="'+k+'" value="'+esc(a.cant===''||a.cant==null?'':String(a.cant).replace('.',','))+'" inputmode="decimal" maxlength="7"><small data-dnu="'+k+'">'+dnUd(a.alim)+'</small></span>'
        +dnMacHtml(dnMac(a)).replace('class="dnm"','class="dnm" data-dnm="'+k+'"')
        +'<span class="mzac dnk">'+(ai?'<button data-dneq="'+k+'" title="Calcula la cantidad que iguala el macro principal de la línea original">Equivalente</button>':'<button data-dnalt="'+ci+'|'+li+'" title="Añadir alternativa">+ alt</button>')+'<button data-dnx="'+k+'" title="Quitar">✕</button></span></div>';
      if(nuevo) der+='<div class="dnnew" data-dnnew="'+k+'"><b>«'+esc(a.txt)+'» no está en el catálogo.</b> Créalo (queda para todos):'
        +'<select data-nf="por">'+DZ_POR.map(u=>'<option>'+u+'</option>').join('')+'</select>'
        +'<input data-nf="kcal" placeholder="kcal" inputmode="decimal"><input data-nf="prot" placeholder="P" inputmode="decimal"><input data-nf="hc" placeholder="HC" inputmode="decimal"><input data-nf="grasa" placeholder="G" inputmode="decimal"><input data-nf="fibra" placeholder="fibra" inputmode="decimal">'
        +'<select data-nf="grupo"><option value="">Grupo…</option><option value="hc">Fuente de HC</option><option value="prot">Fuente de proteína</option><option value="grasa">Fuente de grasa</option><option value="otro">Otro</option></select>'
        +'<span class="dnet">'+ETIQUETAS.map(e=>'<label><input type="checkbox" data-nfe="'+esc(e)+'"> '+esc(e)+'</label>').join('')+'</span>'
        +'<button data-dncrea="'+k+'">Crear alimento</button></div>'; });
      if(!abierta) der+='<div class="dnalts"><button data-dnabre="'+ci+'|'+li+'">o bien: '+l.alts.slice(1).map(a=>esc(a.txt||'…')+(a.cant!==''&&a.cant!=null?' '+String(a.cant).replace('.',',')+' '+dnUd(a.alim):'')).join(' · ')+' <span>▸ editar</span></button></div>';
      else if(l.alts.length>1) der+='<div class="dnalts"><button data-dncierra="'+ci+'|'+li+'"><span>▾ plegar alternativas</span></button></div>';
      if(DN.sugK===ci+'|'+li){ const sg=dnSugeridas(l,DN.cat,DN.ficha);
        if(sg.length) der+='<div class="dnsug"><span>Alternativas del mismo grupo:</span>'+sg.map((x,si)=>'<button data-dnsug="'+ci+'|'+li+'|'+si+'">+ '+esc(x.alim.nombre)+' '+n1(x.eq.cant,1)+' '+dnUd(x.alim)+'</button>').join('')+'<button data-dnsugno="1" title="Cerrar">✕</button></div>'; }
      const ch=l.alts.map(a=>a.alim&&dnChoca(a.alim,DN.ficha)).filter(Boolean);
      if(ch.length) der+='<div class="dnchoca">Choca con su ficha: '+esc(ch.join(', '))+'</div>'; });
    der+='<div class="dnquick"><input type="text" list="dnCat" data-dnquick="'+ci+'" placeholder="Añadir alimento: escribe y pulsa Intro" autocomplete="off"></div>'
      +dnPieComida(c,ci)+'</div>';
  });
  const opC=sel=>d.comidas.map((c,i)=>'<option value="'+i+'"'+(i===sel?' selected':'')+'>'+esc(c.nombre||('Comida '+(i+1)))+'</option>').join('');
  der+='<div class="mzbar dnbajo"><button id="dnAddC">+ Comida</button><button id="dnAddCPl">Comida desde plantilla</button>'
    +(d.comidas.length>1?menu('rep','Reparto ▾','<button id="dnIgual">Repartir a partes iguales</button><span class="dnperi">Peri-entreno: antes <select id="dnPre">'+opC(DN.pre??0)+'</select> después <select id="dnPost">'+opC(DN.post??Math.min(1,d.comidas.length-1))+'</select><button id="dnPeri">Más hidratos en esas dos</button></span>'):'')
    +'</div>'+(DN.pl&&DN.pl.tipo==='comida'?dnPlHtml():'');
  const instr='<div class="card dninstr"><div class="dntit"><span class="lab" style="margin:0">Instrucciones de la dieta</span><span class="dnsp"></span>'
    +(DN.frases?menu('fr','Añadir frase ▾',dnFrasesHtml(),'dnder dnfrm'):'')+'</div>'
    +'<textarea id="dnNotas" rows="5" maxlength="4000" placeholder="Lo que tiene que saber: horarios, cómo pesar, equivalencias…">'+esc(d.notas||'')+'</textarea></div>';
  const ancho=window.innerWidth>=1400; DN.ancho=ancho;
  // PC: una barra fija con el resumen y los botones; paneles debajo; comidas en columnas; a la derecha reparto, avisos e instrucciones
  const ayuda=izq.match(/<button class="dnayuda"[\s\S]*?<\/button>/), estH='<span class="dnest'+(DN.sucio?' sucio':'')+'" id="dnEst">'+(DN.sucio?'sin guardar':'guardada')+'</span>';
  const insN=String(d.notas||'').split('\n').filter(x=>x.trim()).length;
  const instrPc='<details class="card dninstr dnins2"'+(DN.insAb?' open':'')+' id="dnInsD"><summary><span class="lab" style="margin:0">Instrucciones · '+insN+(insN===1?' línea':' líneas')+'</span></summary>'
    +'<div class="dntit" style="margin-top:8px"><span class="dnsp"></span>'+(DN.frases?menu('fr','Añadir frase ▾',dnFrasesHtml(),'dnder dnfrm'):'')+'</div>'
    +'<textarea id="dnNotas" rows="8" maxlength="4000" placeholder="Lo que tiene que saber: horarios, cómo pesar, equivalencias…">'+esc(d.notas||'')+'</textarea></details>';
  const lado='<div class="dnside"><div class="card" id="dnRep">'+dnRepHtml()+'</div><div id="dnAvs">'+dnAvsHtml()+'</div>'+instrPc+'</div>';
  let h=(ancho?'<div class="dn dnbarw dnbarpc'+(DN.sucio?' sucio':'')+'" id="dnBarPc"><div class="dncnt" id="dnTot">'+dnResumen()+'</div><div class="dntb">'+estH+(ayuda?ayuda[0]:'')+tbH+'</div></div>'
      +'<div class="mz dz dn ancho2">'+(panH?'<div class="dnpan">'+panH+'</div>':'')+'<div class="dnmain"><div class="dnderc">'+der+'</div>'+lado+'</div></div>'
    :'<div class="dn dnbarw">'+res+'</div><div class="mz dz dn">'+izq+der+instr+'</div>')
    +'<datalist id="dnCat">'+dnCatOrden().map(a=>'<option value="'+esc(a.nombre)+'">').join('')+'</datalist>';
  $('gBody').innerHTML=h;
  const B=$('gBody'), Q=x=>[...B.querySelectorAll(x)], K=x=>x.split('|').map(Number);
  const toca=()=>{ DN.sucio=true; DN.msg=null; dnAnota(); dnBorrLuego(); }, re=()=>{ toca(); pintaDN(); };
  dnHist();
  const alt=k=>{ const p=K(k); return d.comidas[p[0]].lineas[p[1]].alts[p[2]]; };
  Q('[data-dncn]').forEach(x=>x.oninput=()=>{ d.comidas[+x.dataset.dncn].nombre=x.value; toca(); dnRefresca(); });
  Q('[data-dnch]').forEach(x=>x.oninput=()=>{ d.comidas[+x.dataset.dnch].hora=x.value; toca(); dnRefresca(); });
  Q('[data-dncu]').forEach(x=>x.onclick=()=>{ const i=+x.dataset.dncu; if(i>0){ d.comidas.splice(i-1,0,d.comidas.splice(i,1)[0]); re(); } });
  Q('[data-dncd]').forEach(x=>x.onclick=()=>{ const i=+x.dataset.dncd; if(i<d.comidas.length-1){ d.comidas.splice(i+1,0,d.comidas.splice(i,1)[0]); re(); } });
  Q('[data-dncx]').forEach(x=>x.onclick=()=>{ if(x.dataset.ok!=='1'){ x.dataset.ok='1'; x.textContent='¿Quitar?'; return; } d.comidas.splice(+x.dataset.dncx,1); if(d.comidas.length) dnPctQuita(d.comidas); re(); });
  Q('[data-dnd]').forEach(x=>x.onchange=()=>{ const p=K(x.dataset.dnd); d.comidas[p[0]].lineas[p[1]].dia=x.value; toca(); dnRefresca(); });
  Q('[data-dna]').forEach(x=>{ const fija=fin=>{ const a=alt(x.dataset.dna), antes=a.alim, era=a.txt; a.txt=x.value.trim(); a.alim=fin?dnBuscaLaxa(DN.cat,a.txt):dnBusca(DN.cat,a.txt); if(a.alim&&fin) a.txt=a.alim.nombre;
      if(a.alim&&(a.cant===''||a.cant==null)&&a.alim.por==='ración') a.cant=1;
      if(a.alim&&a.alim!==antes){ const pk=K(x.dataset.dna), c=d.comidas[pk[0]], l=c.lineas[pk[1]];
        a.auto=false; dnUsa(a.alim);
        if(pk[2]===0){
          // cantidad que llena lo que le falta a la comida de su macro principal, y sus alternativas de siempre
          if(a.cant===''||a.cant==null||a.cantAuto){ const q=dnCantAuto(c,pk[1],a.alim); if(q){ a.cant=q; a.cantAuto=true; } }
          if(dnPonPautadas(l)) DN.sugK=null;
        } else if((a.cant===''||a.cant==null)&&l.alts[0].alim){ const eq=dnEquiv(l.alts[0],a.alim); if(eq) a.cant=eq.cant; } }
      toca(); if(a.alim!==antes||(!a.alim&&a.txt!==era)){ const k=x.dataset.dna, pk=K(k); if(a.alim&&pk[2]===0&&!d.comidas[pk[0]].lineas[pk[1]].alts.some(z=>z.auto)) DN.sugK=pk[0]+'|'+pk[1]; pintaDN(); const q=document.querySelector('[data-dn'+(a.alim?'q':'a')+'="'+k+'"]'); if(q&&a.alim) q.focus(); } };
    x.onchange=()=>fija(true); x.oninput=()=>{ if(dnBusca(DN.cat,x.value)) fija(false); }; });
  const ponQ=x=>{ const a=alt(x.dataset.dnq), pk=K(x.dataset.dnq); a.cant=x.value; a.cantAuto=false;
    if(pk[2]===0){ const l=d.comidas[pk[0]].lineas[pk[1]]; dnSiguePautadas(l);
      l.alts.forEach((z,zi)=>{ if(zi&&z.auto){ const el=document.querySelector('[data-dnq="'+pk[0]+'|'+pk[1]+'|'+zi+'"]'); if(el) el.value=String(z.cant).replace('.',','); } }); }
    else a.auto=false;
    toca(); dnRefresca(); };
  Q('[data-dnq]').forEach(x=>x.oninput=()=>ponQ(x));
  Q('[data-dnalt]').forEach(x=>x.onclick=()=>{ const p=K(x.dataset.dnalt); d.comidas[p[0]].lineas[p[1]].alts.push({alim:null,txt:'',cant:''}); re(); });
  Q('.dnk button').forEach(x=>{ x.tabIndex=-1; });
  const foco=sel=>{ const e=document.querySelector(sel); if(e){ e.focus(); if(e.select) e.select(); } };
  Q('[data-dnq]').forEach(x=>x.onkeydown=e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){ e.preventDefault(); const a=alt(x.dataset.dnq), st=a.alim&&(a.alim.por==='unidad'||a.alim.por==='ración')?0.5:5;
      const v=Math.max(0,dnNum(x.value)+(e.key==='ArrowUp'?st:-st)); x.value=String(Math.round(v*10)/10).replace('.',','); ponQ(x); return; }
    if(e.key!=='Enter') return; e.preventDefault(); const p=K(x.dataset.dnq);
    alt(x.dataset.dnq).cant=x.value; d.comidas[p[0]].lineas.splice(p[1]+1,0,{dia:d.comidas[p[0]].lineas[p[1]].dia,alts:[{alim:null,txt:'',cant:''}]}); re();
    foco('[data-dna="'+p[0]+'|'+(p[1]+1)+'|0"]'); });
  Q('[data-dna]').forEach(x=>x.onkeydown=e=>{ if(e.key!=='Delete'||x.value!=='') return; const p=K(x.dataset.dna), L=d.comidas[p[0]].lineas, a=L[p[1]].alts[p[2]];
    if(a.alim||(a.cant!==''&&a.cant!=null)) return; e.preventDefault();
    L[p[1]].alts.splice(p[2],1); if(!L[p[1]].alts.length) L.splice(p[1],1); re(); foco('[data-dna="'+p[0]+'|'+Math.max(0,p[1]-1)+'|0"]'); });
  dnTeclas();
  const abrePl=async tipo=>{ if(DN.pl&&DN.pl.tipo===tipo){ DN.pl=null; pintaDN(); return; }
    DN.pl={tipo,cargando:true}; pintaDN();
    try{ DN.pl={tipo,lista:(await window.TRACKER_SB.dieta.plantillas(tipo)).map(dnPrepara)}; }catch(e){ DN.pl=null; DN.msg=['bad','No he podido leer: '+esc((e&&e.message)||e)]; }
    pintaDN(); };
  if($('dnPlB')) $('dnPlB').onclick=()=>abrePl('plantilla');
  if($('dnCgB')) $('dnCgB').onclick=()=>abrePl('comida');
  Q('[data-dncg]').forEach(x=>x.onclick=async()=>{ const c=d.comidas[+x.dataset.dncg];
    if(!c.lineas.some(l=>l.alts.some(a=>a.alim))){ DN.msg=['bad','Esa comida está vacía.']; pintaDN(); return; }
    x.disabled=true; x.textContent='Guardando…';
    const ci0=+x.dataset.dncg, nomPl='C'+dnSlot(c,ci0)+' · '+c.lineas.map(l=>l.alts[0]&&l.alts[0].alim?l.alts[0].alim.nombre:'').filter(Boolean).slice(0,3).join(', ');
    try{ await window.TRACKER_SB.dieta.plantillaPon('comida',nomPl,dnAJson({comidas:[c]}),null); DN.msg=['ok','Guardada como plantilla «'+esc(nomPl)+'».']; if(DN.pl&&DN.pl.tipo==='comida') DN.pl=null; DN.cgs=null; if(DN.cpl) DN.cpl=null; }
    catch(e){ DN.msg=['bad','No se ha podido guardar la comida: '+esc((e&&e.message)||e)]; }
    pintaDN(); });
  if(DN.pl&&$('plNo')){ const P=DN.pl;
    $('plNo').onclick=()=>{ DN.pl=null; pintaDN(); };
    if($('plGuarda')) $('plGuarda').onclick=async()=>{ const nom=$('plNom').value.trim(); if(!nom){ $('plNom').focus(); return; }
      if(!d.comidas.some(c=>c.lineas.some(l=>l.alts.some(a=>a.alim)))){ DN.msg=['bad','La dieta está vacía.']; pintaDN(); return; }
      try{ await window.TRACKER_SB.dieta.plantillaPon('plantilla',nom,dnAJson(d),{entreno:Math.round(dnTotDia(d,'entreno').k),descanso:Math.round(dnTotDia(d,'descanso').k)});
        DN.pl=null; DN.msg=['ok','Plantilla «'+esc(nom)+'» guardada.']; }catch(e){ DN.msg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)]; }
      pintaDN(); abrePl('plantilla'); };
    Q('[data-plc]').forEach(x=>x.onclick=()=>{ const v=P.lista[+x.dataset.plc], e=dnEscala(v,DN.obj); P.prev={nombre:v.nombre,dieta:e.dieta,res:e.res}; pintaDN(); });
    if($('plAplica')){ $('plAplica').onclick=()=>{ DN.d=dnCopia(P.prev.dieta); dnPrepara(DN.d); const n=P.prev.nombre; DN.pl=null; d=DN.d; re(); DN.msg=['ok','Cargada la plantilla «'+esc(n)+'», escalada a su objetivo. Revisa y guarda.']; pintaDN(); };
      $('plCancela').onclick=()=>{ P.prev=null; pintaDN(); }; }
    Q('[data-pli]').forEach(x=>x.onclick=()=>{ const v=P.lista[+x.dataset.pli], c0=v.comidas[0]; if(!c0) return;
      const nv=dnCopia(c0); nv.bloq=false; nv.pct={p:0,hc:0,g:0}; d.comidas.push(nv); dnPctNueva(d.comidas,nv);
      const esc2=B.querySelector('[data-pesc="'+x.dataset.pli+'"]'), oc=dnObjComida(nv,DN.obj.entreno);
      if(esc2&&esc2.checked&&oc) d.comidas[d.comidas.length-1]=Object.assign(dnEscalaComida(nv,oc.k),{bloq:false,pct:nv.pct});
      DN.pl=null; re(); DN.msg=['ok','Comida «'+esc(v.nombre)+'» insertada'+(esc2&&esc2.checked&&oc?', escalada a su objetivo':'')+'.']; pintaDN(); });
    Q('[data-plx]').forEach(x=>x.onclick=async()=>{ if(x.dataset.ok!=='1'){ x.dataset.ok='1'; x.textContent='¿Borrar?'; return; }
      try{ await window.TRACKER_SB.dieta.plantillaQuita(P.lista[+x.dataset.plx].id); }catch(e){}
      DN.pl=null; abrePl(P.tipo); }); }
  if($('dnDesde')) $('dnDesde').onchange=()=>{ d.desde=$('dnDesde').value; re(); };
  const nt=$('dnNotas'); if(nt) nt.oninput=()=>{ d.notas=nt.value; toca(); dnRefresca(); };
  const insD=$('dnInsD'); if(insD) insD.ontoggle=()=>{ DN.insAb=insD.open; };
  Q('[data-frp]').forEach(x=>x.onclick=()=>{ const t=DN.frases[+x.dataset.frp].texto; d.notas=(d.notas&&!/\n$/.test(d.notas)?d.notas+'\n':(d.notas||''))+t; re(); });
  Q('[data-frx]').forEach(x=>x.onclick=async()=>{ if(x.dataset.ok!=='1'){ x.dataset.ok='1'; x.textContent='¿Borrar?'; return; }
    try{ await window.TRACKER_SB.dieta.fraseQuita(DN.frases[+x.dataset.frx].id); DN.frases.splice(+x.dataset.frx,1); }catch(e){} pintaDN(); });
  if($('dnFrOk')) $('dnFrOk').onclick=async()=>{ const t=$('dnFrNueva').value.trim(); if(!t) return;
    try{ const f=await window.TRACKER_SB.dieta.frasePon(t); if(f) DN.frases.push(f); }catch(e){ DN.msg=['bad','No se ha podido guardar la frase: '+esc((e&&e.message)||e)]; } pintaDN(); };
  if($('dnProgVer')) $('dnProgVer').onclick=()=>{ if(DN.sucio&&$('dnProgVer').dataset.ok!=='1'){ $('dnProgVer').dataset.ok='1'; $('dnProgVer').textContent='Hay cambios sin guardar: ¿cargarla igual?'; return; }
    const v=dnPrepara(dnCopia(DN.prog)); v.desde=String(DN.prog.vigente_desde).slice(0,10); v.notas=v.notas||''; DN.d=v; d=DN.d; re(); DN.msg=['ok','Editando la próxima dieta. Al guardar, sustituye a la programada.']; pintaDN(); };
  if($('dnProgNo')) $('dnProgNo').onclick=async()=>{ const b=$('dnProgNo'); if(b.dataset.ok!=='1'){ b.dataset.ok='1'; b.textContent='¿Seguro? Se borra la programada'; return; }
    try{ await window.TRACKER_SB.dieta.programadaQuita(DN.prog.id); DN.prog=null; DN.msg=['ok','Cancelada la dieta programada. Sigue la de ahora.']; }catch(e){ DN.msg=['bad','No se ha podido cancelar: '+esc((e&&e.message)||e)]; } pintaDN(); };
  if($('dnPdf')) $('dnPdf').onclick=()=>{ const w=window.open('','_blank'); if(!w){ DN.msg=['bad','El navegador ha bloqueado la ventana: permite las ventanas emergentes.']; pintaDN(); return; }
    w.document.open(); w.document.write(dnPdfHtml(F.nombre,d,DN.obj,d.desde||null)); w.document.close(); setTimeout(()=>{ try{ w.focus(); w.print(); }catch(e){} },300); };
  if($('dnCompB')) $('dnCompB').onclick=()=>{ if(DN.comp){ DN.comp=null; pintaDN(); return; } const e=Math.min(7,Math.max(0,+((DN.ficha||{}).dias_entreno)||0)); DN.comp={dias:{entreno:e,descanso:7-e,alto:0}}; pintaDN(); };
  if(DN.comp&&$('cpNo')){ $('cpNo').onclick=()=>{ DN.comp=null; pintaDN(); };
    Q('[data-cpd]').forEach(x=>x.onchange=()=>{ DN.comp.dias[x.dataset.cpd]=Math.max(0,Math.min(7,Math.round(dnNum(x.value)))); pintaDN(); });
    $('cpCopia').onclick=async()=>{ const t='Compra semanal · '+F.nombre+'\n\n'+dnCompraSeccTxt(dnCompraSecc(d,DN.comp.dias)); try{ await navigator.clipboard.writeText(t); $('cpCopia').textContent='Copiada'; }catch(e){ $('cpCopia').textContent='No se pudo copiar'; } };
    $('cpPdf').onclick=()=>{ const w=window.open('','_blank'); if(!w) return; const S=dnCompraSecc(d,DN.comp.dias);
      w.document.open(); w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Compra · '+esc(F.nombre)+'</title><style>body{font-family:system-ui,sans-serif;margin:28px;font-size:14px}li{margin:4px 0}</style></head><body><h2>Compra semanal · '+esc(F.nombre)+'</h2>'+S.map(z=>'<h3>'+z[0]+'</h3><ul>'+dnCompraTxt(z[1]).split('\n').map(x=>'<li>'+esc(x.slice(2))+'</li>').join('')+'</ul>').join('')+'</body></html>'); w.document.close(); setTimeout(()=>{ try{ w.print(); }catch(e){} },300); }; }
  Q('[data-dnsug]').forEach(x=>x.onclick=()=>{ const p=K(x.dataset.dnsug), L=d.comidas[p[0]].lineas[p[1]], sg=dnSugeridas(L,DN.cat,DN.ficha)[p[2]]; if(!sg) return;
    L.alts.push({alim:sg.alim,txt:sg.alim.nombre,cant:sg.eq.cant}); re(); });
  Q('[data-dnsugno]').forEach(x=>x.onclick=()=>{ DN.sugK=null; pintaDN(); });
  if($('dnCatB')) $('dnCatB').onclick=()=>{ DN.catOn=!DN.catOn; pintaDN(); };
  if(DN.catOn&&$('caNo')){ $('caNo').onclick=()=>{ DN.catOn=false; pintaDN(); };
    const guarda=async(i,campos,el)=>{ try{ await window.TRACKER_SB.dieta.alimentoCambia(DN.cat[i].id,campos); Object.assign(DN.cat[i],campos); el.style.borderColor='var(--acc)'; }
      catch(e){ el.style.borderColor='var(--bad)'; el.title=(e&&e.message)||String(e); } };
    Q('[data-cag]').forEach(x=>x.onchange=()=>guarda(+x.dataset.cag,{grupo:x.value||null},x));
    Q('[data-cae]').forEach(x=>x.onchange=()=>guarda(+x.dataset.cae,{etiquetas:x.value.split(',').map(t=>t.trim().toLowerCase()).filter(Boolean)},x)); }
  if($('dnVerB')) $('dnVerB').onclick=async()=>{ if(DN.vers){ DN.vers=null; pintaDN(); return; }
    DN.vers={cargando:true}; pintaDN();
    try{ const T=window.TRACKER_SB.dieta, l=await T.versiones(DN.pid), vig=await T.vigente(DN.pid);
      DN.vers={lista:l,vig:vig,a:Math.min(1,l.length-1),b:0}; }catch(e){ DN.vers=null; DN.msg=['bad','No he podido leer las versiones: '+esc((e&&e.message)||e)]; }
    pintaDN(); };
  if(DN.vers&&$('vNo')){ $('vNo').onclick=()=>{ DN.vers=null; pintaDN(); };
    if($('vA')){ $('vA').onchange=()=>{ DN.vers.a=+$('vA').value; pintaDN(); }; $('vB').onchange=()=>{ DN.vers.b=+$('vB').value; pintaDN(); }; }
    Q('[data-vres]').forEach(x=>x.onclick=()=>{ if(x.dataset.ok!=='1'){ x.dataset.ok='1'; x.textContent='¿Cargarla en el editor?'; return; }
      const v=JSON.parse(JSON.stringify(DN.vers.lista[+x.dataset.vres]));
      v.comidas.forEach(c=>{ c.lineas.forEach(l=>l.alts.forEach(a=>{ a.txt=a.alim?a.alim.nombre:''; })); c.bloq=!!c.bloqueada;
        c.pct=(c.obj_prot!=null&&c.obj_hc!=null&&c.obj_grasa!=null)?{p:+c.obj_prot,hc:+c.obj_hc,g:+c.obj_grasa}:null; });
      if(v.comidas.length) dnPctIni(v.comidas);
      const f=dnFecha(v); DN.d=v; DN.vers=null; d=DN.d; re(); DN.msg=['ok','Cargada la versión del '+f+'. Al guardar se crea una versión nueva; no se borra ninguna.']; pintaDN(); }); }
  if($('dnAjB')) $('dnAjB').onclick=()=>{ DN.aj=DN.aj?null:{dia:'entreno',txt:'',m:['hc','g'],plan:null}; pintaDN(); };
  if($('ajVer')){ const lee=()=>{ DN.aj.dia=$('ajDia').value; DN.aj.txt=$('ajK').value; DN.aj.m=Q('[data-ajm]').filter(x=>x.checked).map(x=>x.dataset.ajm); };
    $('ajVer').onclick=()=>{ lee(); DN.aj.plan=dnAjustePlan(d,DN.aj.dia,DN.aj.txt,DN.aj.m); pintaDN(); };
    $('ajK').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); $('ajVer').click(); } };
    $('ajNo').onclick=()=>{ DN.aj=null; pintaDN(); };
    if($('ajOk')) $('ajOk').onclick=()=>{ dnAjusteAplica(d,DN.aj.plan); DN.aj=null; re(); }; }
  if($('dnED')) $('dnED').onclick=()=>{ const b=$('dnED');
    if(dnHayDescanso(d)&&b.dataset.ok!=='1'){ b.dataset.ok='1'; b.textContent='Ya hay líneas de descanso: se sustituyen. ¿Seguro?'; return; }
    const n=dnCopiaED(d); re(); DN.msg=n?['ok',n+(n===1?' línea copiada':' líneas copiadas')+' de entreno a descanso. Ajusta ahora las cantidades de descanso.']:['bad','No hay líneas marcadas como «Entreno» que copiar.']; pintaDN(); };
  Q('[data-dneq]').forEach(x=>x.onclick=()=>{ const p=K(x.dataset.dneq), L=d.comidas[p[0]].lineas[p[1]], a=L.alts[p[2]], r=dnEquiv(L.alts[0],a.alim);
    if(!r){ x.textContent='Sin dato'; return; } a.cant=r.cant; re(); });
  Q('[data-dnx]').forEach(x=>x.onclick=()=>{ const p=K(x.dataset.dnx), L=d.comidas[p[0]].lineas; L[p[1]].alts.splice(p[2],1); if(!L[p[1]].alts.length) L.splice(p[1],1); re(); });
  Q('[data-dnquick]').forEach(x=>{ const mete=()=>{ const t=x.value.trim(); if(!t||x.dataset.hecho) return; x.dataset.hecho='1'; const ci=+x.dataset.dnquick, c=d.comidas[ci];
      const al=dnBuscaLaxa(DN.cat,t), a={alim:al,txt:al?al.nombre:t,cant:''}, l={dia:'ambos',alts:[a]};
      c.lineas=c.lineas.filter(z=>z.alts.some(y=>y.alim||y.txt)); c.lineas.push(l);
      if(al){ dnUsa(al); if(al.por==='ración') a.cant=1; const q=dnCantAuto(c,c.lineas.length-1,al); if(q){ a.cant=q; a.cantAuto=true; } dnPonPautadas(l); }
      re(); const q=document.querySelector(al?'[data-dnq="'+ci+'|'+(c.lineas.length-1)+'|0"]':'[data-dnquick="'+ci+'"]'); if(q){ q.focus(); if(q.select) q.select(); } };
    x.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); mete(); } };
    x.onchange=()=>{ if(dnBusca(DN.cat,x.value)) mete(); }; });
  Q('[data-dncrea]').forEach(x=>x.onclick=async()=>{ const k=x.dataset.dncrea, a=alt(k), box=B.querySelector('[data-dnnew="'+k+'"]'), v={};
    box.querySelectorAll('[data-nf]').forEach(i=>{ v[i.dataset.nf]=i.value; });
    if(v.kcal.trim()===''){ box.querySelector('[data-nf="kcal"]').focus(); return; }
    x.disabled=true; x.textContent='Creando…';
    const et=[...box.querySelectorAll('[data-nfe]')].filter(i=>i.checked).map(i=>i.dataset.nfe);
    try{ const n=await window.TRACKER_SB.dieta.alimentoPon({nombre:a.txt,por:v.por,kcal:dnNum(v.kcal),prot:dnNum(v.prot),hc:dnNum(v.hc),grasa:dnNum(v.grasa),grupo:v.grupo||null,etiquetas:et});
      DN.cat.push(n); DN.cat.sort((p,q)=>p.nombre.localeCompare(q.nombre,'es'));
      d.comidas.forEach(c=>c.lineas.forEach(l=>l.alts.forEach(z=>{ if(!z.alim&&z.txt&&dnBusca([n],z.txt)) z.alim=n; })));
      re(); }catch(e){ DN.msg=['bad','No se ha podido crear el alimento: '+esc((e&&e.message)||e)]; pintaDN(); } });
  /* Los botones y los campos del pie viven en un trozo que se repinta solo al
     teclear, así que hay que poder volver a atarlos cada vez. */
  DN.ataPie=()=>{
    Q('.dnpie [data-menu]').forEach(x=>x.onclick=e=>{ e.stopPropagation(); DN.menu=DN.menu===x.dataset.menu?null:x.dataset.menu; pintaDN(); });
    /* El camino inverso: lo que ahora suman los alimentos pasa a ser el pautado
       de esa comida; queda fijada y las demás se reparten el resto del día. */
    Q('[data-dnpau]').forEach(x=>x.onclick=()=>{
      const ci=+x.dataset.dnpau, c=d.comidas[ci], t=dnTotComida(c,'entreno'), O=DN.obj.entreno||{};
      const tot={p:+O.prot||0,hc:+O.hc||0,g:+O.grasa||0};
      if(!(tot.p>0||tot.hc>0||tot.g>0)){ DN.msg=['bad','Falta el objetivo del día: ponlo aquí arriba, en «Cambiar su objetivo».']; pintaDN(); return; }
      if(!(t.k>0)){ DN.msg=['bad','Esa comida no suma nada todavía.']; pintaDN(); return; }
      DNM.forEach(m=>{ if(tot[m]>0) dnPctPon(d.comidas,ci,m,t[m]/tot[m]*100); });
      c.bloq=true; DNM.forEach(m=>dnRellena(d.comidas,m,c)); toca();
      DN.msg=['ok','«'+esc(c.nombre||('Comida '+(ci+1)))+'»: pautado lo que suma ('+n1(t.k)+' kcal · P '+n1(t.p,1)+' · HC '+n1(t.hc,1)+' · G '+n1(t.g,1)+') y queda fijada.'];
      pintaDN(); });
    Q('[data-dnaju]').forEach(x=>x.onclick=()=>{ const c=d.comidas[+x.dataset.dnaju];
      if(!DN_DIAS().some(y=>dnObjComida(c,DN.obj[y[0]]))){ DN.msg=['bad','Esa comida no tiene pautado: pon el objetivo del día en su Ficha.']; pintaDN(); return; }
      const n=dnAjustaComida(c); toca();
      DN.msg=n?['ok','«'+esc(c.nombre)+'» ajustada a lo pautado. Ctrl+Z para deshacer.']:['bad','No hay cantidades que ajustar en esa comida.']; pintaDN(); });
    Q('[data-dnred]').forEach(x=>x.onclick=()=>{ const c=d.comidas[+x.dataset.dnred], n=dnRedondeaComida(c); toca();
      DN.msg=n?['ok','«'+esc(c.nombre)+'»: '+n+(n===1?' cantidad redondeada':' cantidades redondeadas')+'. Ctrl+Z para deshacer.']
        :['ok','En «'+esc(c.nombre)+'» ya estaban todas en números redondos.']; pintaDN(); });
    // Pautado de la comida escrito a mano (kcal o gramos): se convierte a % del día
    Q('[data-dno]').forEach(x=>x.onchange=()=>{
      const k=x.dataset.dno.split('|'), ci=+k[0], campo=k[1], v=dnNum(x.value), O=DN.obj.entreno||{};
      const c=d.comidas[ci];
      if(campo==='k'){
        const ac=dnObjComida(c,O); if(!ac||!(ac.k>0)||!(v>0)){ x.blur(); dnRefresca(); return; }
        const f=v/ac.k;
        DNM.forEach(m=>dnPctPon(d.comidas,ci,m,(c.pct[m]||0)*f));
      } else {
        const tot=+O[campo==='p'?'prot':campo==='hc'?'hc':'grasa']||0;
        if(!(tot>0)){ x.blur(); dnRefresca(); return; }
        dnPctPon(d.comidas,ci,campo,v/tot*100);
      }
      // Lo que escribes a mano manda: la comida queda fijada y las demás que no
      // lo estén se reparten lo que falta.
      const fijadaAhora=!c.bloq; if(fijadaAhora) c.bloq=true;
      DNM.forEach(m=>dnRellena(d.comidas,m,c));
      toca();
      if(fijadaAhora){ DN.msg=['ok','«'+esc(c.nombre||('Comida '+(ci+1)))+'» queda fijada en lo que has escrito; las demás se reparten el resto. Toca el candado para soltarla.']; pintaDN(); }
      else { x.blur(); dnRefresca(); } });
  };
  DN.ataPie();
  if($('dnPilAv')) $('dnPilAv').onclick=()=>{ DN.barAv=!DN.barAv; pintaDN(); };
  if($('dnPilObj')) $('dnPilObj').onclick=()=>{ DN.barObj=!DN.barObj; pintaDN(); };
  Q('[data-dndia]').forEach(x=>x.onclick=()=>{ DN.barDia=x.dataset.dndia; pintaDN(); });
  const abreCpl=async ci=>{ if(DN.cpl&&DN.cpl.ci===ci){ DN.cpl=null; pintaDN(); return; }
    DN.cpl={ci,cargando:true}; pintaDN();
    try{ if(!DN.cgs) DN.cgs=(await window.TRACKER_SB.dieta.plantillas('comida')).map(dnPrepara); DN.cpl={ci,lista:DN.cgs,todas:false}; }
    catch(e){ DN.cpl=null; DN.msg=['bad','No he podido leer las plantillas: '+esc((e&&e.message)||e)]; }
    pintaDN(); };
  Q('[data-dncpl]').forEach(x=>x.onclick=()=>abreCpl(+x.dataset.dncpl));
  Q('[data-cplno]').forEach(x=>x.onclick=()=>{ DN.cpl=null; pintaDN(); });
  Q('[data-cpltodas]').forEach(x=>x.onclick=()=>{ DN.cpl.todas=true; pintaDN(); });
  Q('[data-cplu]').forEach(x=>x.onclick=()=>{ const v=DN.cpl.lista[+x.dataset.cplu], c0=v&&v.comidas[0], c=d.comidas[DN.cpl.ci]; if(!c0||!c) return;
    c.lineas=dnCopia(c0.lineas); c.lineas.forEach(l=>l.alts.forEach(a=>{ a.txt=a.alim?a.alim.nombre:''; }));
    const aj=dnAjustaComida(c); DN.cpl=null; re();
    DN.msg=['ok','«'+esc(c.nombre)+'» rellenada con «'+esc(v.nombre)+'»'+(aj?' y ajustada a su objetivo':' (sin objetivo: tal cual)')+'. Ctrl+Z para deshacer.']; pintaDN(); });
  Q('[data-cplx]').forEach(x=>x.onclick=async()=>{ if(x.dataset.ok!=='1'){ x.dataset.ok='1'; x.textContent='¿Borrar?'; return; }
    try{ await window.TRACKER_SB.dieta.plantillaQuita(DN.cpl.lista[+x.dataset.cplx].id); }catch(e){}
    const ci=DN.cpl.ci; DN.cgs=null; DN.cpl=null; abreCpl(ci); });
  $('dnAddC').onclick=()=>{ const nv={nombre:'Comida '+(d.comidas.length+1),hora:'',bloq:false,pct:{p:0,hc:0,g:0},lineas:[{dia:'ambos',alts:[{alim:null,txt:'',cant:''}]}]};
    d.comidas.push(nv); dnPctNueva(d.comidas,nv); re(); };
  Q('[data-dnp]').forEach(x=>x.onchange=()=>{ const k=x.dataset.dnp.split('|'); dnPctPon(d.comidas,+k[0],k[1],dnNum(x.value)); toca(); x.blur(); dnRefresca(); });
  Q('[data-dnlock]').forEach(x=>x.onclick=()=>{ const c=d.comidas[+x.dataset.dnlock]; c.bloq=!c.bloq; re(); });
  if($('dnIgual')) $('dnIgual').onclick=()=>{ dnPctIgual(d.comidas); re(); };
  if($('dnPeri')){ $('dnPre').onchange=()=>{ DN.pre=+$('dnPre').value; }; $('dnPost').onchange=()=>{ DN.post=+$('dnPost').value; };
    $('dnPeri').onclick=()=>{ DN.preFija=true; DN.pre=+$('dnPre').value; DN.post=+$('dnPost').value; dnPctPeri(d.comidas,DN.pre,DN.post); re(); }; }
  $('dnSave').onclick=async()=>{
    d.comidas.forEach(c=>{ c.lineas=c.lineas.map(l=>({dia:l.dia,alts:l.alts.filter(a=>a.alim||a.txt)})).filter(l=>l.alts.length); });
    const er=dnErrores(d); if(er.length){ DN.msg=['bad',er.slice(0,6).map(esc).join('<br>')]; pintaDN(); return; }
    if(!DN.qc){ const base=JSON.parse(DN.base||'{"comidas":[]}'), nueva=DN.nueva||!base.comidas.length, c=dnCompara(base,d);
      DN.qc={c,nueva,avisa:true,txt:dnCambiosTxt(c,nueva)}; DN.menu=null; pintaDN(); const q=$('qcOk'); if(q) q.scrollIntoView({block:'center'}); return; }
    const avisa=DN.qc.avisa, txt=avisa?String(DN.qc.txt||'').trim():''; DN.qc=null;
    const b=$('dnSave'); b.disabled=true; b.textContent='Guardando…';
    try{ const j=dnAJson(d); j.cambios=txt; const r=await window.TRACKER_SB.dieta.guarda(DN.pid,j); DN.sucio=false; DN.base=JSON.stringify(d); DN.nueva=false; DN.borr=null; dnBorrPon();
      DN.msg=['ok',(r.programada?'Dieta programada desde el '+new Date(r.desde).toLocaleDateString('es-ES')+': '+r.comidas+' comidas y '+r.items+' líneas. Hasta ese día sigue la de ahora.':'Dieta guardada: '+r.comidas+' comidas y '+r.items+' líneas. Ya la tiene en su app.')+(txt?' Le saldrá el aviso de que ha cambiado.':'')];
      if(r.programada){ try{ const pre=await window.TRACKER_SB.dieta.lee(DN.F.id,DN.F.correos); DN.prog=pre.programada; }catch(e){} } }
    catch(e){ DN.msg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)]; }
    pintaDN(); };
  $('dnVer').onclick=()=>{ if(DN.sucio){ DN.msg=['bad','Guarda antes la dieta para verla como la ve.']; pintaDN(); return; } const F2=DN.F; DN=null; goDieta('gest',{id:F2.id,name:F2.nombre,servicio:F2.servicio}); };
  // ---- menús desplegables
  Q('[data-menu]').forEach(x=>x.onclick=e=>{ e.stopPropagation(); DN.menu=DN.menu===x.dataset.menu?null:x.dataset.menu; pintaDN();
    const f=document.querySelector('.dnmenuc input'); if(f&&DN.menu==='fr') f.focus(); });
  if($('dnTxt')) $('dnTxt').onclick=async()=>{ try{ await navigator.clipboard.writeText(dnTexto(F.nombre,d,DN.obj)); DN.msg=['ok','Dieta copiada como texto.']; }catch(e){ DN.msg=['bad','No se ha podido copiar.']; } DN.menu=null; pintaDN(); };
  // ---- duplicar comida
  Q('[data-dncdup]').forEach(x=>x.onclick=()=>{ const i=+x.dataset.dncdup, nv=dnReata(dnCopia(d.comidas[i])); nv.nombre=(nv.nombre||'Comida')+' (copia)'; nv.bloq=false; nv.pct={p:0,hc:0,g:0};
    d.comidas.splice(i+1,0,nv); dnPctNueva(d.comidas,nv); DN.menu=null; re(); });
  // ---- alternativas plegadas
  Q('[data-dnabre]').forEach(x=>x.onclick=()=>{ (DN.abre=DN.abre||{})[x.dataset.dnabre]=1; pintaDN(); });
  Q('[data-dncierra]').forEach(x=>x.onclick=()=>{ if(DN.abre) delete DN.abre[x.dataset.dncierra]; pintaDN(); });
  // ---- arrastrar líneas y comidas
  Q('[data-dnldrag]').forEach(x=>x.ondragstart=e=>{ const p=K(x.dataset.dnldrag); DN.drag={t:'l',ci:p[0],li:p[1]}; e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain','l'); }catch(_){} });
  Q('[data-dncdrag]').forEach(x=>x.ondragstart=e=>{ DN.drag={t:'c',ci:+x.dataset.dncdrag}; e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain','c'); }catch(_){} });
  const sobre=(el,on)=>el.classList.toggle('dndrop',on);
  Q('[data-dnrow]').forEach(r=>{ r.ondragover=e=>{ if(DN.drag&&DN.drag.t==='l'){ e.preventDefault(); sobre(r,true); } }; r.ondragleave=()=>sobre(r,false);
    r.ondrop=e=>{ const g=DN.drag; if(!g||g.t!=='l') return; e.preventDefault(); e.stopPropagation(); const p=K(r.dataset.dnrow);
      const l=d.comidas[g.ci].lineas.splice(g.li,1)[0]; let li=p[1]; if(g.ci===p[0]&&g.li<li) li--; d.comidas[p[0]].lineas.splice(li,0,l); DN.drag=null; re(); }; });
  Q('[data-dncard]').forEach(r=>{ r.ondragover=e=>{ if(DN.drag){ e.preventDefault(); sobre(r,true); } }; r.ondragleave=e=>{ if(!r.contains(e.relatedTarget)) sobre(r,false); };
    r.ondrop=e=>{ const g=DN.drag; if(!g) return; e.preventDefault(); const ci=+r.dataset.dncard;
      if(g.t==='c'){ if(g.ci!==ci) d.comidas.splice(ci,0,d.comidas.splice(g.ci,1)[0]); }
      else { const l=d.comidas[g.ci].lineas.splice(g.li,1)[0]; d.comidas[ci].lineas.push(l); }
      DN.drag=null; re(); }; });
  // ---- biblioteca, comparar, equivalencias
  if($('dnAddCPl')) $('dnAddCPl').onclick=()=>abrePl('comida');
  if($('dnCmpB')) $('dnCmpB').onclick=()=>{ DN.cmpOn=!DN.cmpOn; DN.menu=null; pintaDN(); };
  if($('cmNo')) $('cmNo').onclick=()=>{ DN.cmpOn=false; pintaDN(); };
  if($('dnEqB')) $('dnEqB').onclick=()=>{ DN.eqOn=!DN.eqOn; DN.menu=null; pintaDN(); };
  if(DN.eqOn&&$('eqNo')){ $('eqNo').onclick=()=>{ DN.eqOn=false; pintaDN(); };
    Q('[data-eqx]').forEach(x=>x.onclick=async()=>{ const e=DN.eqs[+x.dataset.eqx]; try{ await window.TRACKER_SB.dieta.equivalenciaQuita(e.id); DN.eqs.splice(+x.dataset.eqx,1); }catch(er){ DN.msg=['bad','No se ha podido quitar: '+esc((er&&er.message)||er)]; } pintaDN(); });
    $('eqOk').onclick=async()=>{ const b=dnBuscaLaxa(DN.cat,$('eqBase').value), a=dnBuscaLaxa(DN.cat,$('eqAlt').value), f=dnNum($('eqF').value);
      if(!b){ $('eqBase').focus(); return; } if(!a||a.id===b.id){ $('eqAlt').focus(); return; } if(!(f>0&&f<100)){ $('eqF').focus(); return; }
      try{ const n=await window.TRACKER_SB.dieta.equivalenciaPon(b.id,a.id,f); DN.eqs=DN.eqs.filter(x=>!(x.base_id===b.id&&x.alt_id===a.id)); if(n) DN.eqs.push(n); DN.msg=['ok','Equivalencia guardada: '+esc(b.nombre)+' = '+esc(a.nombre)+' × '+String(f).replace('.',',')+'.']; }
      catch(er){ DN.msg=['bad','No se ha podido guardar: '+esc((er&&er.message)||er)]; } pintaDN(); }; }
  // ---- borrador recuperado
  if($('dnBorrNo')) $('dnBorrNo').onclick=()=>{ DN.d=dnReata(JSON.parse(DN.base)); d=DN.d; DN.sucio=false; DN.borr=null; DN.h=null; dnBorrPon(); pintaDN(); };
  // ---- «qué cambia»
  if(DN.qc&&$('qcOk')){ $('qcAvisa').onchange=()=>{ DN.qc.avisa=$('qcAvisa').checked; $('qcTxt').disabled=!DN.qc.avisa; };
    $('qcTxt').oninput=()=>{ DN.qc.txt=$('qcTxt').value; };
    $('qcOk').onclick=()=>$('dnSave').click(); $('qcNo').onclick=()=>{ DN.qc=null; pintaDN(); }; }
  // ---- frases: buscador
  if($('dnFrQ')) $('dnFrQ').oninput=()=>{ const q=sinTilde($('dnFrQ').value).trim(); Q('[data-frtxt]').forEach(x=>{ x.style.display=!q||x.dataset.frtxt.indexOf(q)>=0?'':'none'; }); };
  if($('dnFrNueva')) $('dnFrNueva').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); $('dnFrOk').click(); } };
  const v=$('mzVolver'); if(v) v.onclick=()=>{ const id=DN&&DN.F.id; DN=null; gestFicha=id||''; gestUsuarios(false); };
  pintaGastoDieta(F);
}
async function dietaAbre(F){
  // Quien está en la base y no tiene dieta en su hoja usa el editor nuevo
  DN=null; const TD=window.TRACKER_SB;
  if(TD&&TD.dieta&&TD.activo&&TD.activo()&&!F.fijo&&(F.correos||[]).length){
    $('ttl').textContent=F.nombre; $('sub').textContent='Gestor · Dieta'; $('gBody').innerHTML='<div class="msg">Leyendo su dieta…</div>';
    let pre=null; try{ pre=await TD.dieta.lee(F.id,F.correos); }catch(e){}
    if(pre&&pre.pid){
      if(pre.dieta||!F.hoja) return dietaNuevaAbre(F,pre);
      let rr=null; try{ rr=await api({action:'g_dieta_lee',perfil:F.id},60000); }catch(e){}
      if(rr&&!(rr.rows||[]).some(x=>String(x[0]||'').charAt(0)!=='@'&&String(x[2]||'').trim())) return dietaNuevaAbre(F,pre);
    }
  }
  DZ={F:F,o:null,base:'',sucio:false,msg:null,modo:'entreno',conflicto:null};
  $('ttl').textContent=F.nombre; $('sub').textContent='Gestor · Dieta';
  $('gBody').innerHTML='<div class="msg">Leyendo su dieta…</div>';
  let r;
  try{ r=await api({action:'g_dieta_lee',perfil:F.id},60000); }
  catch(e){ $('gBody').innerHTML='<div class="msg bad">No he podido leer la dieta: '+esc((e&&e.message)||e)+'.</div>'+mzVolverBtn(); dzVolverOn(); return; }
  if(!DZ||DZ.F.id!==F.id) return;
  DZ.o=dzDesdeFilas(r.rows); DZ.base=r.base;
  try{ const loc=(JSON.parse(localStorage.getItem(DIETAEK)||'{}')||{})[F.id];
    if(loc&&loc.o){ DZ.o=loc.o; DZ.sucio=true;
      DZ.msg=['ok','He recuperado los cambios sin guardar que dejaste en este ordenador.'+(loc.base!==r.base?' <b>Ojo</b>: la hoja ha cambiado desde entonces; si guardas te avisaré.':'')];
      if(loc.base!==r.base) DZ.base=loc.base; } }catch(e){}
  pintaDieta();
}
function dzVolverOn(){ const b=$('mzVolver'); if(b) b.onclick=()=>{ dzGuardaLocal(); const id=DZ&&DZ.F.id; DZ=null; gestFicha=id||''; gestUsuarios(false); }; }
function dzTotales(o,modo){
  const filas=dzAFilas(o), tabla=tablaKcal(filas);
  let k=0, sin=0, conM=true; const M=[0,0,0];
  o.bloques.forEach(b=>{ if(esCardio(b.n)) return; b.l.forEach(x=>{
    if(!(x.d===''||x.d===modo)) return;
    const t=x.alts?(x.alts[0]?x.alts[0].t:''):x.t; if(!t) return;
    const r=kcalLinea(t,tabla); if(!r) return;
    if(r.k===null){ sin++; return; }
    k+=r.k; if(r.m) r.m.forEach((v,i)=>M[i]+=v); else if(r.k>0) conM=false; }); });
  return {k:k,m:conM?M:null,sin:sin,tabla:tabla};
}
function dzKc(t,tabla){
  if(!t||!tabla.length) return '';
  const r=kcalLinea(t,tabla); if(!r) return '';
  if(r.k===null) return '<span class="kc nd">sin dato</span>';
  return r.k>0?'<span class="kc">'+kfmt(r.k)+' kcal</span>':'';
}
function dzCabecera(){
  const o=DZ.o, te=dzTotales(o,'entreno'), td=dzTotales(o,'descanso');
  const caja=(nom,t)=>'<div class="dztot"><div class="k1"><b>≈ '+kfmt(t.k)+'</b> kcal <span>'+nom+'</span></div>'
    +(t.m?'<div class="km">'+macTxt(t.m)+'</div>':'')+(t.sin?'<div class="nd">'+t.sin+(t.sin===1?' línea':' líneas')+' sin dato</div>':'')+'</div>';
  return caja('Día de entreno',te)+caja('Día de descanso',td);
}
function dzRefresca(){
  const box=$('dzTot'); if(box) box.innerHTML=dzCabecera();
  const tabla=tablaKcal(dzAFilas(DZ.o));
  [...document.querySelectorAll('[data-kc]')].forEach(el=>{ const p=el.dataset.kc.split('|'), b=DZ.o.bloques[+p[0]], x=b&&b.l[+p[1]]; if(!x) return;
    const t=p[2]!==undefined&&x.alts?(x.alts[+p[2]]||{}).t:x.t; el.innerHTML=dzKc(t,tabla); });
  const s=$('dzSave'); if(s) s.textContent=DZ.sucio?'Guardar dieta':'Guardada';
}
function dzSucio(){ DZ.sucio=true; dzGuardaLocal(); dzRefresca(); }
function pintaDieta(){
  if(!DZ||!DZ.o) return;
  const o=DZ.o, F=DZ.F, tabla=tablaKcal(dzAFilas(o)), msg=DZ.msg?'<div class="gmsg '+DZ.msg[0]+'" id="dzMsg">'+DZ.msg[1]+'</div>':'';
  const mv=(k,i)=>'<span class="mzac"><button data-'+k+'up="'+i+'" title="Subir">↑</button><button data-'+k+'dn="'+i+'" title="Bajar">↓</button><button data-'+k+'del="'+i+'" title="Quitar">✕</button></span>';
  let h='<div class="mz dz"><div id="dzGasto"></div><div class="card"><div class="lab">Dieta de '+esc(F.nombre)+'</div>'
    +'<div class="dztots" id="dzTot">'+dzCabecera()+'</div>'
    +'<div class="mzbar"><button class="mzgo" id="dzSave">'+(DZ.sucio?'Guardar dieta':'Guardada')+'</button>'
    +'<button id="dzVer">Ver como la ve</button>'
    +'<span class="mzsep"></span><button id="dzDes" class="'+(DZ.confirma==='des'?'pel':'')+'">'+(DZ.confirma==='des'?'Pulsa otra vez: pierdes los cambios':'Descartar cambios')+'</button></div>'
    +(DZ.conflicto?'<div class="gmsg bad">La hoja ha cambiado desde que abriste el editor (alguien la tocó a mano). '
      +'<div class="mzbar" style="margin-top:8px"><button id="dzCarga">Cargar lo de la hoja (pierdes tus cambios)</button><button id="dzPisa">Guardar igualmente</button></div></div>':'')
    +msg+'<div class="gmsg">Totales con la primera alternativa de cada línea; el cardio no cuenta. Al guardar se hace antes una copia de la dieta anterior en su hoja.</div></div>';
  o.bloques.forEach((b,bi)=>{
    h+='<div class="card dzb"><div class="mzer"><input type="text" class="mzn" data-bn="'+bi+'" maxlength="80" value="'+esc(b.n)+'" placeholder="COMIDA 1, INTRAENTRENO, Cardio, Instrucciones…">'
      +'<input type="text" class="mzl" data-bc="'+bi+'" maxlength="300" value="'+esc(b.c)+'" placeholder="Cuándo (opcional)">'+mv('b',bi)+'</div>';
    b.l.forEach((x,li)=>{
      h+='<div class="dzl"><select data-ld="'+bi+'|'+li+'">'+DZ_DIA.map(d=>'<option value="'+d[0]+'"'+(d[0]===x.d?' selected':'')+'>'+d[1]+'</option>').join('')+'</select><div class="dzc">';
      if(x.alts){
        x.alts.forEach((a,ai)=>{ h+='<div class="dza"><input type="text" class="dze" data-ae="'+bi+'|'+li+'|'+ai+'" maxlength="40" value="'+esc(a.raw?'':a.e)+'" placeholder="Opción">'
          +'<input type="text" data-at="'+bi+'|'+li+'|'+ai+'" maxlength="400" value="'+esc(a.t)+'" placeholder="80 g de arroz">'
          +'<span data-kc="'+bi+'|'+li+'|'+ai+'">'+dzKc(a.t,tabla)+'</span><button data-adel="'+bi+'|'+li+'|'+ai+'" title="Quitar opción">✕</button></div>'; });
        h+='<div class="mzac"><button data-aadd="'+bi+'|'+li+'">+ Alternativa</button></div>';
      } else {
        h+='<div class="dza"><input type="text" data-lt="'+bi+'|'+li+'" maxlength="1000" value="'+esc(x.t)+'" placeholder="30 g de proteína iso">'
          +'<span data-kc="'+bi+'|'+li+'">'+dzKc(x.t,tabla)+'</span><button data-lalt="'+bi+'|'+li+'" title="Convertir en alternativas">⇄ Alternativas</button></div>';
      }
      h+='</div><span class="mzac"><button data-lup="'+bi+'|'+li+'" title="Subir">↑</button><button data-ldn="'+bi+'|'+li+'" title="Bajar">↓</button><button data-ldel="'+bi+'|'+li+'" title="Quitar línea">✕</button></span></div>';
    });
    h+='<div class="mzac"><button data-ladd="'+bi+'">+ Línea</button></div></div>';
  });
  h+='<div class="mzac mzadd"><button id="dzBadd">+ Bloque</button></div>';
  // tabla de alimentos
  const sinDato=[]; o.bloques.forEach(b=>b.l.forEach(x=>(x.alts?x.alts.map(a=>a.t):[x.t]).forEach(t=>{ const r=kcalLinea(t,tabla); if(r&&r.k===null&&sinDato.indexOf(t)<0) sinDato.push(t); })));
  h+='<div class="card"><div class="lab">Tabla de alimentos · kcal y macros</div>'
    +'<table class="mzt dzk"><thead><tr><th>Alimento (nombres separados por «;»)</th><th class="kc">kcal</th><th class="mh">HC</th><th class="mp">P</th><th class="mg">G</th><th>Por</th><th></th></tr></thead><tbody>'
    +o.kcal.map((k,i)=>'<tr><td><input type="text" data-kal="'+i+'" value="'+esc(k.al)+'" maxlength="300"></td>'
      +['k','hc','p','g'].map(f=>'<td><input type="text" data-kv="'+i+'|'+f+'" value="'+esc(k[f])+'" maxlength="8" inputmode="decimal"></td>').join('')
      +'<td><select data-ku="'+i+'">'+DZ_POR.map(u=>'<option'+(u===k.u?' selected':'')+'>'+u+'</option>').join('')+(DZ_POR.indexOf(k.u)<0?'<option selected>'+esc(k.u)+'</option>':'')+'</select></td>'
      +'<td><button data-kdel="'+i+'" title="Quitar">✕</button></td></tr>').join('')
    +'</tbody></table><div class="mzac"><button id="dzKadd">+ Alimento</button></div>'
    +(sinDato.length?'<div class="gmsg bad">Sin dato en la tabla ('+sinDato.length+'): '+sinDato.slice(0,8).map(esc).join(' · ')+(sinDato.length>8?' …':'')+'</div>':'')
    +'<div class="gmsg">El nombre debe coincidir con cómo empieza el alimento en la línea, tras la cantidad: «80 g de <b>arroz</b>». Valores por 100 g, 100 ml, unidad o ración.</div></div>';
  h+='<div class="card"><div class="gform"><div style="grid-column:1/-1"><label>Suplementos (se pintan aparte y van al pedido de suplementación) · separados por «;»</label><input type="text" id="dzSup" value="'+esc(o.sup)+'"></div>'
    +'<div style="grid-column:1/-1"><label>Comida que se compra con el pedido mensual (proteína, harinas…) · separados por «;»</label><input type="text" id="dzMen" value="'+esc(o.mensual)+'"></div></div></div>';
  h+=mzVolverBtn()+'</div>';
  $('gBody').innerHTML=h;
  dzVolverOn(); dzEventos();
  pintaGastoDieta(F);
}
function dzEventos(){
  const o=DZ.o, B=$("gBody"), Q=s=>[...B.querySelectorAll(s)], PP=s=>s.split("|").map(Number);
  const re=()=>{ DZ.confirma=''; pintaDieta(); };
  const cambia=()=>{ DZ.sucio=true; dzGuardaLocal(); re(); };
  Q('[data-bn]').forEach(x=>x.oninput=()=>{ o.bloques[+x.dataset.bn].n=x.value; dzSucio(); });
  Q('[data-bc]').forEach(x=>x.oninput=()=>{ o.bloques[+x.dataset.bc].c=x.value; dzSucio(); });
  Q('[data-ld]').forEach(x=>x.onchange=()=>{ const p=PP(x.dataset.ld); o.bloques[p[0]].l[p[1]].d=x.value; dzSucio(); });
  Q('[data-lt]').forEach(x=>x.oninput=()=>{ const p=PP(x.dataset.lt); o.bloques[p[0]].l[p[1]].t=x.value; dzSucio(); });
  Q('[data-ae]').forEach(x=>x.oninput=()=>{ const p=PP(x.dataset.ae), a=o.bloques[p[0]].l[p[1]].alts[p[2]]; a.e=x.value; a.raw=false; dzSucio(); });
  Q('[data-at]').forEach(x=>x.oninput=()=>{ const p=PP(x.dataset.at), a=o.bloques[p[0]].l[p[1]].alts[p[2]]; a.t=x.value; if(a.raw) a.e=a.t; dzSucio(); });
  Q('[data-adel]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.adel), x=o.bloques[p[0]].l[p[1]]; x.alts.splice(p[2],1);
    if(x.alts.length<2){ x.t=x.alts[0]?x.alts[0].t:''; x.alts=null; } cambia(); });
  Q('[data-aadd]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.aadd); o.bloques[p[0]].l[p[1]].alts.push({e:'',t:'',raw:false}); cambia(); });
  Q('[data-lalt]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.lalt), x=o.bloques[p[0]].l[p[1]]; x.alts=[{e:'',t:x.t,raw:false},{e:'',t:'',raw:false}]; x.t=''; cambia(); });
  const mueve=(L,i,k)=>{ const j=i+k; if(j<0||j>=L.length) return false; L.splice(j,0,L.splice(i,1)[0]); return true; };
  Q('[data-lup]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.lup); if(mueve(o.bloques[p[0]].l,p[1],-1)) cambia(); });
  Q('[data-ldn]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.ldn); if(mueve(o.bloques[p[0]].l,p[1],1)) cambia(); });
  Q('[data-ldel]').forEach(b=>b.onclick=()=>{ const p=PP(b.dataset.ldel); o.bloques[p[0]].l.splice(p[1],1); cambia(); });
  Q('[data-ladd]').forEach(b=>b.onclick=()=>{ o.bloques[+b.dataset.ladd].l.push({d:'',t:'',alts:null}); cambia(); });
  Q('[data-bup]').forEach(b=>b.onclick=()=>{ if(mueve(o.bloques,+b.dataset.bup,-1)) cambia(); });
  Q('[data-bdn]').forEach(b=>b.onclick=()=>{ if(mueve(o.bloques,+b.dataset.bdn,1)) cambia(); });
  Q('[data-bdel]').forEach(b=>b.onclick=()=>{ o.bloques.splice(+b.dataset.bdel,1); cambia(); });
  $('dzBadd').onclick=()=>{ o.bloques.push({n:'',c:'',l:[{d:'',t:'',alts:null}]}); cambia(); const ins=B.querySelectorAll('[data-bn]'); if(ins.length) ins[ins.length-1].focus(); };
  Q('[data-kal]').forEach(x=>x.oninput=()=>{ o.kcal[+x.dataset.kal].al=x.value; dzSucio(); });
  Q('[data-kv]').forEach(x=>x.oninput=()=>{ const p=x.dataset.kv.split('|'); o.kcal[+p[0]][p[1]]=x.value; dzSucio(); });
  Q('[data-ku]').forEach(x=>x.onchange=()=>{ o.kcal[+x.dataset.ku].u=x.value; dzSucio(); });
  Q('[data-kdel]').forEach(b=>b.onclick=()=>{ o.kcal.splice(+b.dataset.kdel,1); cambia(); });
  $('dzKadd').onclick=()=>{ o.kcal.push({al:'',k:'',hc:'',p:'',g:'',u:'100 g'}); cambia(); };
  $('dzSup').oninput=e=>{ o.sup=e.target.value; dzSucio(); };
  $('dzMen').oninput=e=>{ o.mensual=e.target.value; dzSucio(); };
  $('dzVer').onclick=()=>{ dzGuardaLocal(); const F=DZ.F; DZ=null; goDieta('gest',{id:F.id,name:F.nombre,servicio:F.servicio}); };
  $('dzDes').onclick=()=>{ if(DZ.confirma!=='des'){ DZ.confirma='des'; pintaDieta(); return; }
    DZ.sucio=false; dzGuardaLocal(); const F=DZ.F; dietaAbre(F); };
  $('dzSave').onclick=()=>dzGuarda(false);
  if($('dzCarga')) $('dzCarga').onclick=()=>{ DZ.o=dzDesdeFilas(DZ.conflicto.rows); DZ.base=DZ.conflicto.base; DZ.conflicto=null; DZ.sucio=false; dzGuardaLocal(); DZ.msg=['ok','Cargada la dieta que hay ahora en la hoja.']; re(); };
  if($('dzPisa')) $('dzPisa').onclick=()=>dzGuarda(true);
}
function dzErrores(o){
  const er=[];
  o.bloques.forEach((b,i)=>{ if(!b.n.trim()&&b.l.some(x=>x.t.trim()||(x.alts&&x.alts.some(a=>a.t.trim())))) er.push('El bloque '+(i+1)+' no tiene nombre.');
    if(/^@/.test(b.n.trim())) er.push('«'+b.n+'»: los nombres que empiezan por @ están reservados.');
    b.l.forEach(x=>{ if(x.alts&&x.alts.filter(a=>a.t.trim()).length>1&&x.alts.some(a=>a.t.trim()&&!a.e.trim()&&!a.raw)) er.push((b.n||'Bloque '+(i+1))+': cada alternativa necesita su nombre (Arroz, Pan…).'); }); });
  o.kcal.forEach(k=>{ if(k.al.trim()&&isNaN(parseFloat(String(k.k).replace(',','.')))) er.push('«'+k.al+'»: faltan las kcal.'); });
  return er.filter((x,i,a)=>a.indexOf(x)===i);
}
async function dzGuarda(pisa){
  const er=dzErrores(DZ.o);
  if(er.length){ DZ.msg=['bad',er.slice(0,6).map(esc).join('<br>')]; pintaDieta(); return; }
  const b=$('dzSave'); if(b){ b.disabled=true; b.textContent='Guardando…'; }
  try{
    const r=await api({action:'g_dieta_guarda',perfil:DZ.F.id,base:pisa?undefined:DZ.base,filas:dzAFilas(DZ.o)},120000);
    if(r.conflicto){ DZ.conflicto={rows:r.rows,base:r.base}; DZ.msg=null; pintaDieta(); return; }
    DZ.o=dzDesdeFilas(r.rows); DZ.base=r.base; DZ.sucio=false; DZ.conflicto=null; dzGuardaLocal();
    delete dietMem[DZ.F.id]; try{ await dbSet(dkey(DZ.F.id,'_DIETA'),{rows:r.rows,ts:Date.now()}); }catch(e){}
    DZ.msg=['ok','Dieta guardada. La anterior queda en su hoja, en la pestaña «'+esc(r.copia||'_COPIA _DIETA')+'». La verá en la app al abrir la dieta.'];
  }catch(e){ DZ.msg=['bad','No se ha podido guardar: '+esc((e&&e.message)||e)+'.']; }
  pintaDieta();
}
function panelDe(p,pest,ley){
  const dias=(pest||[]).filter(x=>x&&x.filas), entreno=dias.filter(x=>!esRest(x.nombre));
  let descansos=dias.filter(x=>esRest(x.nombre)).length;
  // sin pestañas de descanso, los de la línea «Split» de la LEYENDA
  if(!descansos){ const sp=splitDe(ley||[]); if(sp) descansos=sp.filter(x=>/descanso|^rest/i.test(x)).length; }
  const r={p:p,dias:entreno.length,ciclo:entreno.length+descansos,ult:null,ultDia:'',ses28:0,ses7:0,mic:0,hechosMic:0,recs:0,series:0,sinFechas:0,estanca:0};
  const ahora=Date.now();
  entreno.forEach(x=>{
    const rows=x.filas, L=detect(rows); if(!L) return;
    const ex=parseSheet(rows,1,L,x.nombre).ex;
    { const gy={}; for(let n=1;n<=L.n;n++) gy[n]=gymDe((rows[0]||[])[rollCol(L,n)+1]); const dd={day:x.nombre,L:L,ex:ex,gy:gy,fu:fueraDe(gy)}; ex.forEach(e=>{ if(estancoDe(e,dd)) r.estanca++; }); }
    for(let n=1;n<=L.n;n++){
      const con=ex.some(e=>e.sets.some(s=>{ const c=s.hist[n-1]; return hasVal(c.w)||hasVal(c.r); }));
      if(!con) continue;
      if(n>r.mic){ r.mic=n; r.hechosMic=0; r.recs=0; }
      if(n===r.mic){ r.hechosMic++; ex.forEach(e=>e.sets.forEach(s=>{ if(recEn(e,s,n,{})) r.recs++; })); }
      const ts=fechaTs((rows[0]||[])[rollCol(L,n)+1]);
      if(ts===null){ r.sinFechas++; continue; }
      if(!r.ult||ts>r.ult){ r.ult=ts; r.ultDia=x.nombre; }
      if(ahora-ts<=28*DIA_MS) r.ses28++;
      if(ahora-ts<=7*DIA_MS) r.ses7++;
    }
  });
  // lo que toca en 4 semanas: días de entreno de un ciclo repartidos en su duración
  const cicloDias=Math.max(r.ciclo,r.dias+Math.max(1,Math.round(r.dias/3)));
  r.toca28=r.dias?Math.round(28*r.dias/cicloDias):0;
  r.cardio=cardioSemanaDe(dias.map(x=>x.filas));
  r.adh=r.toca28?Math.min(100,Math.round(r.ses28/r.toca28*100)):null;
  r.hace=r.ult===null?null:Math.floor((ahora-r.ult)/DIA_MS);
  r.estado=r.ult===null?(r.mic?'sinfecha':'nada'):(r.hace<=2?'ok':(r.hace<=5?'ojo':'mal'));
  return r;
}
async function gestPanel(){
  gestDe='~panel';
  $('gModo').innerHTML=''; $('gDias').innerHTML=''; $('sub').textContent='Panel de todos';
  [...$('gProf').children].forEach(b=>b.classList.remove('on'));
  gestVista='panel'; gestP=null; gestBarra();
  $('gBody').innerHTML='<div class="msg">Leyendo las rutinas…</div>';
  let est={};
  try{ if(!gestU) gestU=await api({action:'g_usuarios'}); (gestU.perfiles||[]).forEach(x=>est[x.id]=x.estado); }catch(e){}
  if(gestDe!=='~panel') return;
  const L=gestLista.filter(p=>servicioDe(p)!=='dieta'&&est[p.id]!=='baja');
  $('gBody').innerHTML='<div class="msg">Leyendo las rutinas de '+L.length+' persona'+(L.length===1?'':'s')+'…</div>';
  const res=await Promise.all(L.map(p=>api({action:'todo',perfil:p.id},90000).then(t=>Object.assign(panelDe(p,t.pestanas,t.leyenda),{pausa:est[p.id]==='pausa'})).catch(e=>({p:p,error:(e&&e.message)||String(e)}))));
  if(gestDe!=='~panel'||$('vGest').classList.contains('hide')) return;
  panelDat=res; pintaPanel();
}
function pintaPanel(){
  const orden={mal:0,ojo:1,sinfecha:2,nada:3,ok:4};
  const R=(panelDat||[]).slice().sort((a,b)=>((a.error?-1:orden[a.estado])-(b.error?-1:orden[b.estado]))||((b.hace||0)-(a.hace||0)));
  const EST={ok:['ok','Al día'],ojo:['ojo','Atención'],mal:['mal','Atrasado'],sinfecha:['ojo','Sin fechas'],nada:['nada','Sin empezar']};
  const fechaTxt=ts=>{ const d=new Date(ts); return d.getDate()+' '+MESES[d.getMonth()].toLowerCase(); };
  let h='<div class="gscroll"><table class="gt gpan"><thead><tr><th>Persona</th><th>Estado</th><th>Última sesión</th><th>Microciclo en curso</th><th>Últimos 7 días<small>sesiones</small></th><th>Adherencia · 4 semanas</th><th>Récords<small>en el microciclo en curso</small></th><th>Estancados<small>ejercicios</small></th><th>Cardio<small>min esta semana</small></th></tr></thead><tbody>';
  R.forEach(r=>{
    if(r.error){ h+='<tr><td class="ej"><button class="lnk" data-pv="'+esc(r.p.id)+'">'+esc(r.p.name)+'</button></td><td colspan="8" class="bad">No se ha podido leer: '+esc(r.error)+'</td></tr>'; return; }
    const e=EST[r.estado];
    h+='<tr><td class="ej"><button class="lnk" data-pv="'+esc(r.p.id)+'">'+esc(r.p.name)+'</button><small>'+r.dias+(r.dias===1?' día':' días')+' de entreno'+(r.pausa?' · en pausa':'')+'</small></td>'
      +'<td><span class="pe pe-'+e[0]+'">'+e[1]+'</span></td>'
      +'<td>'+(r.ult===null?'—':'<b>'+(r.hace===0?'hoy':r.hace===1?'ayer':'hace '+r.hace+' días')+'</b><small>'+esc(r.ultDia)+' · '+fechaTxt(r.ult)+'</small>')+'</td>'
      +'<td>'+(r.mic?'<b>Microciclo '+r.mic+'</b><small>'+r.hechosMic+' de '+r.dias+' días</small><div class="vb vb-'+e[0]+'"><i style="width:'+Math.round(r.hechosMic/Math.max(1,r.dias)*100)+'%"></i></div>':'—')+'</td>'
      +'<td>'+(r.ult===null?'—':'<b>'+r.ses7+'</b>')+'</td>'
      +'<td>'+(r.adh===null||r.ult===null?'—':'<b class="'+(r.adh>=85?'up':r.adh>=60?'':'down')+'">'+r.adh+' %</b><small>'+r.ses28+' de ~'+r.toca28+' sesiones</small>')+'</td>'
      +'<td>'+(r.mic?'<b>'+r.recs+'</b>':'—')+'</td>'
      +'<td>'+(r.mic?'<b class="'+(r.estanca?'down':'')+'">'+r.estanca+'</b>':'—')+'</td>'
      +'<td>'+(r.cardio&&r.cardio.ses?'<b>'+r.cardio.min+'</b><small>'+r.cardio.ses+(r.cardio.ses===1?' sesión':' sesiones')+'</small>':'—')+'</td></tr>';
  });
  h+='</tbody></table></div><details class="gleyd"><summary>Cómo se calcula</summary><div class="gley">Ordenado por quién necesita atención. «Al día»: ha entrenado en los últimos 2 días; «Atención»: hace 3–5; «Atrasado»: más de 5. '
    +'Las sesiones salen de la fecha que la app apunta junto a cada microciclo; lo escrito a mano sin fecha cuenta para el microciclo pero no para la adherencia. '
    +'Lo que toca en 4 semanas se calcula con sus días de entreno y de descanso. Las personas con solo dieta no salen. Pulsa un nombre para ver su rutina.</div></details>'
    +'<div class="gform" style="margin-bottom:18px"><div><button id="gPanRe">Volver a leer</button></div></div>'
    +'<div class="card gcard" id="gErr" style="margin-bottom:18px"></div>';
  $('gBody').innerHTML=h; pintaErrores($('gErr'));
  [...$('gBody').querySelectorAll('[data-pv]')].forEach(b=>b.onclick=()=>{ const p=gestLista.find(x=>x.id===b.dataset.pv); if(p){ gestDia=0; gestPersona(p,'resumen'); } });
  $('gPanRe').onclick=()=>gestPanel();
}
async function gestRefresca(){
  try{
    const j=await api({action:'perfiles',todos:true});
    gestLista=(j.todos||[]).filter(x=>x&&x.id).map(x=>({id:String(x.id),name:String(x.name||x.id),dias:(x.dias||[]).map(String),servicio:servicioDe(x)}));
    try{ localStorage.setItem(GESTK+'.lista',JSON.stringify(gestLista)); }catch(e){}
  }catch(e){}
}
function gestCel(d,e,s,n,antes){
  const c=s.hist[n-1];
  if(!c||!(hasVal(c.w)||hasVal(c.r))) return '<td class="v'+(d.fu[n]?' fu':'')+'">·</td>';
  let cl='';
  const a=numDe(c.w), b=antes?numDe(antes.w):null;
  if(a!==null&&b!==null&&!d.fu[n]){ if(a>b) cl=' sube'; else if(a<b) cl=' baja'; }
  const rc=recEn(e,s,n,d.fu);
  return '<td class="v'+cl+(d.fu[n]?' fu':'')+'"><b>'+esc(hasVal(c.w)?c.w:'—')+'</b> × '+esc(hasVal(c.r)?c.r:'—')
    +(hasVal(c.rir)?'<small>@'+esc(c.rir)+'</small>':'')+(rc?'<span class="st" title="Récord de '+rc+'">★</span>':'')
    +(hasVal(c.aj)?'<span class="aj">'+esc(c.aj)+'</span>':'')+'</td>';
}
function renderGest(){
  // si mientras cargaba se ha cambiado a otra pestaña, no se pinta encima
  if(gestVista==='persona'&&gestTab!=='entreno'&&gestTab!=='progreso') return;
  if(gestTab==='entreno'&&RE&&gestP&&RE.pid===gestP.id){ pintaRE(); return; }
  if(RE&&(!gestP||RE.pid!==gestP.id)) RE=null;
  const D=gestDat||[];
  if(!D.length){ $('gDias').innerHTML=''; const F0=gestP&&fichaDe(gestP.id);
    $('gBody').innerHTML='<div class="msg">'+(servicioDe(gestP)==='dieta'?'Este usuario solo tiene dieta: mírala en su pestaña.'
      :(F0&&!F0.hoja)?'Todavía no tiene rutina. Créasela con «Nuevo mesociclo» (en Resumen o en su Ficha) y actívala.'
      :'No he podido leer ningún día de este usuario.')+'</div>'; return; }
  $('gDias').innerHTML=D.map((d,i)=>'<button class="used '+(i===gestDia?'on':'')+'" data-i="'+i+'">'+esc(d.day)+'</button>').join('');
  [...$('gDias').children].forEach(b=>b.onclick=()=>{ gestDia=+b.dataset.i; renderGest(); });
  if(gestModo==='vol') $('gDias').innerHTML='';   // el volumen suma todos los días
  // Dentro de «Progreso» se elige entre las dos miradas
  if(gestTab==='progreso') $('gBody').innerHTML='';
  const d=D[gestDia];
  // microciclos a mostrar: los que tienen datos y el siguiente
  let max=0; d.ex.forEach(e=>e.sets.forEach(s=>s.hist.forEach(h=>{ if((hasVal(h.w)||hasVal(h.r))&&h.n>max) max=h.n; })));
  const hasta=Math.min(d.L.n,Math.max(1,max+1));
  let h='';
  if(gestModo==='tabla'){
    h='<div class="gscroll"><table class="gt"><thead><tr><th>Ejercicio</th><th>Serie</th><th>Objetivo</th>';
    for(let n=1;n<=hasta;n++){ const g=d.gy[n]||{f:'',g:''};
      h+='<th class="'+(d.fu[n]?'fu':'')+'">Microciclo '+n+'<small>'+esc(g.f||'sin fecha')+(g.g?' · '+esc(g.g):'')+'</small></th>'; }
    h+='</tr></thead><tbody>';
    let grupo=null; const ton={};
    d.ex.forEach(e=>{
      if((e.group||'')!==grupo){ grupo=e.group||''; if(grupo) h+='<tr class="grp"><td colspan="'+(3+hasta)+'">'+esc(grupo)+'</td></tr>'; }
      e.sets.forEach((s,i)=>{
        h+='<tr class="'+(i===0?'pri':'')+'">'+(i===0?'<td class="ej" rowspan="'+e.sets.length+'">'+esc(e.name)+(e.cfg?'<small>'+esc(e.cfg)+'</small>':'')+'</td>':'')
          +'<td class="ob">S'+(i+1)+'</td><td class="ob">'+esc(hasVal(s.reps)?s.reps:'—')+(hasVal(s.rir)?' @'+esc(s.rir):'')+(s.nota?'<br>'+esc(s.nota):'')+'</td>';
        let antes=null;
        for(let n=1;n<=hasta;n++){
          h+=gestCel(d,e,s,n,antes);
          const c=s.hist[n-1];
          if(c&&(hasVal(c.w)||hasVal(c.r))){ ton[n]=(ton[n]||0)+tonSet(c); if(!d.fu[n]) antes=c; }
        }
        h+='</tr>';
      });
    });
    h+='</tbody><tfoot><tr><td colspan="3">Tonelaje</td>';
    let ta=null;
    for(let n=1;n<=hasta;n++){ const v=ton[n]||0, dd=(v&&ta)?pct(v,ta):null;
      h+='<td>'+(v?numfmt(Math.round(v))+' kg'+(dd!==null?'<small class="'+marca(dd)+'">'+signo(dd)+'</small>':''):'—')+'</td>'; if(v) ta=v; }
    h+='</tr></tfoot></table></div>'
      +'<details class="gleyd"><summary>Cómo se calcula</summary><div class="gley">Peso en verde o rojo: sube o baja frente al último microciclo hecho en el gimnasio habitual. ★ récord. Los microciclos hechos en otro gimnasio salen atenuados y no cuentan para comparar. Esta vista es de solo lectura.</div></details>';
  } else if(gestModo==='vol'){
    h=gestVolumen(D);
  } else {
    h=estancoCard(D)+'<div class="ggrid">'+d.ex.map(e=>evoEjercicio(e,d)).join('')+'</div>'
      +'<details class="gleyd"><summary>Cómo se calcula</summary><div class="gley">1RM estimado de la mejor serie de cada microciclo: carga × (1 + (reps + RIR) / 30), con FALLO, RP y DS como RIR 0. '
      +'Una línea por variante (las marcadas «cambio: …» en AJUSTE). Puntos huecos: otro gimnasio o descarga («descarga» en AJUSTE); se ven pero no cuentan para la línea ni para el cambio.</div></details>';
  }
  if(gestTab==='progreso') h='<div class="gseg gprog">'+[['graf','Gráficas'],['vol','Volumen']].map(x=>'<button class="'+(gestModo===x[0]?'on':'')+'" data-gm="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>'+h;
  if(!gestFresco) h='<div class="gmsg bad" style="margin:8px 2px 4px"><b>Copia guardada en este ordenador</b>: no he podido leer su hoja ahora ('+esc(refrescoErr||'sin respuesta')+'). Puede estar desactualizada. Si dice «código incorrecto», vuelve a entrar desde la pantalla inicial («Sesión iniciada · cambiar»).</div>'+h;
  if(gestModo==='tabla'&&gestTab==='entreno'&&gestVista==='persona') h=reBarra()+h;
  $('gBody').innerHTML=h; reBind();
  [...$('gBody').querySelectorAll('[data-gm]')].forEach(b=>b.onclick=()=>{ gestModo=b.dataset.gm; renderGest(); });
  [...$('gBody').querySelectorAll('[data-grg]')].forEach(inp=>{ inp.onkeydown=e=>{ if(e.key==='Enter') inp.blur(); };
    inp.onchange=async()=>{ const T=window.TRACKER_SB, pid=gestP&&gestP.id; if(!T||!T.volumen||!pid) return;
      const m=inp.value.match(/^\s*(\d{1,2})\s*[-–a]\s*(\d{1,2})\s*$/), obj=Object.assign({},(gestVolObj&&gestVolObj.pid===pid&&gestVolObj.obj)||{});
      if(m){ const a2=+m[1], b2=+m[2]; obj[inp.dataset.grg]=[Math.min(a2,b2),Math.max(a2,b2)]; } else if(!inp.value.trim()) delete obj[inp.dataset.grg]; else { inp.style.borderColor='var(--bad)'; return; }
      inp.disabled=true;
      try{ await T.volumen.pon(pid,obj); gestVolObj={pid,obj}; }catch(e){ inp.disabled=false; inp.style.borderColor='var(--bad)'; inp.title='No se ha podido guardar'; return; }
      renderGest(); }; });
  [...$('gBody').querySelectorAll('[data-gd]')].forEach(b=>b.onclick=()=>{ gestDia=+b.dataset.gd; renderGest(); });
}
function reBarra(){
  const p=gestP, T=window.TRACKER_SB; if(!p||!T||!T.rutina) return '';
  if(reCan[p.id]===undefined){ reCan[p.id]=null; T.rutina.puede(p.id).then(v=>{ reCan[p.id]=!!v; if(gestP&&gestP.id===p.id&&gestTab==='entreno') renderGest(); }).catch(()=>{ reCan[p.id]=false; }); }
  const ok=reCan[p.id]===true;
  return '<div class="rebar"><div class="reseg"><button class="on">Ver registros</button><button id="reAbre"'+(ok?'':' disabled title="Su entreno todavía vive en su hoja: cámbialo con «Nuevo mesociclo»"')+'>Editar rutina</button></div>'
    +'<span class="d">'+(ok?'La rutina activa vive en la base: se edita aquí.':reCan[p.id]===null?'Comprobando…':'Su entreno vive en su hoja: cámbialo con «Nuevo mesociclo».')+'</span></div>';
}
function reBind(){ const b=$('reAbre'); if(b) b.onclick=()=>reAbre(gestP); }
async function reAbre(p){
  const T=window.TRACKER_SB; if(!p||!T||!T.rutina) return;
  $('gBody').innerHTML='<div class="msg">Leyendo su rutina de la base…</div>';
  try{ const r=await T.rutina.lee(p.id); RE={pid:p.id,rutina:r.rutina,dias:r.dias,orig:JSON.stringify(r.dias),dia:Math.min(gestDia||0,r.dias.length-1),det:{},msg:null,guardando:false};
    try{ if(!reBib) reBib=await T.rutina.biblioteca(); }catch(e){ reBib=reBib||[]; } }
  catch(e){ RE=null; $('gBody').innerHTML='<div class="gmsg bad">No he podido leer su rutina: '+esc(errHumano(e))+'</div>'; return; }
  pintaRE();
}
function reCambios(){
  const o=JSON.parse(RE.orig), L=[], oe={}, od={};
  o.forEach(d=>{ od[d.id]=d; d.ejercicios.forEach((e,i)=>{ oe[e.id]=Object.assign({dia:d.nombre,i},e); }); });
  RE.dias.forEach(d=>{
    if(!d.id) L.push('Día nuevo: '+d.nombre); else if(od[d.id].nombre!==d.nombre) L.push('Día '+od[d.id].nombre+' → '+d.nombre);
    d.ejercicios.forEach((e,i)=>{ const a=e.id&&oe[e.id];
      if(!a){ L.push(d.nombre+': + '+e.nombre); return; }
      const c=[]; if(a.nombre!==e.nombre) c.push('ahora «'+e.nombre+'»');
      if(a.series.length!==e.series.length) c.push(a.series.length+' → '+e.series.length+' series');
      ['reps','rir','descanso'].forEach(k=>{ if(JSON.stringify(a.series.map(x=>x[k]))!==JSON.stringify(e.series.slice(0,a.series.length).map(x=>x[k]))) c.push(k==='reps'?'reps':k==='rir'?'RIR':'descanso'); });
      if(a.aviso!==e.aviso) c.push('nota'); if(a.bloque!==e.bloque) c.push('bloque');
      if(a.i!==i||a.dia!==d.nombre) c.push('orden');
      if(c.length) L.push(e.nombre+': '+c.join(', ')); }); });
  const vivos={}; RE.dias.forEach(d=>d.ejercicios.forEach(e=>{ if(e.id) vivos[e.id]=1; }));
  Object.keys(oe).forEach(id=>{ if(!vivos[id]) L.push('Quitado: '+oe[id].nombre); });
  const vd={}; RE.dias.forEach(d=>{ if(d.id) vd[d.id]=1; }); o.forEach(d=>{ if(!vd[d.id]) L.push('Día quitado: '+d.nombre); });
  return L;
}
function pintaRE(){
  if(!RE) return; const D=RE.dias, d=D[RE.dia]||D[0], n=reCambios(), sucio=n.length>0;
  $('gDias').innerHTML='';
  const ser=d.ejercicios.reduce((a,e)=>a+e.series.length,0);
  let h='<div class="resave'+(sucio?' on':'')+'"><div class="t">'+(RE.guardando?'Guardando…':sucio?n.length+(n.length===1?' cambio sin guardar':' cambios sin guardar'):'Sin cambios')+'</div>'
    +(RE.msg?'<div class="m '+RE.msg[0]+'">'+esc(RE.msg[1])+'</div>':'')
    +'<div class="b"><button id="reVer">Ver registros</button><button id="reDeshaz"'+(sucio?'':' disabled')+'>Deshacer todo</button><button id="reGuarda" class="pri"'+(sucio&&!RE.guardando?'':' disabled')+'>Guardar rutina</button></div></div>';
  h+='<div class="redias">'+D.map((x,i)=>'<button class="'+(i===RE.dia?'on':'')+(x.es_descanso?' desc':'')+'" data-rd="'+i+'">'+esc(x.nombre||'—')+'</button>').join('')
    +'<button class="mas" id="reDiaMas">+ Día</button><span class="sp"></span>'
    +'<label class="d">Nombre <input id="reDiaNom" value="'+esc(d.nombre)+'"></label>'
    +'<label class="d"><input type="checkbox" id="reDiaDesc"'+(d.es_descanso?' checked':'')+(d.ejercicios.length?' disabled':'')+'> Descanso</label>'
    +'<button id="reDiaQuita"'+(D.length<2||d.conSesiones?' disabled title="Tiene entrenos apuntados o es el único día"':'')+'>Quitar día</button></div>';
  h+='<div class="regrid"><div class="retab">';
  if(d.es_descanso) h+='<div class="msg">Día de descanso: sin ejercicios.</div>';
  else{
    h+='<div class="rer reh"><span></span><span>Ejercicio</span><span>Series</span><span>Reps</span><span>RIR</span><span>Descanso</span><span>Nota (la ve el asesorado)</span><span></span></div>';
    let bl=null;
    d.ejercicios.forEach((e,i)=>{
      if(e.bloque!==bl){ bl=e.bloque; const nb=d.ejercicios.filter(x=>x.bloque===bl).reduce((a,x)=>a+x.series.length,0);
        h+='<div class="reblq"><input data-rb="'+i+'" value="'+esc(bl)+'" placeholder="Sin bloque"><span>'+nb+' series</span></div>'; }
      const hecha=e.series.some(x=>x.hecha), ult=e.series[e.series.length-1], var_=k=>!reIgual(e,k);
      const inp=(k,v,ph)=>'<input data-re="'+i+'|'+k+'" value="'+esc(var_(k)?'':v)+'" placeholder="'+(var_(k)?'varía':ph||'')+'">';
      h+='<div class="rer" draggable="true" data-rr="'+i+'"><span class="grip" title="Arrastra para ordenar">⋮⋮</span>'
        +'<input data-re="'+i+'|nombre" list="reBibL" value="'+esc(e.nombre)+'" class="nom">'
        +'<span class="cnt"><button data-rs="'+i+'|-"'+(e.series.length<2||(ult&&ult.hecha)?' disabled':'')+' aria-label="Una serie menos">−</button><b>'+e.series.length+'</b><button data-rs="'+i+'|+" aria-label="Una serie más">+</button></span>'
        +inp('reps',e.series[0]?e.series[0].reps:'','10-12')+inp('rir',e.series[0]?e.series[0].rir:'','1-2')
        +'<input data-re="'+i+'|descanso" value="'+esc(var_('descanso')?'':reMin(e.series[0]?e.series[0].descanso:''))+'" placeholder="'+(var_('descanso')?'varía':'2:00')+'">'
        +'<input data-re="'+i+'|aviso" value="'+esc(e.aviso)+'" placeholder="p. ej. 1 s de pausa abajo">'
        +'<span class="men"><button data-rm="'+i+'" aria-label="Más opciones">···</button>'
        +(RE.menu===i?'<span class="pop"><button data-ra="'+i+'|sube">Subir</button><button data-ra="'+i+'|baja">Bajar</button><button data-ra="'+i+'|det">'+(RE.det[i]?'Ocultar series':'Serie a serie')+'</button><button data-ra="'+i+'|dup">Duplicar</button>'
          +(D.length>1?'<button data-ra="'+i+'|mueve">Pasar al día siguiente</button>':'')+'<button data-ra="'+i+'|quita"'+(hecha?' disabled title="Tiene series apuntadas"':'')+' class="bad">Quitar</button></span>':'')+'</span></div>';
      if(RE.det[i]) e.series.forEach((x,j)=>{ h+='<div class="rer res"><span></span><span class="d">S'+(j+1)+(x.hecha?' · apuntada':'')+'</span><span></span>'
        +'<input data-rx="'+i+'|'+j+'|reps" value="'+esc(x.reps)+'"><input data-rx="'+i+'|'+j+'|rir" value="'+esc(x.rir)+'"><input data-rx="'+i+'|'+j+'|descanso" value="'+esc(reMin(x.descanso))+'">'
        +'<input data-rx="'+i+'|'+j+'|notas" value="'+esc(x.notas)+'" placeholder="nota de la serie"><span></span></div>'; });
    });
    h+='<div class="readd"><input id="reNuevo" list="reBibL" placeholder="+ Añadir ejercicio: escribe y elige de la biblioteca ('+((reBib||[]).length)+')"><input id="reNuevoB" list="reBlqL" placeholder="Bloque (auto)"><button id="reAnade">Añadir</button></div>';
  }
  h+='</div><div class="reside">';
  h+='<div class="card gcard"><div class="lab">Cambios sin guardar</div>'+(n.length?'<div class="relist">'+n.slice(0,12).map(x=>'<div>'+esc(x)+'</div>').join('')+(n.length>12?'<div class="d">… y '+(n.length-12)+' más</div>':'')+'</div>':'<div class="d">Ninguno.</div>')+'</div>';
  const porB={}; D.forEach(x=>x.ejercicios.forEach(e=>{ const k=e.bloque||'Sin bloque'; porB[k]=(porB[k]||0)+e.series.length; }));
  const maxB=Math.max(1,...Object.values(porB));
  h+='<div class="card gcard"><div class="lab">Series por vuelta del ciclo</div>'+Object.keys(porB).map(k=>'<div class="rev"><span>'+esc(k)+'</span><i><b style="width:'+Math.round(porB[k]/maxB*100)+'%"></b></i><b>'+porB[k]+'</b></div>').join('')
    +'<div class="d" style="margin-top:6px">Este día: '+d.ejercicios.length+' ejercicios · '+ser+' series.</div></div>';
  h+='<div class="card gcard"><div class="lab">Cómo se guarda</div><div class="d">Se cambia la rutina activa en la base, sin perder sus registros. Las series ya apuntadas no se pueden quitar, ni sus ejercicios ni los días con entrenos. Para un bloque nuevo de verdad, usa «Nuevo mesociclo».</div></div>';
  h+='</div></div>';
  h+='<datalist id="reBibL">'+(reBib||[]).map(b=>'<option value="'+esc(b.nombre)+'">').join('')+'</datalist>'
    +'<datalist id="reBlqL">'+[...new Set(D.flatMap(x=>x.ejercicios.map(e=>e.bloque)).filter(Boolean))].map(b=>'<option value="'+esc(b)+'">').join('')+'</datalist>';
  $('gBody').innerHTML=h; reEventos();
}
function reEventos(){
  const D=RE.dias, d=D[RE.dia], re=()=>{ RE.msg=null; pintaRE(); }, B=$('gBody');
  $('reVer').onclick=()=>{ if(reSucio()&&!RE.salir){ RE.salir=true; RE.msg=['avi','Tienes cambios sin guardar: vuelve a pulsar «Ver registros» para descartarlos.']; pintaRE(); return; } RE=null; gestCarga(gestP); };
  $('reDeshaz').onclick=()=>{ RE.dias=JSON.parse(RE.orig); RE.dia=Math.min(RE.dia,RE.dias.length-1); RE.det={}; RE.menu=null; re(); };
  $('reGuarda').onclick=reGuarda;
  [...B.querySelectorAll('[data-rd]')].forEach(b=>b.onclick=()=>{ RE.dia=+b.dataset.rd; RE.det={}; RE.menu=null; re(); });
  $('reDiaMas').onclick=()=>{ D.push({id:null,nombre:'DÍA '+(D.length+1),es_descanso:false,conSesiones:false,ejercicios:[]}); RE.dia=D.length-1; re(); };
  $('reDiaNom').onchange=e=>{ d.nombre=e.target.value.trim()||d.nombre; re(); };
  $('reDiaDesc').onchange=e=>{ d.es_descanso=e.target.checked; re(); };
  $('reDiaQuita').onclick=()=>{ if(D.length<2||d.conSesiones) return; D.splice(RE.dia,1); RE.dia=Math.max(0,RE.dia-1); re(); };
  const ej=i=>d.ejercicios[+i];
  [...B.querySelectorAll('[data-re]')].forEach(inp=>inp.onchange=()=>{ const [i,k]=inp.dataset.re.split('|'), e=ej(i), v=inp.value.trim();
    if(k==='nombre'){ if(!v){ inp.value=e.nombre; return; } e.nombre=v; const bb=(reBib||[]).find(x=>x.nombre.toLowerCase()===v.toLowerCase()); if(bb&&bb.enlace) e.enlace=bb.enlace; }
    else if(k==='aviso') e.aviso=v;
    else if(k==='descanso'){ if(!v) return; const s=reSeg(v); if(s===null){ inp.style.borderColor='var(--bad)'; return; } e.series.forEach(x=>x.descanso=s); }
    else { if(!v) return; e.series.forEach(x=>x[k]=v); }
    re(); });
  [...B.querySelectorAll('[data-rx]')].forEach(inp=>inp.onchange=()=>{ const [i,j,k]=inp.dataset.rx.split('|'), x=ej(i).series[+j], v=inp.value.trim();
    if(k==='descanso'){ const s=reSeg(v); if(s===null){ inp.style.borderColor='var(--bad)'; return; } x.descanso=s; } else x[k]=v; re(); });
  [...B.querySelectorAll('[data-rb]')].forEach(inp=>inp.onchange=()=>{ const i=+inp.dataset.rb, viejo=d.ejercicios[i].bloque, v=inp.value.trim().toUpperCase();
    for(let k=i;k<d.ejercicios.length&&d.ejercicios[k].bloque===viejo;k++) d.ejercicios[k].bloque=v; re(); });
  [...B.querySelectorAll('[data-rs]')].forEach(b=>b.onclick=()=>{ const [i,op]=b.dataset.rs.split('|'), e=ej(i);
    if(op==='+'){ const u=e.series[e.series.length-1]||{reps:'10-12',rir:'1-2',descanso:'120',notas:''}; e.series.push({id:null,reps:u.reps,rir:u.rir,descanso:u.descanso,notas:'',hecha:false}); }
    else if(e.series.length>1&&!e.series[e.series.length-1].hecha) e.series.pop();
    re(); });
  [...B.querySelectorAll('[data-rm]')].forEach(b=>b.onclick=ev=>{ ev.stopPropagation(); RE.menu=RE.menu===+b.dataset.rm?null:+b.dataset.rm; pintaRE(); });
  [...B.querySelectorAll('[data-ra]')].forEach(b=>b.onclick=()=>{ const [i0,a]=b.dataset.ra.split('|'), i=+i0, L=d.ejercicios; RE.menu=null;
    if(a==='sube'&&i>0) [L[i-1],L[i]]=[L[i],L[i-1]];
    if(a==='baja'&&i<L.length-1) [L[i+1],L[i]]=[L[i],L[i+1]];
    if(a==='det') RE.det[i]=!RE.det[i];
    if(a==='dup') L.splice(i+1,0,{id:null,nombre:L[i].nombre,bloque:L[i].bloque,aviso:L[i].aviso,enlace:L[i].enlace,series:L[i].series.map(x=>({id:null,reps:x.reps,rir:x.rir,descanso:x.descanso,notas:x.notas,hecha:false}))});
    if(a==='mueve'){ const sig=D[(RE.dia+1)%D.length]; if(!sig.es_descanso){ sig.ejercicios.push(L.splice(i,1)[0]); } else { RE.msg=['avi','El día siguiente es de descanso.']; } }
    if(a==='quita'&&!L[i].series.some(x=>x.hecha)) L.splice(i,1);
    pintaRE(); });
  let arr=null;
  [...B.querySelectorAll('[data-rr]')].forEach(r=>{ r.ondragstart=e=>{ arr=+r.dataset.rr; r.classList.add('arr'); try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',String(arr)); }catch(x){} };
    r.ondragend=()=>r.classList.remove('arr');
    r.ondragover=e=>{ e.preventDefault(); r.classList.add('sob'); }; r.ondragleave=()=>r.classList.remove('sob');
    r.ondrop=e=>{ e.preventDefault(); const a=arr, b=+r.dataset.rr; arr=null; if(a==null||a===b) return pintaRE(); const L=d.ejercicios, obj=L[b], m=L.splice(a,1)[0];
      m.bloque=obj.bloque; L.splice(L.indexOf(obj)+(b>a?1:0),0,m); re(); }; });
  const an=$('reAnade'); if(an) an.onclick=()=>{ const v=$('reNuevo').value.trim(); if(!v){ $('reNuevo').focus(); return; }
    const bb=(reBib||[]).find(x=>x.nombre.toLowerCase()===v.toLowerCase()), ultB=d.ejercicios.length?d.ejercicios[d.ejercicios.length-1].bloque:'', blq=($('reNuevoB').value.trim()||(bb&&bb.grupo)||ultB||'').toUpperCase();
    const ser=[1,2,3].map(()=>({id:null,reps:'10-12',rir:'1-2',descanso:'120',notas:'',hecha:false}));
    let pos=d.ejercicios.length; for(let k=d.ejercicios.length-1;k>=0;k--) if(d.ejercicios[k].bloque===blq){ pos=k+1; break; }
    d.ejercicios.splice(pos,0,{id:null,nombre:bb?bb.nombre:v,bloque:blq,aviso:'',enlace:bb&&bb.enlace||'',series:ser}); re(); };
  const nv=$('reNuevo'); if(nv) nv.onkeydown=e=>{ if(e.key==='Enter') $('reAnade').click(); };
  B.onclick=e=>{ if(RE&&RE.menu!=null&&!e.target.closest('.men')){ RE.menu=null; pintaRE(); } };
}
async function reGuarda(){
  const T=window.TRACKER_SB, p=gestP; if(!RE||!T||!p||RE.guardando) return;
  if(RE.dias.some(d=>!d.es_descanso&&d.ejercicios.some(e=>!e.nombre))){ RE.msg=['bad','Hay un ejercicio sin nombre.']; pintaRE(); return; }
  RE.guardando=true; RE.msg=null; pintaRE();
  try{ const r=await T.rutina.guarda(p.id,RE.rutina,RE.dias);
    const nuevo=await T.rutina.lee(p.id); const dia=RE.dia;
    RE={pid:p.id,rutina:nuevo.rutina,dias:nuevo.dias,orig:JSON.stringify(nuevo.dias),dia:Math.min(dia,nuevo.dias.length-1),det:{},msg:['ok','Guardada. '+(p.name||'')+' la verá al abrir la app.'],guardando:false};
    void r; }
  catch(e){ RE.guardando=false; RE.msg=['bad','No se ha guardado: '+errHumano(e)]; }
  pintaRE();
}
function evoPuntos(e,d){
  const vars={};
  for(let n=1;n<=d.L.n;n++){
    let m=null;
    e.sets.forEach(s=>{ const v=setNum(s.hist[n-1],s); if(!v) return; const x=e1rm(v.w,v.r,v.rir); if(!m||x>m.x) m={x:x,w:v.w,r:v.r,rir:v.rir,n:n}; });
    if(!m) continue;
    const k=sustRoll(e,n)||'', g=(d.gy&&d.gy[n])||{f:'',g:''};
    m.fuera=!!(d.fu&&d.fu[n]); m.descarga=esDescarga(e,n); m.fecha=g.f||''; m.gym=g.g||'';
    (vars[k.toLowerCase()]=vars[k.toLowerCase()]||{nom:k,pts:[]}).pts.push(m);
  }
  return Object.keys(vars).sort((a,b)=>a===''?-1:b===''?1:a.localeCompare(b)).map(k=>vars[k]);
}
function graficaVar(v,c,x0,x1,alto){
  const W=340,H=alto||110,px=26,pt=16,pb=24;
  const vs=v.pts.map(p=>p.x);
  let v0=Math.min.apply(null,vs), v1=Math.max.apply(null,vs); if(v1-v0<2){ v0-=1; v1+=1; }
  const X=n=>x1===x0?W/2:px+(n-x0)/(x1-x0)*(W-2*px), Y=val=>H-pb-(val-v0)/(v1-v0)*(H-pb-pt);
  const ok=v.pts.filter(p=>!p.fuera&&!p.descarga);
  let h='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="1RM estimado por microciclo">';
  for(let n=x0;n<=x1;n++){ const f=(v.pts.find(p=>p.n===n)||{}).fecha||'';
    h+='<text x="'+X(n).toFixed(1)+'" y="'+(H-13)+'" text-anchor="middle" font-size="8.5" fill="var(--dim)">M'+n+'</text>'
      +(f?'<text x="'+X(n).toFixed(1)+'" y="'+(H-3)+'" text-anchor="middle" font-size="7.5" fill="var(--dim2)">'+esc(f.split('·')[0].trim().slice(0,6))+'</text>':''); }
  if(ok.length>1) h+='<polyline fill="none" stroke="'+c+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="'+ok.map(p=>X(p.n).toFixed(1)+','+Y(p.x).toFixed(1)).join(' ')+'"/>';
  v.pts.forEach(p=>{ const hueco=p.fuera||p.descarga;
    h+='<circle cx="'+X(p.n).toFixed(1)+'" cy="'+Y(p.x).toFixed(1)+'" r="3.4" fill="'+(hueco?'var(--panel)':c)+'" stroke="'+c+'" stroke-width="1.6"><title>'
      +esc((v.nom?v.nom+' · ':'')+'Microciclo '+p.n+(p.fecha?' ('+p.fecha+')':'')+': '+numfmt(p.w)+' kg × '+p.r+' @'+p.rir+' → '+Math.round(p.x)+' kg'+(p.fuera?' · otro gimnasio'+(p.gym?' ('+p.gym+')':''):'')+(p.descarga?' · descarga':''))+'</title></circle>';
    if(!hueco&&(p===ok[0]||p===ok[ok.length-1]||v.pts.length<=4)) h+='<text x="'+X(p.n).toFixed(1)+'" y="'+(Y(p.x)-7).toFixed(1)+'" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--txt)">'+Math.round(p.x)+'</text>';
  });
  return h+'</svg>';
}
function estancoDe(e,d){
  const base=evoPuntos(e,d).find(v=>!v.nom); if(!base) return null;
  const ok=base.pts.filter(p=>!p.fuera&&!p.descarga); if(ok.length<ESTANCA+1) return null;
  let best=ok[0], k=0;
  ok.slice(1).forEach(p=>{ if(p.x>best.x*1.005){ best=p; k=0; } else k++; });
  if(k<ESTANCA) return null;
  const ult=ok[ok.length-1];
  return {k:k,best:best,ult:ult,baja:ult.x<best.x*0.97};
}
function estancados(D){
  const out=[];
  (D||[]).forEach((d,i)=>d.ex.forEach(e=>{ const x=estancoDe(e,d); if(x) out.push(Object.assign({e:e,dia:d.day,i:i},x)); }));
  return out.sort((a,b)=>b.k-a.k);
}
function estancoCard(D){
  const L=estancados(D);
  if(!L.length) return '<div class="card gest0"><div class="lab">Estancamiento</div><div class="gnota">Ningún ejercicio lleva '+ESTANCA+' microciclos seguidos sin mejorar su 1RM.</div></div>';
  return '<div class="card gest0"><div class="lab">Estancados · '+L.length+' ejercicio'+(L.length===1?'':'s')+'</div>'
    +L.map(x=>'<div class="gesr"><button class="lnk" data-gd="'+x.i+'">'+esc(x.e.name)+'</button><small>'+esc(x.dia)+'</small>'
      +'<span class="pe pe-'+(x.k>=3||x.baja?'mal':'ojo')+'">'+x.k+' microciclos sin mejorar'+(x.baja?' · bajando':'')+'</span>'
      +'<small>mejor en M'+x.best.n+': '+numfmt(x.best.w)+' × '+x.best.r+' @'+x.best.rir+' ('+Math.round(x.best.x)+' kg) · último M'+x.ult.n+': '+Math.round(x.ult.x)+' kg</small></div>').join('')
    +'<div class="gnota">Sin contar microciclos en otro gimnasio, descargas ni variantes. «Bajando»: el último está más de un 3 % por debajo del mejor.</div></div>';
}
function evoEjercicio(e,d){
  const series=evoPuntos(e,d);
  const est=estancoDe(e,d);
  let h='<div class="card'+(est?' gestc':'')+'"><div class="gn1">'+esc(e.name)+(est?' <span class="pe pe-'+(est.k>=3||est.baja?'mal':'ojo')+'">Estancado · '+est.k+' MC</span>':'')+'</div>';
  if(!series.length) return h+'<div class="gn2">Sin registros todavía.</div></div>';
  const ns=[].concat.apply([],series.map(v=>v.pts.map(p=>p.n))), x0=Math.min.apply(null,ns), x1=Math.max.apply(null,ns);
  series.forEach((v,i)=>{
    const c=VAR_COL[i%VAR_COL.length], ok=v.pts.filter(p=>!p.fuera&&!p.descarga), best=ok.slice().sort((a,b)=>b.x-a.x)[0];
    const dd=ok.length>1?pct(ok[ok.length-1].x,ok[0].x):null;
    h+='<div class="gn2"><span class="gvar"><i style="background:'+c+'"></i>'+(v.nom?esc(v.nom):'Rutina')+'</span> '
      +(best?'mejor <b>'+numfmt(best.w)+' × '+best.r+'</b> @'+best.rir+' · '+Math.round(best.x)+' kg':'solo fuera de lo habitual')
      +(dd!==null?' · <b class="'+marca(dd)+'">'+signo(dd)+'</b> M'+ok[0].n+'→M'+ok[ok.length-1].n:'')+'</div>'
      +((x1>x0)?graficaVar(v,c,x0,x1,i?84:112):'');
  });
  return h+'</div>';
}
async function cargaVolObj(pid){
  const T=window.TRACKER_SB; if(!T||!T.volumen||!(T.activo&&T.activo())){ gestVolObj={pid,obj:{},sin:true}; return; }
  try{ gestVolObj={pid,obj:await T.volumen.lee(pid)}; }catch(e){ gestVolObj={pid,obj:{},sin:true}; }
}
function gestVolumen(D){
  const G={}, ns={}, SEM={}, ini=inicioSemana();
  if(!gestVolObj||gestVolObj.pid!==(gestP&&gestP.id)){ const pid=gestP&&gestP.id; if(pid) cargaVolObj(pid).then(()=>{ if(gestModo==='vol'&&gestP&&gestP.id===pid) renderGest(); }); }
  D.forEach(d=>d.ex.forEach(e=>{
    const g=(e.group||'Sin bloque').trim();
    e.sets.forEach(s=>s.hist.forEach(c=>{
      if(!(hasVal(c.w)||hasVal(c.r))) return;
      const o=(G[g]=G[g]||{}), x=(o[c.n]=o[c.n]||{ef:0,se:0,ton:0}); ns[c.n]=1;
      x.se++; x.ton+=tonSet(c);
      const t=String(hasVal(c.rir)?c.rir:s.rir).toUpperCase(), rv=parseFloat(t.replace(',','.'));
      const ef=/FALLO|RP|DS|DROP/.test(t)||(!isNaN(rv)&&rv<=3); if(ef) x.ef++;
      // esta semana (lunes a hoy), por la fecha que la app apunta en cada microciclo
      const ts=d.gy&&d.gy[c.n]?fechaTs(d.gy[c.n].f||''):null; if(ef&&ts!==null&&ts>=ini) SEM[g]=(SEM[g]||0)+1;
    }));
  }));
  const OBJ=(gestVolObj&&gestVolObj.pid===(gestP&&gestP.id)&&gestVolObj.obj)||{}, editable=!(gestVolObj&&gestVolObj.sin);
  const mic=Object.keys(ns).map(Number).sort((a,b)=>a-b);
  if(!mic.length) return '<div class="msg">Aún no hay series registradas.</div>';
  const grupos=Object.keys(G).sort((a,b)=>{ const t=k=>mic.reduce((s,n)=>s+((G[k][n]||{}).ef||0),0); return t(b)-t(a); });
  const maxEf=Math.max.apply(null,[1].concat([].concat.apply([],grupos.map(g=>mic.map(n=>(G[g][n]||{}).ef||0)))));
  const fmtT=t=>t>=1000?numfmt(Math.round(t/100)/10)+' t':numfmt(Math.round(t))+' kg';
  let h='<div class="gscroll"><table class="gt gvol"><thead><tr><th>Grupo</th><th class="gsem">Esta semana<small>efectivas · rango</small></th>'+mic.map(n=>'<th>Microciclo '+n+'<small>efectivas · hechas · tonelaje</small></th>').join('')+'<th class="gcmb">Cambio</th></tr></thead><tbody>';
  const tot={};
  grupos.forEach(g=>{
    const fila=mic.map(n=>{ const x=G[g][n]||{ef:0,se:0,ton:0}; const t=(tot[n]=tot[n]||{ef:0,se:0,ton:0}); t.ef+=x.ef; t.se+=x.se; t.ton+=x.ton;
      return '<td class="v"><div class="vb"><i style="width:'+(x.ef/maxEf*100).toFixed(0)+'%"></i></div><b>'+x.ef+'</b><small>'+x.se+' · '+fmtT(x.ton)+'</small></td>'; });
    const a=G[g][mic[mic.length-1]], b=mic.length>1?G[g][mic[mic.length-2]]:null;
    const dd=(a&&b&&b.ef)?pct(a.ef,b.ef):null;
    const rg=OBJ[g], sv=SEM[g]||0, est=rg&&rg.length===2?(sv<rg[0]?'bajo':sv>rg[1]?'alto':'ok'):'';
    h+='<tr><td class="ej">'+esc(g)+'</td><td class="gsem '+est+'"><b>'+sv+'</b>'
      +(editable?'<input class="grg" data-grg="'+esc(g)+'" value="'+esc(rangoTxt(rg))+'" placeholder="mín–máx" maxlength="7" title="Rango de series efectivas por semana (p. ej. 10–16)">':(rg?'<small>'+esc(rangoTxt(rg))+'</small>':''))
      +(est==='bajo'?'<small>por debajo</small>':est==='alto'?'<small>por encima</small>':'')+'</td>'+fila.join('')+'<td class="gcmb '+marca(dd)+'">'+(dd===null?'—':Math.round(dd)===0?'<span class="dim">0 %</span>':signo(dd))+'</td></tr>';
  });
  h+='</tbody><tfoot><tr><td>Total</td><td>'+Object.values(SEM).reduce((a,b)=>a+b,0)+'</td>'+mic.map(n=>'<td>'+tot[n].ef+'<small>'+tot[n].se+' · '+fmtT(tot[n].ton)+'</small></td>').join('')+'<td></td></tr></tfoot></table></div>'
    +'<details class="gleyd"><summary>Cómo se calcula</summary><div class="gley">Series efectivas (RIR ≤ 3, o FALLO, RP o DS) de cada grupo en cada microciclo, sumando todos los días; el número pequeño son todas las series hechas y el tonelaje es carga × reps. '
    +'«Esta semana»: series efectivas de lunes a hoy; escribe el rango que quieres para cada grupo (p. ej. 10–16) y se guarda en su ficha. La barra compara con el máximo de la tabla. «Cambio»: series efectivas del último microciclo frente al anterior. Cuentan todas las sesiones, también en otro gimnasio.</div></details>';
  return h;
}
window.__GESTOR=112;
