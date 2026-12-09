(function(){'use strict';
const $=id=>document.getElementById(id),token=()=>window.hidraSessionToken,allowed=()=>window.HDMenu214?.canTab('revision-om5');
let seq=0,busy=false;
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn){const b=node('button',text,'hdr221-button');b.type='button';b.onclick=fn;return b;}
function dateText(raw){if(!raw)return 'Fecha no disponible';const s=String(raw).trim();const m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[3]}/${m[2]}/${m[1]}`;const d=new Date(s);return Number.isNaN(d.getTime())?s:d.toLocaleDateString('es-PE',{timeZone:'America/Lima'});}
function dateKey(raw){const s=String(raw||'').trim(),m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return Number(m[1]+m[2]+m[3]);const d=new Date(s);return Number.isNaN(d.getTime())?0:d.getTime();}
function setButtons(disabled){$('tab-revision-om5')?.querySelectorAll('.hdr221-open').forEach(b=>{b.disabled=disabled;if(disabled)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');});}
async function open(id,btn){if(busy)return;const el=$('tab-revision-om5');if(!allowed())throw Error('Sin permiso de revisión.');busy=true;const t=token();setButtons(true);if(btn){btn.classList.add('is-loading');btn.innerHTML='<span class="hdr221-spinner" aria-hidden="true"></span> Procesando…';}
try{
 // Reutiliza datos ya cargados; si no existen, realiza una única lectura de OM5 sin navegar ni cambiar de pestaña.
 let source=window.Ampliaciones?.getData?.('OM5');
 if(!source||!Array.isArray(source.registros))source=await window.postGateway({action:'amplRead',modulo:'OM5'},110000);
 if(t!==token())throw Error('La sesión cambió durante la consulta.');
 if(!source||!Array.isArray(source.registros))throw Error('No fue posible recuperar los datos del expediente.');
 const found=source.registros.some(r=>String(r.__HD_ID||r.ID_Expediente||r.id||'')===String(id));
 if(!found)throw Error('El expediente no aparece en la lectura vigente de OM5. Actualiza la bandeja e inténtalo nuevamente.');
 if(typeof window.Ampliaciones?.openFromSearch!=='function')throw Error('No está disponible la consulta superpuesta del expediente.');
 window.Ampliaciones.openFromSearch('OM5',String(id),source);
 }catch(e){const msg=node('p',e.message,'hdr221-message');el.append(msg);}finally{busy=false;setButtons(false);if(btn){btn.classList.remove('is-loading');btn.textContent='Revisar';}}}
async function load(){const el=$('tab-revision-om5');if(!allowed()||busy)return;const t=token(),n=++seq;el.replaceChildren();const header=node('header',undefined,'hdr221-header');header.append(node('h2','Revisión de expedientes OM5'),button('Actualizar',load));el.append(header);const status=node('p','Consultando expedientes…','hdr221-message');el.append(status);
try{
 const r=await window.postGateway({action:'hdRevisionOM5List'},60000);if(n!==seq||t!==token()||!allowed())return;if(!Array.isArray(r.rows))throw Error('Respuesta inválida del servidor.');
 // La fecha de registro proviene del proceso de derivación existente; no se modifica el backend.
 let dateRows=[];try{const d=await window.postGateway({action:'amplInspReadProcess',datos:JSON.stringify({process:'derive'})},120000);if(n!==seq||t!==token())return;if(d?.success&&Array.isArray(d.disponibles))dateRows=d.disponibles;}catch(_){dateRows=[];}
 const dateById=new Map(dateRows.map(x=>[String(x.id||x.expediente?.__HD_ID||''),x.fechaRegistro||'']));
 const rows=r.rows.map(x=>({...x,date:x.date||dateById.get(String(x.id))||''}));
 status.remove();const summary=node('div',undefined,'hdr221-summary');for(const state of ['Pendiente','Observado']){const c=node('div',undefined,'hdr221-card');c.append(node('span',state==='Pendiente'?'Pendientes':'Observados'),node('strong',String(rows.filter(x=>x.state===state).length)));summary.append(c);}el.append(summary);
 const filters=node('div',undefined,'hdr221-filters'),select=node('select'),search=node('input');[['Todos','Todos'],['Pendientes','Pendiente'],['Observados','Observado']].forEach(([label,value])=>{const o=node('option',label);o.value=value;select.append(o);});select.setAttribute('aria-label','Filtrar estado');search.type='search';search.placeholder='Buscar sector, solicitante o UUEE';search.setAttribute('aria-label','Buscar expediente');filters.append(select,search);el.append(filters);
 const list=node('div',undefined,'hdr221-list');el.append(list);rows.sort((a,b)=>dateKey(b.date)-dateKey(a.date)||String(a.id||'').localeCompare(String(b.id||'')));
 function render(){list.replaceChildren();const filtered=rows.filter(x=>(select.value==='Todos'||x.state===select.value)&&[x.sector,x.applicant,x.unit,x.state].join(' ').toLowerCase().includes(search.value.toLowerCase()));filtered.forEach((x,i)=>{const card=node('article',undefined,'hdr221-row'),body=node('div',undefined,'hdr221-body');body.append(node('strong',String(i+1)+'. '+(x.sector||'Expediente OM5')),node('p','Solicitante: '+(x.applicant||'—')+' · UUEE: '+(x.unit||'—')));const meta=node('div',undefined,'hdr221-meta');meta.append(node('span',x.state,'hdr221-state '+(x.state==='Observado'?'is-observed':'is-pending')),node('time',dateText(x.date)));const openBtn=button('Revisar',()=>open(x.id,openBtn));openBtn.classList.add('hdr221-open');card.append(body,meta,openBtn);list.append(card);});if(!filtered.length)list.append(node('p','No existen expedientes para esta consulta.'));}
 select.onchange=render;search.oninput=render;render();
 }catch(e){if(e?.name!=='AbortError'&&n===seq&&t===token())status.textContent='No se pudo consultar: '+(e.message||e);}}
function leave(){seq++;}
window.HDRevisionOM5={load,open,leave};
})();
