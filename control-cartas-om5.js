// DUKE · Control de Observaciones y Cartas OM5. Vista aislada y de solo consulta.
(()=>{
'use strict';
const tab='control-cartas-om5', host=document.getElementById('tab-'+tab);
if(!host || host.shadowRoot)return;
const root=host.attachShadow({mode:'open'});
const $=id=>root.getElementById(id);
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const norm=v=>String(v??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=s=>s?s.split('-').reverse().join('/'):'—';
const groups=['Todos','Con cartas · Total','Con cartas · Con archivo','Con cartas · Sin archivo','Sin cartas'];
const stages=['','Revisión de expediente','Inspección de campo','Conformidad individual','Derivación individual a GT','Derivación masiva a GT'];
const types=['','Observación documental','Observaciones de campo','Carta al solicitante','Modalidad independiente','Envío por paquete'];

const headers=['Ítem','N.º de solicitud','Sector','Solicitante','UUEE','Etapa','Modalidad','N.º de carta','Fecha de emisión','Fecha de envío'];

let session='', epoch=0, data=null, pool=[], selected=[], label='', busy=false, url='';
const active=()=>!host.classList.contains('hidden')&&!!window.hidraSessionToken&&window.HDMenu214?.canTab(tab);
const valid=t=>epoch===t && active() && session===window.hidraSessionToken;
function revoke(){
  if(url)URL.revokeObjectURL(url);
  url='';
}
function sync(){
  if(session && !valid(epoch)){
    epoch++; session=''; data=null; pool=[]; selected=[]; busy=false; label='';
    if($('modal')?.open)$('modal').close();
    revoke(); root.innerHTML='';
  }
  if(!active()||session)return;
  session=window.hidraSessionToken;
  root.innerHTML=`<style>
:host{min-width:0;color:#183f39;font:14px/1.45 "Segoe UI",Arial,sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,input,select{font:inherit;color:inherit}
button,select{cursor:pointer}
button{border:0;background:transparent;font-weight:650}
button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #509bdd;outline-offset:1px}
h1{font:normal clamp(28px,2.6vw,42px) Georgia;margin:0 0 6px;letter-spacing:-.6px}
.heading{border-left:5px solid #ba9a54;padding-left:16px;margin-bottom:22px}
.muted,.heading div{color:#56706a}
section,details{background:white;border:1px solid #d7e1dc;border-radius:11px;margin:16px 0;overflow:hidden}
h2{font-size:17px;margin:0}
.bar,summary{display:flex;align-items:center;gap:12px;justify-content:space-between;padding:15px 18px;flex-wrap:wrap}
summary{cursor:pointer;font-weight:bold;color:#235c51}
summary:after{content:'+';font-size:18px}
details[open] summary:after{content:'−'}
details ol{margin:0 20px 18px 14px;line-height:1.7}

form{display:flex;align-items:end;gap:12px;padding:16px 18px;flex-wrap:wrap}
label{display:grid;gap:6px;font-size:13px;font-weight:650;flex:1 1 130px}
label:first-child{flex:2 1 190px}
input,select{width:100%;min-width:0;padding:8px;background:#fafcfb;border:1px solid #cbd9d4;border-radius:6px;height:40px;font-weight:400}
.primary,.outline{background:#14644e;color:white;border-radius:7px;padding:10px 16px;min-height:40px}
.primary:hover{background:#104b3d}
.outline{background:white;border:1px solid #b9cdc6;color:#195846}
.scroll{overflow:auto}
table{border-collapse:separate;border-spacing:0;width:100%;text-align:left;font-size:13px}
th,td{padding:11px 14px;border-bottom:1px solid #e1e8e4}
th{background:#1b4a40;color:white;font-weight:650;white-space:normal}
tbody tr:hover{background:#f7faf8}
td small{display:block;color:#607972;font-size:12px;margin-top:3px}
#report td:first-child{font-weight:650;min-width:0}
#report td:not(:first-child),#report th:not(:first-child){text-align:center}
#report td{padding:9px 12px}
#report thead tr:first-child th:nth-child(3){background:#12644c}
#report{min-width:680px}
#report th{position:static}
#report thead tr+tr th{text-align:center;background:#edf5f2;color:#16483e;border-right:1px solid #dae6df}
#report thead tr+tr th:last-child{background:#fff5de;color:#805410}
#report th:nth-child(4){background:#8d4936}

.num{border-radius:6px;min-width:38px;padding:6px 9px;color:#195e84;font-size:15px;font-variant-numeric:tabular-nums;text-decoration:underline;text-underline-offset:3px}
.c2{background:#fcece6;color:#9e3c25}
.c3{background:#fcf4e1;color:#896014}
.c4{background:#e5f5ed;color:#14644e}
.zero{background:none;color:#768a84;font-weight:400}
.num:hover,.num.selected{background:#155e4d;color:white}
tfoot{background:#e7f0eb;font-weight:bold}
.note{margin:0;padding:13px 18px;font-size:13px;color:#506b62}
.tag{color:#12634d;background:#e4f3eb;padding:5px 10px;border-radius:5px;font-weight:650}
#detail{scroll-margin-top:12px}
#rows td{white-space:nowrap}
#rows td:nth-child(3),#rows td:nth-child(6){min-width:180px;max-width:245px;white-space:normal}
#rows td:last-child{min-width:0;white-space:normal}
#rows tr:nth-child(even){background:#f4f8f6}
#rows button{color:#135e78;text-decoration:underline}
.empty{padding:26px;text-align:center}
dialog{border:0;border-radius:14px;max-width:min(550px,94vw);padding:24px;color:inherit}
dialog::backdrop{background:#082b2766}
dialog li{padding:8px 0}
dialog h2{font-size:21px}
.primary:disabled{opacity:.5;cursor:default}

#list #rows td{min-width:0;max-width:none;padding:10px 9px;white-space:nowrap}

#list #rows td[rowspan]:is(:nth-child(3),:nth-child(4),:nth-child(6)){white-space:normal;min-width:118px;max-width:172px}

#list #rows th{padding:12px 9px;white-space:normal}

#list #rows td:not([rowspan]){text-align:center}

#list #rows th:nth-last-child(-n+3){text-align:center;background:#146450}

#list #rows td button{padding:3px;text-underline-offset:3px}

#list #rows tbody:hover{background:#eef6ef}


.wrap{padding:16px 0;max-width:100%;min-width:0}
form{align-items:flex-end}
label{min-width:0}
button.primary,button.outline{height:42px;line-height:20px;padding:10px 13px}
form input,form select{height:42px}
@supports not (aspect-ratio:1){
  form>*{margin:4px}
}
select{min-width:0;text-overflow:ellipsis}
#status:not(:empty){margin:0;padding:0 18px 14px}
#status:empty,#alert:empty{display:none}
#status.error,#alert{color:#a23421}
#alert{padding:12px}
#list{max-height:68vh}
thead th{position:sticky;top:0;z-index:1}
#list td{overflow-wrap:anywhere}
#list td[rowspan]{white-space:pre-line}
#list td:first-child[rowspan]{text-align:center}
#list #rows td.letter{white-space:normal;max-width:230px;min-width:110px}
#list #rows td.letter button{overflow-wrap:anywhere}
#list #rows td[rowspan]:nth-child(2){min-width:118px}
#rows button,#content button,#content a{color:#135e78;text-decoration:underline;text-underline-offset:3px}
#content button{padding:7px;overflow-wrap:anywhere}
#content td,#content p,#title{overflow-wrap:anywhere}
#content p{margin:0 0 12px}
#content iframe,#content img{display:block;width:100%;height:60vh;object-fit:contain;border:0}
dialog{width:820px;max-width:94vw;max-height:92dvh;padding:18px}
dialog .bar{padding:0 0 14px}
dialog h2{font-size:18px;flex:1;min-width:0}
dialog .scroll{max-height:56vh}
button:disabled{cursor:default}
button.wait,#content button.wait{background:#1766b3;color:white;cursor:progress;border-radius:6px;text-decoration:none}
.wait:before{content:'';display:inline-block;width:13px;height:13px;vertical-align:middle;border:2px solid white;border-right-color:transparent;border-radius:50%;animation:spin .75s linear infinite;margin-right:6px}
@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:660px){
form{padding:12px;gap:9px}label:first-child,label:nth-child(4){flex-basis:100%}
label{flex-basis:42%}form button{flex:1;padding:8px 4px!important;font-size:13px}
form select{font-size:12px;padding:5px}
.bar,summary,.note{padding:12px}
#report{font-size:12px;min-width:590px}
#report td,#report th{white-space:normal;padding:9px 3px;overflow-wrap:anywhere;min-width:0}
#report td:first-child,#report thead tr:first-child th:first-child{position:sticky;left:0;width:140px;padding-left:7px;background:#f5faf8;box-shadow:1px 0 #dae6df}
#report thead tr:first-child th:first-child{background:#1b4a40}
#report small{font-size:11px}.num{min-width:34px;min-height:38px;padding:6px}
#report thead tr:first-child th:nth-child(2){width:96px}
h1{font-size:27px}#export{width:100%}dialog{padding:12px}
}
#rows .letter .attached,#content .attached{color:#086446}
#rows .letter .missing,#content .missing{color:#ac4700;text-decoration-style:dashed}
#rows .letter .unnumbered,#content .unnumbered{color:#835502}
#summaryInfo{color:#17614f;font-size:13px}
</style><div class="wrap" lang="es"><div class="heading"><h1>Control de Observaciones y Cartas</h1><div>Seguimiento de comunicaciones al solicitante y derivaciones a Gerencia Técnica.</div></div>
<section><form id="filters"><label>Buscar expediente<input id="search" placeholder="Solicitud, sector, solicitante o carta"></label><label>Unidad empresarial<select id="unit"><option value="">Todas las UUEE</option></select></label><label>Modalidad<select id="mode"><option value="">Todas las modalidades</option></select></label><label>Etapa / Comunicación<select id="stage"><option value="">Todas las etapas</option></select></label><button type="reset" class="outline">Limpiar</button><button id="query" class="primary">Consultar</button><button type="button" hidden id="refresh" class="outline">Actualizar</button></form><p id="status" role="status"></p></section>
<section id="results" hidden><div class="bar"><h2>Resumen por etapa</h2><strong id="summaryInfo"></strong><span class="muted" id="cut"></span></div>
<div class="scroll"><table id="report"><thead><tr><th scope="col" rowspan="2">Etapa / Comunicación</th><th scope="col" rowspan="2">N.º de expedientes</th><th scope="colgroup" colspan="3">Con cartas</th><th scope="col" rowspan="2">Sin cartas</th></tr><tr><th scope="col">Total</th><th scope="col">Con archivo</th><th scope="col">Sin archivo</th></tr></thead><tbody id="summary"></tbody><tfoot id="totals"></tfoot></table></div>
<p class="note">Selecciona una cifra para ver el detalle. Cada expediente cuenta una vez por etapa. El total suma las etapas y puede superar el número de expedientes únicos. «Con archivo» exige un adjunto por cada carta numerada de la etapa. Si falta alguno, el expediente figura en «Sin archivo». Sin número registrado, figura en «Sin cartas».</p></section>
<section hidden id="detail"><div class="bar"><div><h2>Detalle de expedientes</h2><div class="muted" id="caption"></div></div><button id="export" class="primary">↓ &nbsp; Exportar a Excel</button></div><p class="note">Verde indica carta con adjunto y naranja indica carta sin adjunto. Un archivo sin número se marca como «Sin número». Pulsa la solicitud para ver el historial o el número de carta para abrir su archivo. El guion indica un dato sin registrar.</p><div id="list" class="scroll"></div></section>
<details><summary>Criterios de control y secuencia de cartas</summary><ol>

<li><b>Revisión del expediente.</b> Cada observación formal requiere comunicación al solicitante. Tras el envío se espera la subsanación y su validación.</li>
<li><b>Inspección de campo.</b> Si se observan deficiencias, se exige una carta de campo. La carta documental anterior no cubre esta etapa.</li>
<li><b>Conformidad.</b> Con ambas etapas conformes y sin observaciones abiertas se envía una carta individual al solicitante.</li>
<li><b>Gerencia Técnica.</b> Después de comunicar la conformidad al solicitante. Si la base no tiene un campo de envío, se toma como referencia el número de respuesta de Gerencia Comercial. Los expedientes independientes requieren envío individual. Los demás se agrupan por paquete y se verifica que cada solicitud figure en la relación remitida.</li>

</ol></details>
<dialog id="modal" aria-labelledby="title"><div class="bar"><h2 id="title"></h2><button id="close" class="outline">Cerrar</button></div><div id="content"></div><div id="alert" role="alert"></div></dialog></div>`;
  if(window.matchMedia('(max-width:660px)').matches)$('mode').options[0].text='Todas';
  stages.slice(1).forEach((s,i)=>$('stage').add(new Option(s,i+1)));
  $('filters').onsubmit=e=>{e.preventDefault(); if(!busy&&!$('query').disabled)data?render():load($('query'))};
  $('filters').onreset=()=>queueMicrotask(()=>{if(data && valid(epoch))render()});
  $('refresh').onclick=()=>load($('refresh'));
  $('report').onclick=e=>{
    const b=e.target.closest('.num');if(!b||busy)return;
    root.querySelector('.selected')?.classList.remove('selected');
    b.classList.add('selected');drill(+b.dataset.a,+b.dataset.b);
  };
  $('list').onclick=e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    const i=+b.dataset.i;
    if(b.dataset.j===undefined)historyView(i);
    else showLetter(i,+b.dataset.j,b);
  };
  $('export').onclick=()=>run($('export'),exportBook);
  $('close').onclick=()=>$('modal').close();
  $('modal').onclose=()=>{if($('modal')&&!$('modal').open){revoke();$('content').innerHTML=''}};
  $('modal').oncancel=e=>{if(busy)e.preventDefault()};
  prepararFiltros(epoch);
}
function opciones(k,values){
  const box=$(k),value=box.value;
  const list=new Map();
  for(const raw of values){
    let v=String(raw??'').trim();
    if(!v)continue;
    if(k==='mode' && /^(independiente|sinmodalidad|vacia|observad[ao]s|atendid[ao]s)$/.test(norm(v).replace(/[^a-z0-9]/g,'')))v='Independiente';
    list.set(norm(v),v);
  }
  box.length=1;
  for(const v of [...list.values()].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})))box.add(new Option(v,v));
  box.value=list.get(norm(value))||'';
}
async function prepararFiltros(t){
  const inputs=[$('unit'),$('mode'),$('query')];
  inputs.forEach(x=>x.disabled=true);
  $('status').textContent='Cargando unidades empresariales y modalidades…';
  try{
    const res=await window.postGateway({action:'amplMetaRead',modulo:'OM5'},95000);
    if(!valid(t))return;
    const cat=res?.catalogos;
    if(!res?.success||!cat)throw Error();
    opciones('unit',cat.J||[]);
    opciones('mode',cat.A||[]);
    if($('unit').length<2||$('mode').length<2)throw Error();
    $('status').textContent='Selecciona los filtros y pulsa Consultar para ver los expedientes.';
  }catch(e){
    if(valid(t))$('status').textContent='No se cargaron todos los filtros. Pulsa Consultar para completarlos con los expedientes disponibles.';
  }finally{
    if(valid(t))inputs.forEach(x=>x.disabled=false);
  }
}
const watch=new MutationObserver(sync);
for(const [node,key] of [[host,'class'],[document.body,'data-hd-auth-state'],[document.getElementById('tab-btn-'+tab),'data-hd214-denied']]){
  if(node)watch.observe(node,{attributes:true,attributeFilter:[key]});
}
sync();

