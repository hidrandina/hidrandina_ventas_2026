/* REV267. Bandeja y acceso a la etapa 2 de OM5. La ficha se lee por ID. */
(function(){
'use strict';
const $=id=>document.getElementById(id),token=()=>window.hidraSessionToken;
const accion25=()=>window.HDMenu214?.manage('revision-om5')?'Revisar':'Consultar';
const allowed=()=>!!token()&&!!window.HDMenu214?.canTab('revision-om5');
const key=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const isMemo=field=>/^memoobsgc[1-3]$/.test(key(field));
const isField=field=>isMemo(field)||/^(obsexpediente[1-3]|fechamemoobsgc[1-3]|modalidad|estadoexpventas)$/.test(key(field));
let seq=0,busy=false,loading='',syncRow=null;
function node(tag,text,cls){
 const e=document.createElement(tag);
 if(text!==undefined)e.textContent=text;
 if(cls)e.className=cls;
 return e;
}
function button(text,fn){const b=node('button',text,'hdr221-button');b.type='button';b.onclick=fn;return b;}
function dateText(raw){if(!raw)return 'Fecha no disponible';const s=String(raw).trim();const m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[3]}/${m[2]}/${m[1]}`;const d=new Date(s);return Number.isNaN(d.getTime())?s:d.toLocaleDateString('es-PE',{timeZone:'America/Lima'});}
function dateKey(raw){const s=String(raw||'').trim(),m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return Number(m[1]+m[2]+m[3]);const d=new Date(s);return Number.isNaN(d.getTime())?0:d.getTime();}
function setButtons(disabled){
 $('tab-revision-om5')?.querySelectorAll('.hdr221-button,.hdr221-filters input,.hdr221-filters select').forEach(b=>{
  b.disabled=disabled;
  if(disabled)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');
 });
}
// El contexto vive solo mientras la ficha siga abierta. No reemplaza la lista de Gestión.
function reviewContext(id,t){
 const valid=()=>t===token()&&allowed();
 async function request(action,params={}){
  if(!valid())throw Error('La sesión o los permisos de revisión cambiaron. Vuelve a ingresar.');
  const result=await window.postGateway({...params,action,modulo:'OM5',expedienteId:id,om5Revision:'1'},110000);
  if(!valid())throw Error('La sesión cambió durante la operación. Actualiza la bandeja.');
  return result;
 }
 async function read(){
  const data=await request('amplGet');
  if(data?.revisionOM5!=='REV267')throw Error('Actualiza la implementación de Apps Script para Revisión OM5.');
  if(!data.fichaUnica||data.modulo!=='OM5'||!Array.isArray(data.headers)||!Array.isArray(data.adjuntos)||
     data.registros?.length!==1||String(data.registros[0].__HD_ID)!==id)
   throw Error('No se pudo recuperar la ficha del expediente seleccionado. Actualiza la bandeja.');
  return data;
 }
 return {id,valid,isField,isMemo,request,read,data:null,report:state=>{if(valid())syncRow?.(id,state);}};
}
async function open(id,btn){
 if(busy)return;
 const el=$('tab-revision-om5'),n=seq;
 if(!allowed())throw Error('Sin permiso de revisión.');
 busy=true;
 const review=reviewContext(String(id).trim(),token());
 setButtons(true);
 el.querySelector('.hdr221-message-error')?.remove();
 if(btn){
  btn.classList.add('is-loading');
  btn.innerHTML='<span class="hdr221-spinner" aria-hidden="true"></span> Procesando…';
 }
 try{
  const api=window.Ampliaciones;
  if(typeof api?.openFromReview!=='function')throw Error('Actualiza la página para cargar el formulario de revisión.');
  review.data=await review.read();
  if(n!==seq||(btn&&(!btn.isConnected||el.classList.contains('hidden'))))return;
  api.openFromReview('OM5',review.id,review);
 }catch(e){
  if(n===seq&&review.valid()){
   const msg=node('p',e?.message||String(e),'hdr221-message hdr221-message-error');
   msg.setAttribute('role','alert');
   if(btn?.closest('article'))btn.closest('article').after(msg);else el.append(msg);
  }
 }finally{
  busy=false;setButtons(false);
  if(btn){btn.classList.remove('is-loading');btn.textContent=accion25();}
 }
}
function cardFor(x,i){
 const card=node('article',undefined,'hdr221-row'),body=node('div',undefined,'hdr221-body');
 const title=node('strong',String(i+1)+'. '+(x.sector||'Expediente OM5'));
 if(x.documentCount>0){
  const one=x.documentCount===1;
  const tag=node('span',one?'(1 solicitud)':'> 1 solicitud','hdr267-docs '+(one?'is-new':'is-many'));
  tag.title=x.documentCount+(one?' documento':' documentos')+' entre solicitudes y resoluciones';
  title.append(document.createTextNode(' '),tag);
 }
 body.append(title,node('p','Solicitante: '+(x.applicant||'—')+' · UUEE: '+(x.unit||'—')));
 const meta=node('div',undefined,'hdr221-meta');
 meta.append(node('span',x.state,'hdr221-state '+(x.state==='Observado'?'is-observed':'is-pending')),node('time',dateText(x.date)));
 const openBtn=button(accion25(),()=>open(x.id,openBtn));
 openBtn.classList.add('hdr221-open');card.append(body,meta,openBtn);
 return card;
}
function showRows(el,data,t,n){
 const rows=data.map(x=>({...x,sortDate:dateKey(x.date),query:[x.sector,x.applicant,x.unit,x.state].join(' ').toLowerCase()}));
 rows.sort((a,b)=>b.sortDate-a.sortDate||String(a.id||'').localeCompare(String(b.id||'')));
 const summary=node('div',undefined,'hdr221-summary'),counts={};
 for(const state of ['Pendiente','Observado']){
  const c=node('div',undefined,'hdr221-card');
  counts[state]=node('strong');
  c.append(node('span',state==='Pendiente'?'Pendientes':'Observados'),counts[state]);summary.append(c);
 }
 const filters=node('div',undefined,'hdr221-filters'),select=node('select'),search=node('input');
 for(const [label,value] of [['Todos','Todos'],['Pendientes','Pendiente'],['Observados','Observado']]){
  const o=node('option',label);o.value=value;select.append(o);
 }
 select.setAttribute('aria-label','Filtrar estado');search.type='search';
 search.placeholder='Buscar sector, solicitante o UUEE';search.setAttribute('aria-label','Buscar expediente');
 filters.append(select,search);
 const list=node('div',undefined,'hdr221-list');el.append(summary,filters,list);
 function render(){
  const q=search.value.toLowerCase(),fragment=document.createDocumentFragment();
  let i=0;
  for(const x of rows){
   if((select.value==='Todos'||x.state===select.value)&&x.query.includes(q))fragment.append(cardFor(x,i++));
  }
  if(!i)fragment.append(node('p','No existen expedientes para esta consulta.'));
  list.replaceChildren(fragment);
 }
 function update(){
  for(const state in counts)counts[state].textContent=String(rows.filter(x=>x.state===state).length);
  render();
 }
 // Actualizar el estado confirmado en memoria conservando la búsqueda y el filtro.
 syncRow=(id,state)=>{
  if(t!==token()||n!==seq)return;
  const i=rows.findIndex(x=>String(x.id)===id);
  if(i<0)return;
  const x=rows[i],k=key(state);
  if(k!=='pendiente'&&k!=='observado')rows.splice(i,1);
  else{
   x.state=k==='observado'?'Observado':'Pendiente';
   x.query=[x.sector,x.applicant,x.unit,x.state].join(' ').toLowerCase();
  }
  update();
 };
 select.onchange=render;search.oninput=render;update();
}
async function load(){
 const el=$('tab-revision-om5'),t=token();
 if(!allowed()||busy||loading===t)return;
 const n=++seq;loading=t;syncRow=null;el.replaceChildren();
 const header=node('header',undefined,'hdr221-header'),refresh=button('Actualizar',load);
 header.append(node('h2','Revisión de expedientes OM5'),refresh);el.append(header);
 const status=node('p','Consultando expedientes…','hdr221-message');el.append(status);refresh.disabled=true;
 try{
  const r=await window.postGateway({action:'hdRevisionOM5List'},60000);
  if(n!==seq||t!==token()||!allowed())return;
  if(!Array.isArray(r?.rows))throw Error('Respuesta inválida del servidor.');
  if(r.revision!=='REV267')throw Error('Actualiza la implementación de Apps Script para Revisión OM5.');
  showRows(el,r.rows,t,n);status.remove();
 }catch(e){if(e?.name!=='AbortError'&&n===seq&&t===token())status.textContent='No se pudo consultar: '+(e.message||e);}
 finally{if(n===seq){loading='';refresh.disabled=false;}}
}
function leave(){seq++;loading='';syncRow=null;}
window.HDRevisionOM5={load,open,leave};
})();
