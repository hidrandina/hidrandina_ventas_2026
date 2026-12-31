/* DUKE · Documentos adicionales OM5. Vista autónoma con estilos aislados. */
(()=>{
const scriptUrl=document.currentScript.src;
function createView(host,cartas){
 'use strict';
 const tab=cartas?'cartas-om5':'adicionales-om5';
 const scope=host.attachShadow({mode:'open'});
 const style=document.createElement('link');
 style.rel='stylesheet';
 style.href=new URL('./documentos-adicionales.css?v=ADOM52',scriptUrl).href;
 const root=document.createElement('div');
 scope.append(style,root);
 const $=id=>scope.getElementById(id);
 const template=`<div class="wrap">
<div class="crumb"><span data-icon="home"></span> Ampliaciones OM5 <span data-icon="right"></span> <b>Documentos adicionales</b></div>
<section id="list">
<div class="heading"><div><h1>Documentos adicionales</h1><p>Selecciona un expediente para consultar sus cartas y registrar documentos adicionales.</p></div></div>
<form class="card pad" id="filters">
<div class="row"><h2 class="blocktitle" data-icon="filter">Filtros de consulta</h2><button type="button" class="plain" id="more" aria-expanded="false" aria-controls="advanced" data-icon="sliders">Más filtros</button></div>
<div class="grid filters">
<label>Expediente<span class="iconInput" data-icon="search"><input id="query" placeholder="Solicitud, sector, solicitante o distrito" type="search"></span></label>
<label>Modalidad<input id="mode" list="modeOpts" placeholder="Todas" autocomplete="off"><datalist id="modeOpts"></datalist></label><label>Estado del expediente<select id="state"></select></label>
</div>
<div class="grid" id="advanced" hidden>
<label>Registro desde<input type="date" id="from"></label><label>Registro hasta<input type="date" id="to"></label>
<label>Unidad empresarial<input id="unit" list="unitOpts" placeholder="Todas" autocomplete="off"><datalist id="unitOpts"></datalist></label><label>Etapa actual<select id="stage"></select></label>
<label>Responsable<input id="owner" list="ownerOpts" placeholder="Todos" autocomplete="off"><datalist id="ownerOpts"></datalist></label><label>Registro de adicionales<select id="available"><option value="">Todos</option><option value="yes">Algún cupo completo</option><option value="no">Ningún cupo completo</option></select></label></div>
<div class="row filterActions"><p id="searchStatus" role="status"></p><div class="tools"><button type="reset" data-icon="erase">Limpiar</button><button class="primary" id="search" data-icon="search">Consultar</button></div></div></form>
<div class="card"><div class="row tablehead"><div class="blocktitle"><h2>Bandeja de expedientes</h2><span class="count" id="count">0</span></div><small id="range"></small><button id="refresh" type="button" hidden>Actualizar</button></div>
<div class="scroller"><table aria-label="Expedientes OM5"><thead><tr><th>Ítem</th><th>Solicitud</th><th>Sector / Solicitante</th><th>Etapa actual</th><th>Estado</th><th scope="col" class="letter-total">N.º de cartas</th><th>Acción</th></tr></thead><tbody id="results"></tbody></table><div id="empty" class="empty" hidden>Pulsa Consultar para ver los expedientes.</div></div>
<div class="row foot" id="pager" hidden><span id="pages"></span><div class="tools"><button id="prev">Anterior</button><button class="primary" id="next">Siguiente</button></div></div>
</div></section>
<section id="history" hidden>
<div class="heading"><div><h1>Cartas del expediente</h1></div><button id="back" class="plain" data-icon="list">Volver a la bandeja</button></div>
<div class="card pad casebar row" id="casebar"></div>
<div id="notice" role="status" class="status" hidden></div>
<div class="card">
<div class="row tablehead"><div><div class="blocktitle"><h2>Historial de documentos</h2><span id="num" class="count"></span></div><small>Del más antiguo al más reciente</small></div>
<div class="tools"><button type="button" id="refreshDetail">Actualizar</button><select id="filterType" aria-label="Filtrar cartas por etapa"></select><button class="primary" id="new" data-icon="plus">Agregar documento</button></div></div>
<div class="scroller"><table aria-label="Historial cronológico de cartas" id="letters"><thead><tr><th>Ítem</th><th>Fecha</th><th>Tipo de documento / Etapa</th><th>N.º de carta o memo</th><th>Origen</th><th>Carta</th></tr></thead><tbody id="rows"></tbody></table><div class="empty" id="noDocs" hidden>Sin documentos en esta selección.</div></div>
<div class="foot" data-icon="lock">Los documentos de OM5 son de solo consulta. «Carga» indica la fecha del adjunto cuando falta la de emisión. Los documentos sin fecha se muestran al final.</div></div>
</section>
</div>
<dialog id="dialog" aria-labelledby="dialogTitle"></dialog>
<dialog id="viewer" aria-labelledby="viewerTitle"></dialog>
`;
const paths={
 menu:'M3 5h18M3 12h18M3 19h18',lab:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
 home:'M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 sliders:'M3 6h4m4 0h10M3 18h10m4 0h4M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 filter:'M3 4h18l-7 9v6l-4 2v-8z',erase:'M3 14L14 3l7 7-11 11H8l-5-5zM8 9l7 7M10 21h11',
 plus:'M12 4v16M4 12h16',folder:'M3 7V4h7l2 3h9v13H3zM3 10h18M12 12v6m-3-3h6',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6',
 check:'M5 3h13v7M5 3v18h7M8 7h7M8 11h4M22 17a5 5 0 1 1-10 0 5 5 0 1 1 10 0m-7 0 1.5 1.5 3-3',
 eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.7v.3',
 close:'M5 5l14 14M19 5 5 19',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 clip:'M9 4H5v18h14V4h-4M9 2h6v5H9zM9 14l2 2 5-5',
 mail:'M2 5h20v14H2zM2 6l10 8L22 6',bag:'M2 7h20v14H2zM8 7V3h8v4M2 12h20M12 11v3',
 history:'M3 12a9 9 0 1 1 2.5 6M3 5v7h6M12 7v6l4 2',
 map:'M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15M16 6v15',
 tower:'M12 9 8 21m4-12 4 12M9 18h6M8 5q-4 4 0 8M16 5q4 4 0 8M5 2q-7 7 0 14M19 2q7 7 0 14',
 list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
 pen:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4M12 21h10',
 bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',copy:'M8 8h12v14H8zM4 16V3h12v2',
 attach:'M8 12l7-7a4 4 0 1 1 6 6L11 21a6 6 0 1 1-8-8L14 2M7 15l10-10'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const day=s=>s?s.split('-').reverse().join('/'):'Sin fecha';
const dest='Gestión de expedientes',mass='Asignación de memorando masivo a la GT';
const types=[
 {name:'Observación de expediente',cap:3,section:'Revisión del expediente',icon:'file'},
 {name:'Observación de campo',cap:3,section:'Inspección de campo',icon:'clip'},
 {name:'Envío individual a UMD',cap:1,section:'Montaje · Memorando individual a la GT',icon:'mail'},
 {name:'Envío masivo a UMD',cap:4,section:'Memorandos masivos',icon:'copy'},
 {name:'Memorando Respuesta GC',cap:1,section:'Inspección de campo · Memorando de respuesta al solicitante',icon:'check'}
];
// El orden de presentación es independiente del código de cada tipo guardado.
const stageOrder=[0,1,4,2,3];
let session='',gen=0,running=false,items=null,hits=[],page=0,selected=null,editable=false,previousScroll=0;
const size=20, urls=new Set();
const valid=t=>t===gen&&!!session&&session===window.hidraSessionToken&&!host.classList.contains('hidden')&&window.HDMenu214?.canTab(tab);
const compare=(a,b)=>(a.date||'9999-99').localeCompare(b.date||'9999-99')||a.number.localeCompare(b.number,'es',{numeric:true});
const filled=(c,i)=>!!types[i]?.cap&&c.used[i]>=types[i].cap;
const permitted=c=>types.some((_,i)=>filled(c,i));
const normalized=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const opt=(v,label)=>`<option value="${esc(v)}">${esc(label)}</option>`;
function clear(){
 ++gen;session='';items=null;selected=null;hits=[];page=0;running=false;editable=false;
 for(const dlg of root.querySelectorAll('dialog[open]'))dlg.close();
 for(const url of urls)URL.revokeObjectURL(url);
 urls.clear();root.replaceChildren();
}
const observer=new MutationObserver(()=>{if(session&&!valid(gen))clear()});
for(const [target,key] of [[host,'class'],[document.body,'data-hd-auth-state'],[document.getElementById(cartas?'hdCartasOM5Launch':'tab-btn-adicionales-om5'),'data-hd214-denied']]){
 if(target)observer.observe(target,{attributes:true,attributeFilter:[key]});
}
function open(){
 if(valid(gen))return;
 clear();session=window.hidraSessionToken;
 if(!valid(gen)){clear();return}
 root.innerHTML=template;
 if(cartas){
   root.querySelector('.crumb b').textContent='Consulta de cartas';
   root.querySelector('h1').textContent='Cartas registradas';
   root.querySelector('.heading p').textContent='Consulta los archivos registrados en los expedientes OM5. Los documentos generados en Word solo aparecen si se adjuntaron al expediente.';
   $('new').hidden=true;
 }
 root.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
 $('filterType').innerHTML=opt('','Todas las etapas')+stageOrder.map(i=>opt(i,types[i].name)).join('');
 $('dialog').oncancel=e=>{if(running)e.preventDefault()};
 $('dialog').onclose=e=>{if(!e.target.open)e.target.replaceChildren()};
 options();
 $('more').onclick=()=>expand($('advanced').hidden);
 $('filters').onsubmit=e=>{e.preventDefault();search(false)};
 $('filters').onreset=()=>{if(running)return;expand(false);hits=items||[];page=0;inbox();$('searchStatus').textContent=''};
 $('filters').oninput=()=>{$('searchStatus').textContent='Pulsa Consultar para aplicar los filtros.'};
 $('refresh').onclick=()=>search(true);
 $('prev').onclick=()=>{if(page){page--;inbox()}};
 $('next').onclick=()=>{if((page+1)*size<hits.length){page++;inbox()}};
 $('results').onclick=e=>{
   const tr=e.target.closest('tr[data-pos]');
   if(tr&&!running)detail(hits[Number(tr.dataset.pos)],tr.querySelector('button'));
 };
 $('refreshDetail').onclick=()=>detail(selected,$('refreshDetail'));
 $('back').onclick=()=>{selected=null;$('history').hidden=true;$('list').hidden=false;$('rows').replaceChildren();$('casebar').replaceChildren();applyFilters();window.scrollTo(0,previousScroll)};
 $('filterType').onchange=()=>{letters();$('notice').hidden=true};
 $('new').onclick=choose;
 $('rows').onclick=e=>{
  const b=e.target.closest('button[data-act]');if(!b||running||!selected)return;
  const d=selected.docs.find(doc=>doc.uid===b.dataset.uid);if(!d)return;
  if(b.dataset.act==='view')preview(d,b,Number(b.dataset.idx));
  else if(d.ad&&editable&&b.dataset.act==='edit')edit(d.type,d);
  else if(d.ad&&editable&&window.HDMenu214.manage(tab)&&b.dataset.act==='delete')removeDoc(d);
 };
}
async function call(op,params={},t=gen){
 if(!valid(t))throw Error('La sesión ya no está activa.');
 const res=await window.postGateway({action:'hdAdicionalesOM5',op,...params,...(cartas?{vista:'cartas'}:{})},['crear','editar','archivo'].includes(op)?180000:95000);
 if(!valid(t))throw Error('Se cerró la consulta.');
 if(!res?.success||!Array.isArray(res.caps))throw Error('Verifica la implementación de Documentos adicionales en Apps Script.');
 if(res.caps[4]!==1)throw Error('Actualiza la implementación de HD_DocumentosAdicionales.gs para habilitar Memorando Respuesta GC.');
 res.caps.forEach((cap,i)=>{if(types[i])types[i].cap=cap});
 editable=!cartas&&res.editable===true;
 return res;
}
function message(el,txt,error=false){
 if(!el)return;
 el.classList.toggle('error',error);el.textContent=txt;el.hidden=!txt;
}
async function task(button,fn,errorPanel,onError){
 if(running||!valid(gen))return;
 const t=gen,html=button.innerHTML,controls=Array.from(root.querySelectorAll('input:enabled,button:enabled,select:enabled,textarea:enabled'));
 running=true;
 controls.forEach(c=>c.disabled=true);
 button.setAttribute('aria-busy','true');button.innerHTML='<span class="spin"></span>Procesando…';
 let restored=false;
 function restore(){
  if(restored||gen!==t)return;
  restored=true;running=false;controls.forEach(c=>c.disabled=false);
  button.removeAttribute('aria-busy');button.innerHTML=html;
 }
 try{
   const done=await fn(t);
   if(valid(t)){restore();if(done)done()}
 }catch(e){
   if(valid(t)&&!onError?.(e)){message(errorPanel,e.message||'No se pudo completar la operación.',true);errorPanel.scrollIntoView({block:'nearest'})}
 }finally{restore()}
}
function options(){
 const list=items||[];
 for(const k of ['mode','unit','owner']){
  $(k+'Opts').innerHTML=[...new Set(list.map(r=>r[k]).filter(Boolean))].sort().map(s=>opt(s,s)).join('');
 }
 for(const [k,initial] of [['state',['Pendiente','Observado','Conforme']],['stage',['Registro','Revisión del expediente','Inspección de campo','Ejecución UMD','Gestión del cliente']]]){
  const previous=$(k).value;
  const vals=new Set([...initial,...list.map(r=>r[k]),previous==='__empty'?'':previous].filter(Boolean));
  $(k).innerHTML=opt('',k==='state'?'Todos':'Todas')+Array.from(vals).map(v=>opt(v,v)).join('')+(k==='state'&&!vals.has('__empty')?opt('__empty','Sin registrar'):'');
  $(k).value=previous;
 }
}
function expand(on){
 $('advanced').hidden=!on;$('more').setAttribute('aria-expanded',on);
 $('more').innerHTML=icon('sliders')+(on?'Ocultar filtros':'Más filtros');
}
function search(force){
 if(running)return;
 if($('from').value&&$('to').value&&$('from').value>$('to').value){
  expand(true);message($('searchStatus'),'La fecha final debe ser igual o posterior a la inicial.',true);return;
 }
 page=0;
 if(items&&!force){applyFilters();return}
 task($(force?'refresh':'search'),async t=>{
   const res=await call('listar',{},t);
   if(res.items.some(c=>!Number.isInteger(c.totalCartas)||c.totalCartas<0)){
     throw Error('Para ver el número de cartas, actualiza HD_DocumentosAdicionales.gs e implementa la nueva versión de Apps Script.');
   }
   return ()=>{items=cartas?res.items.filter(c=>c.totalCartas>0):res.items;options();$('refresh').hidden=false;applyFilters()};
 },$('searchStatus'));
}
function applyFilters(){
 const query=norm($('query').value),from=$('from').value,to=$('to').value,a=$('available').value;
 const fields=['mode','unit','owner'].map(k=>[k,normalized($(k).value)]);
 const state=$('state').value,stage=$('stage').value;
 hits=(items||[]).filter(c=>(!from||c.start>=from)&&(!to||c.start&&c.start<=to)&&
   (!state||(state==='__empty'?!c.state:c.state===state))&&(!stage||c.stage===stage)&&
   fields.every(([k,val])=>!val||normalized(c[k])===val)&&(!a||permitted(c)===(a==='yes'))&&
   (!query||[...c.sol,c.sector,c.party,c.district,c.item].some(v=>norm(v).includes(query))));
 page=Math.max(0,Math.min(page,Math.ceil(hits.length/size)-1));
 inbox();message($('searchStatus'),hits.length===1?'1 expediente encontrado':hits.length+' expedientes encontrados');
}
function badge(value){
 const key=norm(value);
 return `<span class="badge ${key==='conforme'?'good':key.includes('observ')?'bad':key==='pendiente'?'warn':''}">${esc(value||'Sin registrar')}</span>`;
}
function inbox(){
 const pos=page*size,rows=hits.slice(pos,pos+size);
 $('count').textContent=hits.length;$('empty').hidden=!!rows.length;
 $('empty').textContent=items?'Sin coincidencias. Revisa los filtros o pulsa Limpiar.':'Pulsa Consultar para ver los expedientes.';
 $('range').textContent=rows.length?`${pos+1}–${pos+rows.length} de ${hits.length}`:'';
 $('pager').hidden=hits.length<=size;$('prev').disabled=!page;$('next').disabled=pos+size>=hits.length;
 $('pages').textContent=`Página ${page+1} de ${Math.ceil(hits.length/size)}`;
 $('results').innerHTML=rows.map((c,j)=>`<tr data-pos="${pos+j}"><td>${esc(c.item||pos+j+1)}</td><td class="tight">${c.sol.map(esc).join('<br>')||'—'}</td>
 <td class="wraptext"><strong>${esc(c.sector||'Sin sector')}</strong><small>${esc(c.party)}</small></td><td>${esc(c.stage)}</td><td>${badge(c.state)}</td>
 <td class="letter-total"><span class="letter-amount${c.totalCartas===0?' empty-count':''}">${c.totalCartas}</span><span class="letter-label">${c.totalCartas===1?'carta':'cartas'}</span></td>
 <td><button class="primary" aria-label="Ver cartas de ${esc(c.sector)}">${icon('eye')}Ver cartas</button></td></tr>`).join('');
}
function detail(c,button){
 if(!c)return;
 const refreshing=c===selected;
 task(button,async t=>{
   const res=await call('consultar',{expedienteId:c.id},t);
   return ()=>{
    if(!refreshing)previousScroll=window.scrollY;
    selected=c;
    $('list').hidden=true;$('history').hidden=false;
    $('casebar').innerHTML=`<div><div class="overline">Ampliaciones OM5 · ${esc(c.mode||'Sin modalidad')}</div><h2>${esc(c.sector||'Sin sector')}</h2><p>${esc([c.district,c.party].filter(Boolean).join(' · '))}</p></div><div class="ref"><span class="overline">Solicitud</span>${c.sol.map(esc).join('<br>')||'—'}</div>`;
    update(res,refreshing?'Historial actualizado.':'');
   };
 },refreshing?$('notice'):$('searchStatus'));
}
function update(res,txt){
 if($('dialog').open)$('dialog').close();
 selected.used=res.used;selected.docs=res.docs.slice().sort(compare);
 // Actualizar la misma fila de la bandeja aun si el historial está filtrado.
 selected.totalCartas=selected.docs.length;
 $('filterType').value='';message($('notice'),txt);
 letters();host.scrollIntoView({block:'start'});
}
function action(k,uid,ico,label,cl='',idx=0,title=''){
 return `<button type="button" data-act="${k}" data-uid="${esc(uid)}" data-idx="${idx}" class="${cl}" aria-label="${esc(label)}" title="${esc(label)}">${icon(ico)}${title}</button>`;
}
function letters(){
 const c=selected,f=$('filterType').value,rows=c.docs.filter(d=>f===''||d.type===+f);
 $('num').textContent=rows.length;$('noDocs').hidden=!!rows.length;
 $('new').disabled=!editable;
 $('new').innerHTML=!editable?icon('lock')+'Solo consulta':permitted(c)?icon('plus')+'Agregar documento':icon('lock')+'Ver disponibilidad';
 $('rows').innerHTML=rows.map((d,i)=>{
  const files=d.files.map((file,n)=>action('view',d.uid,'eye','Ver archivo · '+file.name,'view',n,d.files.length===1?'Ver':'Ver '+(n+1))).join('');
  const editButtons=editable&&d.ad?(filled(c,d.type)?action('edit',d.uid,'pen','Editar adicional','plain'):'')+(window.HDMenu214.manage(tab)?action('delete',d.uid,'bin','Eliminar adicional','danger plain'):''):'';
  return `<tr><td>${i+1}</td><td class="date mono">${day(d.date)}${d.uploaded?'<small>Carga</small>':''}</td><td>${types[d.type].name}</td>
  <td class="wraptext"><strong>${esc(d.number||'Sin número')}</strong></td>
  <td>${d.ad?'<span class="badge good">Adicional</span>':'<span class="badge">'+icon('lock')+'OM5</span>'}</td>
  <td><div class="fileactions">${files||'<small>Sin archivo</small>'}${editButtons}</div></td></tr>`;
 }).join('');
}
function popup(title,html){
 const modal=$('dialog');
 modal.innerHTML=`<div class="head row"><h2 id="dialogTitle">${esc(title)}</h2><button type="button" aria-label="Cerrar" data-cancel>${icon('close')}</button></div>${html}`;
 modal.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{if(!running)modal.close()});
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
const cancel='<button type="button" data-cancel>Cancelar</button>';
function choose(){
 if(!selected||!editable)return;
 const c=selected;
 popup('Disponibilidad por etapa',`<div class="pad"><h3>${esc(c.sector)}</h3><p>Solo puedes agregar documentos cuando se completen los cupos de la etapa en OM5.</p>
 ${stageOrder.map(i=>{
 const t=types[i],a=filled(c,i),used=c.used[i],free=t.cap-used;
 return `<div class="slot row"><div class="stageIcon">${icon(t.icon)}</div><div class="info"><strong>${t.name}</strong><small>${used} de ${t.cap} en OM5 · ${a?'Cupo completo':free===1?'Queda 1 espacio':'Quedan '+free+' espacios'}</small></div>
 <div class="option"><button data-add="${i}" ${a?'class="primary"':'disabled'}>${icon(a?'plus':'lock')}${a?'Agregar':'Bloqueado'}</button>${a?'':`<button class="plain" data-source="${i}">Ver dónde registrar</button>`}</div></div>`
 }).join('')}
 <p class="small" style="margin:14px 0 0">En envíos masivos se cuentan los cuatro memorandos vigentes que admite el historial, aunque la ficha solo muestre el último.</p></div><div class="foot"><button data-cancel>Cerrar</button></div>`);
 $('dialog').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>edit(+b.dataset.add));
 $('dialog').querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>source(+b.dataset.source));
}
function source(i){
 const t=types[i],n=t.cap-selected.used[i],canGo=i!==3||window.HDMenu214?.canTab('memo');
 popup('Registro en el módulo de origen',`<div class="pad"><div class="labelbox"><b>${t.name}</b>${esc(selected.sector)}</div><h3 style="margin:18px 0 6px">${n===1?'Queda un espacio':'Quedan '+n+' espacios'} en OM5</h3>
 <p>Para registrar el siguiente documento, abre esta ruta en DUKE.</p>
 <div class="fieldlist">${['Ampliaciones OM5',i===3?mass:dest,i===3?selected.mode:'Solicitud '+selected.sol.join(' / '),t.section].map((s,j)=>`<div class="flex"><span class="count">${j+1}</span>${esc(s)}</div>`).join('')}</div></div>
 <div class="foot"><button id="again">Volver a las etapas</button>${canGo?'<button id="origin" class="primary">Ir al módulo de origen</button>':''}</div>`);
 $('again').onclick=choose;
 if(canGo)$('origin').onclick=()=>{$('dialog').close();document.getElementById(i===3?'hdMemoLaunch':'tab-btn-om5')?.click()};
}
function encodeFile(file){
 return new Promise((resolve,reject)=>{
   const r=new FileReader();
   r.onload=()=>resolve(String(r.result).split(',')[1]);
   r.onerror=r.onabort=()=>reject(Error('No se pudo leer el archivo. Vuelve a seleccionarlo.'));
   r.readAsDataURL(file);
 });
}
function edit(i,d){
 const c=selected;
 if(!editable||!filled(c,i)||d&&(!d.ad||d.type!==i||!c.docs.includes(d)))return;
 popup(d?'Editar documento adicional':'Registrar documento adicional',`<form id="editor"><div class="pad fieldlist">
 <div class="labelbox"><b>${types[i].name}</b>${esc(c.sector)} · ${esc(c.sol.join(' / '))}</div>
 <div class="grid pair"><label>N.º de carta o memorando<input id="number" maxlength="80" required value="${esc(d?.number)}" placeholder="Ej. GC-0890-2026"></label><label>Fecha del documento<input type="date" id="date" required value="${esc(d?.date)}" min="1900-01-01" max="9999-12-31"></label></div>
 <label>Asunto u observación<textarea id="note" maxlength="1600" placeholder="Descripción breve del documento">${esc(d?.note)}</textarea></label>
 <div class="upload"><label for="file">${i===4?'Adjuntar memorando':'Adjuntar carta'}</label>
 <input type="file" id="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" hidden>
 <div class="tools"><button type="button" id="pick"></button>
 <button type="button" class="primary" id="seeFile" aria-haspopup="dialog" disabled>${icon('eye')}Ver archivo</button></div>
 <small id="fileInfo" role="status"></small></div>
 <p id="err" role="alert" hidden></p></div>
 <div class="foot">${d?'':'<button type="button" id="choose">Cambiar etapa</button>'}${cancel}<button id="save" class="primary" type="submit">${icon('check')}Guardar adicional</button></div></form>`);
 if(!d)$('choose').onclick=choose;
 const picker=$('file'),previous=d?.files[0];
 let file=null;
 function updateFile(){
  const attached=file||previous;
  $('seeFile').disabled=!attached;
  $('pick').innerHTML=icon('attach')+(attached?'Cambiar archivo':'Seleccionar archivo');
  $('fileInfo').classList.toggle('ready',!!attached);
  $('fileInfo').textContent=file?file.name+' · '+(file.size<1048576?Math.ceil(file.size/1024)+' KB':(file.size/1048576).toFixed(1)+' MB'):previous?'Archivo guardado · '+previous.name:'PDF, JPG o PNG de hasta 10 MB.';
  message($('err'),'');
 }
 updateFile();
 $('pick').onclick=()=>picker.click();
 picker.onchange=()=>{
  const picked=picker.files[0];
  if(!picked)return;
  picker.value='';
  const extension=picked.name.split('.').pop().toLowerCase();
  if(!/\.(pdf|png|jpe?g)$/i.test(picked.name)||picked.name.length>220||
     !picked.size||picked.size>10485760||({pdf:'application/pdf',png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg'})[extension]!==picked.type){
   message($('err'),'Selecciona un PDF, JPG o PNG válido de hasta 10 MB con nombre de hasta 220 caracteres.'+((file||previous)?' Se conserva el archivo anterior.':''),true);
   return;
  }
  file=picked;updateFile();
 };
 $('seeFile').onclick=()=>{
  if(file)displayFile(file,{type:i,number:$('number').value.trim()||'Sin número',date:$('date').value},true);
  else if(previous)preview(d,$('seeFile'),0,true);
 };
 $('editor').onsubmit=e=>{
  e.preventDefault();
  if(running||selected!==c||!filled(c,i))return;
  const params={expedienteId:c.id,tipo:i,numero:$('number').value.trim(),fecha:$('date').value,asunto:$('note').value.trim()};
  if(!norm(params.numero))return message($('err'),'Escribe el número del documento.',true);
  if(!file&&!previous)return message($('err'),'Adjunta el documento antes de guardar.',true);
  if(d){params.uid=d.uid;params.version=d.version}
  message($('err'),'');
  task($('save'),async t=>{
    if(file){params.nombre=file.name;params.base64=await encodeFile(file)}
    const data=await call(d?'editar':'crear',params,t);
    return ()=>update(data,params.numero+' · '+(d?'Cambios guardados.':'Documento adicional registrado.'));
  },$('err'));
 };
}
function removeDoc(d){
 if(!editable||!d.ad)return;
 popup('Eliminar adicional',`<div class="pad"><p>¿Quieres retirar el documento <b>${esc(d.number)}</b> del historial?</p><div class="labelbox">${esc(selected.sector)} · ${types[d.type].name}</div>
 <p class="error" id="err" hidden role="alert"></p></div><div class="foot">${cancel}<button id="remove" class="danger">${icon('bin')}Eliminar adicional</button></div>`);
 $('remove').onclick=()=>task($('remove'),async t=>{
  const res=await call('eliminar',{expedienteId:selected.id,uid:d.uid,version:d.version,confirmar:'ELIMINAR_ADICIONAL'},t);
  return ()=>update(res,'Se retiró el documento adicional '+d.number+'.');
 },$('err'));
}
function preview(doc,button,idx,draft=false){
 if(!doc?.files[idx])return;
 const errorPanel=$(draft?'err':'notice');
 message(errorPanel,'');
 task(button,async t=>{
   const args={expedienteId:selected.id,uid:doc.uid,version:doc.version,indice:idx};
   const first=await call('archivo',{...args,parte:0},t);
   if(!Number.isInteger(first.total)||first.total<1||first.total>4||!['application/pdf','image/png','image/jpeg','image/gif','image/webp'].includes(first.mime))throw Error('Archivo no válido.');
   const pieces=[];
   function add(r,i){
     if(!r.base64||i!==r.parte||first.tag!==r.tag||first.total!==r.total)throw Error('El archivo cambió durante la consulta.');
     const raw=atob(r.base64),arr=new Uint8Array(raw.length);
     for(let j=0;j<raw.length;j++)arr[j]=raw.charCodeAt(j);
     pieces[i]=arr;
   }
   add(first,0);
   if(first.total>1){
    let next=1;
    const worker=async()=>{while(next<first.total){const i=next++;add(await call('archivo',{...args,parte:i,tag:first.tag},t),i)}};
    await Promise.all([worker(),worker()]);
   }
   return ()=>displayFile(new File(pieces,first.nombre,{type:first.mime}),doc,draft);
 },errorPanel,window.HDMensajes?.avisoAdjunto);
}
function displayFile(file,doc,draft){
 const viewer=$('viewer');if(viewer.open)return;
 const url=URL.createObjectURL(file);urls.add(url);
 const content=file.type==='application/pdf'?`<iframe title="Vista del documento PDF" src="${url}"></iframe>`:`<img alt="Carta adjunta" class="attachment" src="${url}">`;
 viewer.innerHTML=`<div class="head row"><h2 id="viewerTitle">${draft?'Vista previa':'Documento '+esc(doc.number)}</h2><button aria-label="Cerrar vista previa" data-close>${icon('close')}</button></div>
 <div class="viewbody"><div class="meta row"><div><h3>${esc(file.name)}</h3>
 <small>${esc(doc.number)} · ${doc.uploaded?'Carga · ':''}${day(doc.date)} · ${esc(selected.sector)}</small></div>
 <span class="badge">${icon('lock')}${draft?'Vista previa':(doc.ad?'Adicional':'OM5')+' · Solo lectura'}</span></div>
 ${!draft&&doc.note?'<p class="note">'+esc(doc.note)+'</p>':''}<div class="viewfile">${content}</div></div>
 <div class="foot"><a href="${url}" target="_blank" rel="noopener noreferrer">Abrir en otra pestaña</a><a download="${esc(file.name)}" href="${url}">${doc.type===4?'Descargar memorando':'Descargar carta'}</a>
 <button type="button" data-close class="primary">${draft?'Volver al formulario':'Cerrar'}</button></div>`;
 viewer.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>viewer.close());
 const image=viewer.querySelector('.attachment');
 if(image)image.onerror=()=>{image.parentNode.textContent='No se pudo mostrar la imagen. Puedes abrirla en otra pestaña o descargarla.'};
 viewer.addEventListener('close',()=>{
  if(!viewer.open)viewer.replaceChildren();
  URL.revokeObjectURL(url);urls.delete(url);
 },{once:true});
 viewer.showModal();
}
return Object.freeze({open,clear});
}
window.DukeAdicionalesOM5=createView(document.getElementById('tab-adicionales-om5'),false);
let reader=null;
window.dukeCartasConsulta25=function(){
 const mount=document.getElementById('hdCartasMount');
 let panel=document.getElementById('hdConsultaCartas25');
 const read=window.HDMenu214?.level('cartas-om5')==='C';
 if(!panel&&read){
  panel=document.createElement('div');panel.id='hdConsultaCartas25';mount.after(panel);
  reader=createView(panel,true);
  new MutationObserver(()=>{if(document.getElementById('tab-cartas-om5').classList.contains('hidden'))reader.clear()})
   .observe(document.getElementById('tab-cartas-om5'),{attributes:true,attributeFilter:['class']});
 }
 mount.hidden=read;mount.style.display=read?'none':'';
 if(panel){panel.hidden=!read;if(read)reader.open();else reader.clear();}
 return read;
};
})();