async function run(btn,task,onError){
  const t=epoch;
  if(busy||!valid(t))return;
  busy=true;
  const locked=[...root.querySelectorAll('button:enabled,input:enabled,select:enabled')];
  locked.forEach(x=>x.disabled=true);
  btn.classList.add('wait');btn.setAttribute('aria-busy','true');
  $('status').textContent='';$('status').className='';$('alert').textContent='';
  try{await task(t)}
  catch(err){
    if(valid(t)&&!onError?.(err)){
      const target=$('modal').open?$('alert'):$('status');
      target.className='error';target.textContent=err.message||'No se completó la consulta.';
      target.scrollIntoView({block:'nearest'});
    }
  }finally{
    if(t===epoch){
      busy=false;locked.forEach(x=>x.disabled=false);
      btn.classList.remove('wait');btn.removeAttribute('aria-busy');
      $('export').disabled=!selected.length;
    }
  }
}
async function request(t,op,params={}){
  if(!valid(t))throw Error('Consulta cerrada.');
  const res=await window.postGateway({action:'hdAdicionalesOM5',vista:'controlCartas',op,...params},op==='archivo'?180000:95000);
  if(!valid(t))throw Error('Consulta cerrada.');
  if(!res?.success||res.control!==1)throw Error(res?.message||'Actualiza la implementación de Apps Script para el control de cartas.');
  return res;
}
function load(btn){
  run(btn,async t=>{
    const response=await request(t,'listar');
    if(!valid(t))return;
    if (!response.porEtapa) throw Error('Actualiza HD_ControlCartasOM5.gs y publica la nueva versión.');
    data=response.items.flatMap(item=>item.stages.map(stage=>{
      const current=item.letters.filter(l=>l.stage===stage);
      const numbered=current.filter(l=>l.number);
      const category=!numbered.length ? 4 : numbered.every(l=>l.files.length) ? 2 : 3;
      const search=norm([...item.sol,item.sector,item.owner,...current.map(l=>l.number)].join(' '));
      return {...item,stage,current,category,search};
    }));
    for(const k of ['unit','mode']){
      opciones(k,[...[...$(k).options].map(o=>o.value),...data.map(r=>r[k])]);
    }
    $('cut').textContent='Consulta del '+response.corte;
    $('refresh').hidden=false;
    render();
  });
}
function render(){
  const text=norm($('search').value), stage=+$('stage').value, unit=$('unit').value, mode=$('mode').value;
  pool=data.filter(r=>(!unit||norm(unit)===norm(r.unit))&&(!mode||norm(mode)===norm(r.mode))&&(!stage||stage===r.stage)&&r.search.includes(text));
  const counts=stages.map(()=>[0,0,0,0,0]);
  for(const r of pool)for(const k of [0,r.stage]){
    counts[k][0]++;counts[k][r.category]++;
    if(r.category!==4)counts[k][1]++;
  }
  function row(k){
    const name=stages[k]||'TOTAL DE EXPEDIENTES POR ETAPA';
    return '<tr><td>'+name+(k?'<small>'+types[k]+'</small>':'')+'</td>'+counts[k].map((n,b)=>
      `<td><button class="num c${[1,1,4,3,2][b]}${n?'':' zero'}" data-a="${k}" data-b="${b}" aria-label="${name} · ${groups[b]} · ${n}">${n}</button></td>`).join('')+'</tr>';
  }
  $('summary').innerHTML=stage?row(stage):stages.slice(1).map((s,i)=>row(i+1)).join('');
  $('totals').innerHTML=row(0);
  const unique=new Set(pool.map(r=>r.id)).size;
  const orphan=pool.filter(r=>r.current.some(l=>!l.number)).length;
  $('summaryInfo').textContent=unique+' expediente'+(unique===1?' único':'s únicos')+
    (orphan?' · Registros con adjuntos sin número: '+orphan:'');
  $('results').hidden=false;$('detail').hidden=true;
  $('list').innerHTML='';selected=[];
  $('status').className='';$('status').textContent=pool.length?'':'No se encontraron expedientes con estos filtros.';
}
function values(r,i){
  const stack=fn=>r.current.map(fn).join('\n')||'—';
  return [i+1,r.sol.join('\n')||'—',r.sector||'—',r.owner||'—',r.unit||'—',stages[r.stage],r.mode,
    stack(l=>l.number||'Sin número'),stack(l=>date(l.issue)),stack(l=>date(l.sent))];
}
function letterClass(l){
  return !l.number?'unnumbered':l.files.length?'attached':'missing';
}
function letterHint(l){
  return !l.number?'Ver archivo sin número de carta':l.files.length?'Ver carta':'Sin archivo adjunto';
}
function drill(a,b){
  selected=pool.filter(r=>(!a||r.stage===a)&&(!b||(b===1?r.category!==4:r.category===b)))
    .sort((x,y)=>y.current.length-x.current.length||x.sector.localeCompare(y.sector,'es'));
  const n=selected.length;
  label=[stages[a]||$('stage').selectedOptions[0].text,groups[b],n+' registro'+(n===1?'':'s')].join(' · ');
  $('caption').textContent=label;$('export').disabled=!n;
  $('list').innerHTML=!n?'<div class="empty">No hay expedientes para esta selección.</div>':
    '<table id="rows"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead>'+selected.map((r,i)=>{
      const lines=r.current.length?r.current:[{}];
      const base=values(r,i).slice(0,7).map((v,k)=>`<td rowspan="${lines.length}">`+
        (k===1?`<button data-i="${i}" title="Ver historial de cartas">${esc(v).replaceAll('\n','<br>')}</button>`:esc(v))+'</td>').join('');
      return '<tbody>'+lines.map((l,j)=>'<tr>'+(j?'':base)+'<td class="letter">'+
        (l.files?`<button data-i="${i}" data-j="${r.letters.indexOf(l)}" class="${letterClass(l)}" title="${letterHint(l)}">${esc(l.number||'Sin número')}</button>`:'—')+
        '</td><td>'+date(l.issue)+'</td><td>'+date(l.sent)+'</td></tr>').join('')+'</tbody>';
    }).join('')+'</table>';
  $('detail').hidden=false;$('list').scrollTo(0,0);$('detail').scrollIntoView({block:'start',behavior:'smooth'});
}
function modal(title,body){
  $('title').textContent=title;$('alert').textContent='';
  $('content').innerHTML=body;
  if(!$('modal').open)$('modal').showModal();
  $('modal').scrollTop=0;
}
function historyView(i){
  const r=selected[i];
  modal('Historial de cartas',`<p>${esc([r.sol.join(', '),r.sector,r.owner].filter(Boolean).join(' · '))}</p>`+
    (r.letters.length?'<div class="scroll"><table><thead><tr><th>Etapa</th><th>N.º de carta</th><th>Fecha de emisión</th><th>Fecha de envío</th></tr></thead><tbody>'+
      r.letters.map((l,j)=>`<tr><td>${stages[l.stage]}${l.mode?'<small>'+esc(l.mode)+'</small>':''}</td><td><button data-j="${j}" class="${letterClass(l)}" title="${letterHint(l)}">${esc(l.number||'Sin número')}</button></td><td>${date(l.issue)}</td><td>${date(l.sent)}</td></tr>`).join('')+
      '</tbody></table></div>':'<p>Este expediente no tiene cartas registradas.</p>'));
  root.querySelectorAll('#content [data-j]').forEach(b=>b.onclick=()=>showLetter(i,+b.dataset.j,b));
}
function showLetter(i,j,btn){
  const r=selected[i],l=r.letters[j];
  const title=l.number?'Carta '+l.number:'Carta sin número';
  const info=`<p>${stages[l.stage]} · Emisión ${date(l.issue)} · Envío ${date(l.sent)}</p>`;
  const fromHistory=$('modal').open;
  function view(k,target){
    run(target,async t=>{
      const f=l.files[k],parts=[];
      let tag='',total=1,mime='';
      for(let parte=0;parte<total;parte++){
        const res=await request(t,'archivo',{expedienteId:r.id,numero:l.number,uid:f.uid,
          version:f.version,indice:f.indice,nombreArchivo:f.name,parte,tag});
        if(!valid(t))return;
        if(!res.base64||res.parte!==parte||!Number.isInteger(res.total)||res.total<1||res.total>4||
           (parte&&(tag!==res.tag||mime!==res.mime||total!==res.total))||
           !/^(application\/pdf|image\/(jpeg|png|gif|webp))$/.test(res.mime))throw Error('No se pudo verificar el archivo adjunto.');
        tag=res.tag;total=res.total;mime=res.mime;
        const bytes=atob(res.base64),buffer=new Uint8Array(bytes.length);
        for(let n=0;n<bytes.length;n++)buffer[n]=bytes.charCodeAt(n);
        parts.push(buffer);
      }
      if(!valid(t))return;
      revoke();url=URL.createObjectURL(new Blob(parts,{type:mime}));
      modal(title,info+`<p><a href="${url}" target="_blank" rel="noopener">Abrir en otra pestaña</a> · <a href="${url}" download="${esc(f.name||'Carta')}">Descargar</a></p>`+
        (mime==='application/pdf'?`<iframe title="Documento adjunto" src="${url}"></iframe>`:`<img alt="Documento adjunto" src="${url}">`));
    },window.HDMensajes?.avisoAdjunto);
  }
  if(l.files.length===1)return view(0,btn);
  modal(title,info+(l.files.length?l.files.map((f,k)=>`<div><button data-k="${k}">${esc(f.name||'Archivo '+(k+1))}</button></div>`).join(''):
    '<p>El número está registrado, pero no hay un archivo adjunto disponible.</p>'));
  root.querySelectorAll('#content [data-k]').forEach(b=>b.onclick=()=>view(+b.dataset.k,b));
  if(fromHistory){
    const back=document.createElement('button');back.textContent='Volver al historial';
    back.onclick=()=>historyView(i);$('content').append(back);
  }
}

// Libro autónomo OOXML. Texto en celdas inlineStr para preservar ceros iniciales y evitar fórmulas.
function exportBook(t){
  if(!selected.length||!valid(t))return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(book());a.download='DUKE_Control_Cartas_OM5.xlsx';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function book(){
  const template={"xl/worksheets/sheet1.xml": "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetPr><outlinePr summaryBelow=\"1\" summaryRight=\"1\"/><pageSetUpPr fitToPage=\"1\"/></sheetPr><dimension ref=\"A1:J6\"/><sheetViews><sheetView showGridLines=\"0\" workbookViewId=\"0\"><pane xSplit=\"2\" ySplit=\"4\" topLeftCell=\"C5\" activePane=\"bottomRight\" state=\"frozen\"/><selection pane=\"topRight\"/><selection pane=\"bottomLeft\"/><selection pane=\"bottomRight\" activeCell=\"A1\" sqref=\"A1\"/></sheetView></sheetViews><sheetFormatPr baseColWidth=\"8\" defaultRowHeight=\"15\"/><cols><col width=\"10\" customWidth=\"1\" min=\"1\" max=\"1\"/><col width=\"23\" customWidth=\"1\" min=\"2\" max=\"2\"/><col width=\"25\" customWidth=\"1\" min=\"3\" max=\"3\"/><col width=\"38\" customWidth=\"1\" min=\"4\" max=\"4\"/><col width=\"21\" customWidth=\"1\" min=\"5\" max=\"5\"/><col width=\"29\" customWidth=\"1\" min=\"6\" max=\"6\"/><col width=\"20\" customWidth=\"1\" min=\"7\" max=\"7\"/><col width=\"32\" customWidth=\"1\" min=\"8\" max=\"8\"/><col width=\"24\" customWidth=\"1\" min=\"9\" max=\"9\"/><col width=\"22\" customWidth=\"1\" min=\"10\" max=\"10\"/></cols><sheetData><row r=\"1\" ht=\"32\" customHeight=\"1\"><c r=\"A1\" s=\"1\" t=\"inlineStr\"><is><t>HIDRANDINA   /   VENTAS     &#8226;     CONTROL DE OBSERVACIONES Y CARTAS   |   OM5</t></is></c></row><row r=\"2\" ht=\"23\" customHeight=\"1\"><c r=\"A2\" s=\"2\" t=\"inlineStr\"><is><t>SELECCION</t></is></c></row><row r=\"3\" ht=\"23\" customHeight=\"1\"><c r=\"A3\" s=\"3\" t=\"inlineStr\"><is><t>CORTEOM5</t></is></c></row><row r=\"4\" ht=\"34\" customHeight=\"1\"><c r=\"A4\" s=\"4\" t=\"inlineStr\"><is><t>COL1X</t></is></c><c r=\"B4\" s=\"4\" t=\"inlineStr\"><is><t>COL2X</t></is></c><c r=\"C4\" s=\"5\" t=\"inlineStr\"><is><t>COL3X</t></is></c><c r=\"D4\" s=\"5\" t=\"inlineStr\"><is><t>COL4X</t></is></c><c r=\"E4\" s=\"5\" t=\"inlineStr\"><is><t>COL5X</t></is></c><c r=\"F4\" s=\"5\" t=\"inlineStr\"><is><t>COL6X</t></is></c><c r=\"G4\" s=\"5\" t=\"inlineStr\"><is><t>COL7X</t></is></c><c r=\"H4\" s=\"4\" t=\"inlineStr\"><is><t>COL8X</t></is></c><c r=\"I4\" s=\"4\" t=\"inlineStr\"><is><t>COL9X</t></is></c><c r=\"J4\" s=\"4\" t=\"inlineStr\"><is><t>COL10X</t></is></c></row><row r=\"5\" ht=\"45\" customHeight=\"1\"><c r=\"A5\" s=\"6\" t=\"n\"><v>123</v></c><c r=\"B5\" s=\"6\" t=\"inlineStr\"><is><t>VAL2X</t></is></c><c r=\"C5\" s=\"7\" t=\"inlineStr\"><is><t>VAL3X</t></is></c><c r=\"D5\" s=\"7\" t=\"inlineStr\"><is><t>VAL4X</t></is></c><c r=\"E5\" s=\"7\" t=\"inlineStr\"><is><t>VAL5X</t></is></c><c r=\"F5\" s=\"7\" t=\"inlineStr\"><is><t>VAL6X</t></is></c><c r=\"G5\" s=\"7\" t=\"inlineStr\"><is><t>VAL7X</t></is></c><c r=\"H5\" s=\"8\" t=\"inlineStr\"><is><t>VAL8X</t></is></c><c r=\"I5\" s=\"6\" t=\"inlineStr\"><is><t>VAL9X</t></is></c><c r=\"J5\" s=\"6\" t=\"inlineStr\"><is><t>VAL10X</t></is></c></row><row r=\"6\" ht=\"45\" customHeight=\"1\"><c r=\"A6\" s=\"9\" t=\"n\"><v>123</v></c><c r=\"B6\" s=\"9\" t=\"inlineStr\"><is><t>VAL2X</t></is></c><c r=\"C6\" s=\"10\" t=\"inlineStr\"><is><t>VAL3X</t></is></c><c r=\"D6\" s=\"10\" t=\"inlineStr\"><is><t>VAL4X</t></is></c><c r=\"E6\" s=\"10\" t=\"inlineStr\"><is><t>VAL5X</t></is></c><c r=\"F6\" s=\"10\" t=\"inlineStr\"><is><t>VAL6X</t></is></c><c r=\"G6\" s=\"10\" t=\"inlineStr\"><is><t>VAL7X</t></is></c><c r=\"H6\" s=\"11\" t=\"inlineStr\"><is><t>VAL8X</t></is></c><c r=\"I6\" s=\"9\" t=\"inlineStr\"><is><t>VAL9X</t></is></c><c r=\"J6\" s=\"9\" t=\"inlineStr\"><is><t>VAL10X</t></is></c></row></sheetData><autoFilter ref=\"A4:J6\"/><mergeCells count=\"3\"><mergeCell ref=\"A1:J1\"/><mergeCell ref=\"A3:J3\"/><mergeCell ref=\"A2:J2\"/></mergeCells><pageMargins left=\"0.75\" right=\"0.75\" top=\"1\" bottom=\"1\" header=\"0.5\" footer=\"0.5\"/><pageSetup orientation=\"landscape\" paperSize=\"8\" fitToHeight=\"0\" fitToWidth=\"1\"/><headerFooter><oddHeader></oddHeader><oddFooter>&amp;CHIDRANDINA    |    OM5    |    &amp;P / &amp;N</oddFooter><evenHeader></evenHeader><evenFooter></evenFooter><firstHeader></firstHeader><firstFooter></firstFooter></headerFooter></worksheet>", "xl/styles.xml": "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><numFmts count=\"0\"/><fonts count=\"6\"><font><name val=\"Calibri\"/><family val=\"2\"/><color rgb=\"FF183F39\"/><sz val=\"11\"/><scheme val=\"minor\"/></font><font><name val=\"Calibri\"/><b val=\"1\"/><color rgb=\"00FFFFFF\"/><sz val=\"16\"/></font><font><name val=\"Calibri\"/><b val=\"1\"/><color rgb=\"00FFFFFF\"/><sz val=\"11\"/></font><font><name val=\"Calibri\"/><b val=\"1\"/><color rgb=\"00214D42\"/><sz val=\"11\"/></font><font><name val=\"Calibri\"/><color rgb=\"00163F36\"/><sz val=\"11\"/></font><font><name val=\"Calibri\"/><b val=\"1\"/><color rgb=\"00163F36\"/><sz val=\"11\"/></font></fonts><fills count=\"8\"><fill><patternFill/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"00113E38\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"0018634F\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"00E9F1ED\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"00204F45\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"00FFFFFF\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"00EFF5F2\"/></patternFill></fill></fills><borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border><border><bottom style=\"thin\"><color rgb=\"00D8E5DE\"/></bottom></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"12\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" indent=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"2\" fillId=\"3\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" indent=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"3\" fillId=\"4\" borderId=\"0\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment vertical=\"center\" indent=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"2\" fillId=\"5\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"2\" fillId=\"5\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"4\" fillId=\"6\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"4\" fillId=\"6\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"5\" fillId=\"6\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"4\" fillId=\"7\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"4\" fillId=\"7\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"left\" vertical=\"center\" wrapText=\"1\"/></xf><xf numFmtId=\"0\" fontId=\"5\" fillId=\"7\" borderId=\"1\" applyAlignment=\"1\" pivotButton=\"0\" quotePrefix=\"0\" xfId=\"0\"><alignment horizontal=\"center\" vertical=\"center\" wrapText=\"1\"/></xf></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\" hidden=\"0\"/></cellStyles><tableStyles count=\"0\" defaultTableStyle=\"TableStyleMedium9\" defaultPivotStyle=\"PivotStyleLight16\"/><colors><indexedColors><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00000000\"/><rgbColor rgb=\"00FFFFFF\"/><rgbColor rgb=\"00FF0000\"/><rgbColor rgb=\"0000FF00\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008000\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00808000\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"00C0C0C0\"/><rgbColor rgb=\"00808080\"/><rgbColor rgb=\"009999FF\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00FFFFCC\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00660066\"/><rgbColor rgb=\"00FF8080\"/><rgbColor rgb=\"000066CC\"/><rgbColor rgb=\"00CCCCFF\"/><rgbColor rgb=\"00000080\"/><rgbColor rgb=\"00FF00FF\"/><rgbColor rgb=\"00FFFF00\"/><rgbColor rgb=\"0000FFFF\"/><rgbColor rgb=\"00800080\"/><rgbColor rgb=\"00800000\"/><rgbColor rgb=\"00008080\"/><rgbColor rgb=\"000000FF\"/><rgbColor rgb=\"0000CCFF\"/><rgbColor rgb=\"00CCFFFF\"/><rgbColor rgb=\"00CCFFCC\"/><rgbColor rgb=\"00FFFF99\"/><rgbColor rgb=\"0099CCFF\"/><rgbColor rgb=\"00FF99CC\"/><rgbColor rgb=\"00CC99FF\"/><rgbColor rgb=\"00FFCC99\"/><rgbColor rgb=\"003366FF\"/><rgbColor rgb=\"0033CCCC\"/><rgbColor rgb=\"0099CC00\"/><rgbColor rgb=\"00FFCC00\"/><rgbColor rgb=\"00FF9900\"/><rgbColor rgb=\"00FF6600\"/><rgbColor rgb=\"00666699\"/><rgbColor rgb=\"00969696\"/><rgbColor rgb=\"00003366\"/><rgbColor rgb=\"00339966\"/><rgbColor rgb=\"00003300\"/><rgbColor rgb=\"00333300\"/><rgbColor rgb=\"00993300\"/><rgbColor rgb=\"00993366\"/><rgbColor rgb=\"00333399\"/><rgbColor rgb=\"00333333\"/></indexedColors></colors></styleSheet>", "_rels/.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\" Id=\"rId1\"/></Relationships>", "xl/workbook.xml": "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><workbookPr/><workbookProtection/><bookViews><workbookView visibility=\"visible\" minimized=\"0\" showHorizontalScroll=\"1\" showVerticalScroll=\"1\" showSheetTabs=\"1\" tabRatio=\"600\" firstSheet=\"0\" activeTab=\"0\" autoFilterDateGrouping=\"1\"/></bookViews><sheets><sheet xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" name=\"Control OM5\" sheetId=\"1\" state=\"visible\" r:id=\"rId1\"/></sheets><definedNames><definedName name=\"_xlnm._FilterDatabase\" localSheetId=\"0\" hidden=\"1\">'Control OM5'!$A$4:$J$6</definedName><definedName name=\"_xlnm.Print_Titles\" localSheetId=\"0\">'Control OM5'!$1:$4</definedName></definedNames><calcPr calcId=\"124519\" fullCalcOnLoad=\"1\"/></workbook>", "xl/_rels/workbook.xml.rels": "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"/xl/worksheets/sheet1.xml\" Id=\"rId1\"/><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\" Id=\"rId2\"/></Relationships>", "[Content_Types].xml": "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/></Types>"};
  const key='xl/worksheets/sheet1.xml', sheet=template[key];
  const xml=t=>esc(String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''));
  const maxChars=Math.max(30,...selected.map(r=>r.current.reduce((n,l)=>Math.max(n,l.number.length),0)));
  const samples=sheet.match(/<row r="[56]"[^>]*>.*?<\/row>/g);
  const rows=selected.map((r,i)=>{
    const vals=values(r,i);
    const widths=[9,20,22,34,18,26,17,29,20,20];
    const lines=Math.max(...vals.map((v,j)=>String(v).split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length/widths[j])),0)));
    const rich=r.current.map((l,j)=>{
      const color=!l.number?'FF835502':l.files.length?'FF086446':'FFAC4700';
      return '<r><rPr><b/><color rgb="'+color+'"/></rPr><t xml:space="preserve">'+(j?'&#10;':'')+xml(l.number||'Sin número')+'</t></r>';
    }).join('');
    return samples[i%2].replace('ht="45"','ht="'+Math.min(409,Math.max(45,17*lines+10))+'"')
      .replace(/r="([A-J]?)[56]"/g,(_,col)=>'r="'+col+(5+i)+'"')
      .replace('>123<','>'+(i+1)+'<').replace(/<t>VAL(\d+)X<\/t>/g,(_,j)=>j==='8'&&rich?rich:'<t>'+xml(vals[j-1])+'</t>');
  }).join('');
  template[key]=sheet.replace('width="32" customWidth="1" min="8"', 'width="'+Math.min(100,Math.ceil(maxChars*1.15))+'" customWidth="1" min="8"').replaceAll(':J6"',':J'+(selected.length+4)+'"')
    .replace('SELECCION',()=>xml(label)).replace('CORTEOM5',()=>xml($('cut').textContent))
    .replace(/COL(\d+)X/g,(_,j)=>xml(headers[j-1])).replace(samples.join(''),()=>rows);
  return pack(template);
}
function pack(files){
 const enc=new TextEncoder(),parts=[],dirs=[];let offset=0;
 function bytes(...v){return Uint8Array.from(v.flat())}
 const u=n=>[n&255,n>>>8&255],l=n=>[...u(n),...u(n>>>16)];
 for(let [name,raw] of Object.entries(files)){
  const path=enc.encode(name),data=enc.encode(raw);let crc=-1;
  for(const x of data){crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const attr=[u(20),u(0),u(0),u(0),u(23963),l(~crc),l(data.length),l(data.length),u(path.length),u(0)];
  const file=bytes(l(0x04034b50),...attr);parts.push(file,path,data);
  dirs.push(bytes(l(0x02014b50),u(20),...attr,u(0),u(0),u(0),l(0),l(offset)),path);
  offset+=file.length+path.length+data.length;
 }
 return new Blob([...parts,...dirs,bytes(l(0x06054b50),l(0),u(dirs.length/2),u(dirs.length/2),l(dirs.reduce((n,x)=>n+x.length,0)),l(offset),u(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}

})();
