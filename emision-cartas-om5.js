/* HIDRANDINA_VENTAS — Emisión de Cartas OM5. Módulo independiente. */
(function(){
'use strict';
const ID='hdCartasOM5Modal';
const TYPES=[
 {id:'1',label:'Observación de expediente'},
 {id:'2',label:'Observaciones de campo'},
 {id:'3',label:'Conformidad de expediente'},
 {id:'4',label:'Derivación individual al área técnica'},
 {id:'5',label:'Derivación masiva para ampliaciones'}
];
const S={open:false,loading:false,error:'',data:null,type:'1',mode:'',query:'',field:'todos',selected:[],preview:false,exporting:false};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const fmt=v=>String(v??'').trim();
const api=async(action,extra={})=>{if(typeof window.postGateway!=='function')throw Error('No está disponible la conexión segura con Apps Script.');return await window.postGateway({action,...extra},110000);};
function modal(){const el=$('tab-cartas-om5');if(!el)throw Error('No está disponible la vista Emisión de Cartas OM5.');if(!el.dataset.hdCartasBound){el.addEventListener('click',onClick);el.addEventListener('change',onChange);el.addEventListener('input',onInput);el.dataset.hdCartasBound='1';}return el;}
function close(){S.open=false;S.preview=false;if(typeof switchTab==='function')switchTab('om5');}
async function open(){if(!window.hidraSessionToken){window.alert('Inicia sesión para acceder a Emisión de Cartas.');return;}if(typeof switchTab==='function')await switchTab('cartas-om5');S.open=true;S.loading=true;S.error='';S.type='1';S.mode='';S.query='';S.field='todos';S.selected=[];S.preview=false;const el=modal();render();try{const r=await api('hdCartasRead');if(!r?.success)throw Error(r?.message||'No se pudieron consultar los expedientes.');S.data=r;S.loading=false;render();}catch(e){S.loading=false;S.error=e.message||String(e);render();}}
function records(){return S.data?.registros||[];}
function filtered(){const q=norm(S.query);return records().filter(r=>{if(S.type==='5'&&(!S.mode||norm(r.modalidad)!==norm(S.mode)))return false;if(!q)return true;const vals={solicitud:r.solicitudes||'',solicitante:r.solicitante||'',sector:r.sector||'',expediente:r.id||''};if(S.field==='todos')return Object.values(vals).some(v=>norm(v).includes(q));return norm(vals[S.field]||'').includes(q);});}
function eligible(r){return norm(r.estado)==='conforme';}
function current(){return records().find(r=>r.id===S.selected[0]);}
function obsList(r){return S.type==='1'?(r.observacionesExpediente||[]):(r.observacionesCampo||[]);}
function renderRows(){const list=filtered();if(!list.length)return '<div class="hd-cartas-empty">'+(S.type==='5'&&!S.mode?'Seleccione una modalidad para consultar sus expedientes.':'No se encontraron expedientes.')+'</div>';
 return list.map(r=>{const checked=S.selected.includes(r.id),disabled=(S.type==='5'||S.type==='3'||S.type==='4')&&!eligible(r);return `<div class="hd-cartas-row"><label class="hd-cartas-check"><input type="checkbox" data-select="${esc(r.id)}" ${checked?'checked':''} ${disabled?'disabled':''}></label><div class="hd-cartas-record"><strong>${esc(r.solicitante||'(Sin solicitante)')}</strong><small>Solicitud: ${esc(r.solicitudes||'—')} · Expediente: ${esc(r.item||r.id)}</small><small>${esc(r.sector||'')}</small>${S.type==='5'?`<small>${esc(r.modalidad||'')} · ${Number(r.clientes)||0} clientes</small>`:''}</div><span class="hd-cartas-status ${eligible(r)?'ok':'warn'}">${esc(r.estado||'Sin estado')}</span></div>`;}).join('');}
function renderPreview(){
 const rows=records().filter(r=>S.selected.includes(r.id));if(!rows.length)return '';
 const r=rows[0],type=S.type,closeText='Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';
 let html=`<div class="hd-cartas-paper"><div class="hd-cartas-number">CARTA N.º [NUMERACIÓN AUTOMÁTICA]</div><p class="hd-cartas-date">[Ciudad], [fecha automática]</p>`;
 if(type==='4'||type==='5')html+='<p><b>Señores:</b><br>GERENCIA TÉCNICA<br>HIDRANDINA S.A.</p>';
 else html+=`<p><b>Señor:</b><br>${esc(r.solicitante)}${r.responsable?'<br>'+esc(r.responsable):''}<br><b>Dirección:</b> ${esc(r.direccion||'')}</p>`;
 const subjects={
  '1':'COMUNICACIÓN DE OBSERVACIONES A LA REVISIÓN DOCUMENTAL DEL EXPEDIENTE DE AMPLIACIÓN OM5',
  '2':'COMUNICACIÓN DE OBSERVACIONES DE LA INSPECCIÓN TÉCNICA DE CAMPO',
  '3':'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5',
  '4':'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN',
  '5':'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'
 };
 html+=`<p><b>Asunto:</b> ${subjects[type]}</p><p><b>Referencia:</b> ${type==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+esc(r.solicitudes)}</p><p>De nuestra consideración:</p>`;
 if(type==='1'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la revisión documental del expediente relacionado con su solicitud de ampliación de red eléctrica, se han identificado observaciones en la documentación presentada y/o en el cumplimiento de los requisitos establecidos, las cuales deberán ser subsanadas para continuar con el procedimiento correspondiente.</p><b>OBSERVACIONES IDENTIFICADAS EN LA REVISIÓN DEL EXPEDIENTE:</b><ul>'+obsList(r).map(x=>`<li>${esc(x.texto)}</li>`).join('')+'</ul><p>En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.</p>';
 }else if(type==='2'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han identificado observaciones en las condiciones verificadas durante la visita de inspección, las cuales deberán ser atendidas.</p><b>OBSERVACIONES IDENTIFICADAS DURANTE LA INSPECCIÓN DE CAMPO:</b><ul>'+obsList(r).map(x=>`<li>${esc(x.texto)}</li>`).join('')+'</ul><p>Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.</p><p>En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.</p><p>Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.</p><p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p><hr><b>ANEXO FOTOGRÁFICO</b><br><b>MUESTRA DE EVIDENCIAS FOTOGRÁFICAS</b>'+obsList(r).map(x=>`<div class="hd-cartas-photo-caption"><b>${esc(x.texto)}</b><div class="hd-cartas-photo-placeholder">Fotografía registrada en inspección · ${Number(x.fotos)||0} archivo(s)</div></div>`).join('');
 }else if(type==='3'){
  html+='<p>Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra <b>CONFORME</b>.</p><p>En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.</p>';
 }else if(type==='4'){
  html+='<p>Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.</p><b>RELACIÓN DEL EXPEDIENTE DERIVADO</b><div class="hd-cartas-table-wrap"><table><tbody>'+
   `<tr><th>Dato</th><th>Información</th></tr><tr><td>N.º de solicitud</td><td>${esc(r.solicitudes)}</td></tr><tr><td>Solicitante</td><td>${esc(r.solicitante)}</td></tr><tr><td>Nombre del sector</td><td>${esc(r.sector)}</td></tr><tr><td>Dirección</td><td>${esc(r.direccion||'')}</td></tr><tr><td>N.º de clientes</td><td>${Number(r.clientes)||0}</td></tr>`+
   '</tbody></table></div><p>En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><p>Se remite la información correspondiente al expediente para los fines pertinentes.</p>';
 }else{
  html+='<p>Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad <b>'+esc(S.mode)+'</b>, que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.</p><p>En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><b>RELACIÓN DE EXPEDIENTES DERIVADOS</b><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección</th><th>N.º de clientes</th></tr></thead><tbody>'+rows.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.solicitudes)}</td><td>${esc(x.solicitante)}</td><td>${esc(x.sector)}</td><td>${esc(x.direccion||'')}</td><td>${Number(x.clientes)||0}</td></tr>`).join('')+`<tr><td colspan="5"><b>TOTAL</b></td><td><b>${rows.reduce((a,x)=>a+(Number(x.clientes)||0),0)}</b></td></tr></tbody></table></div><p>Agradeceremos disponer las acciones correspondientes para la programación y ejecución de las ampliaciones solicitadas.</p>`;
 }
 if(type!=='2')html+=`<p>${closeText}</p><p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p>`;
 html+='</div>';
 return html;
}
function render(){const el=modal(),mount=$('hdCartasMount');if(!mount)return;const mass=S.type==='5',list=filtered(),chosen=records().filter(r=>S.selected.includes(r.id)),total=chosen.reduce((a,r)=>a+(Number(r.clientes)||0),0);mount.innerHTML=`<header class="hd-cartas-header"><div><h2 id="hdCartasTitle">EMISIÓN DE CARTAS</h2><small>AMPLIACIONES OM5 · GERENCIA COMERCIAL</small></div><button type="button" data-action="close" class="hd-cartas-close">× Cerrar</button></header><div class="hd-cartas-body">${S.loading?'<p class="hd-cartas-info">Consultando expedientes y catálogos...</p>':''}${S.error?'<p class="hd-cartas-error">'+esc(S.error)+'</p>':''}<label class="hd-cartas-label">1. Tipo de carta<select data-field="type">${TYPES.map(t=>`<option value="${t.id}" ${S.type===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}</select></label>${mass?`<section class="hd-cartas-mode"><label class="hd-cartas-label">2. Modalidad <span class="hd-cartas-chip">Catálogo dinámico · Menu A</span><select data-field="mode"><option value="">Seleccione una modalidad</option>${(S.data?.modalidades||[]).map(m=>`<option ${norm(S.mode)===norm(m)?'selected':''} value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label></section>`:''}<section class="hd-cartas-search"><h3>${mass?'3. Expedientes de la modalidad':'2. Búsqueda de expedientes'}</h3><div class="hd-cartas-search-grid"><input data-field="query" value="${esc(S.query)}" placeholder="Buscar por solicitante, sector o solicitud"><select data-field="field"><option value="todos" ${S.field==='todos'?'selected':''}>Todos los campos</option><option value="solicitud" ${S.field==='solicitud'?'selected':''}>Número de solicitud</option><option value="solicitante" ${S.field==='solicitante'?'selected':''}>Solicitante / nombre</option><option value="sector" ${S.field==='sector'?'selected':''}>Sector / dirección</option><option value="expediente" ${S.field==='expediente'?'selected':''}>Número de expediente</option></select><button data-action="search" class="hd-cartas-primary">Consultar</button></div><div class="hd-cartas-count">${mass&&!S.mode?'Seleccione una modalidad para continuar.':list.length+' expedientes encontrados'}</div>${mass&&S.mode?`<div class="hd-cartas-bulk"><span>Seleccionados: <b>${S.selected.length}</b> · Clientes: <b>${total}</b></span><div><button data-action="all" class="hd-cartas-primary" ${!list.some(eligible)?'disabled':''}>Seleccionar todos</button><button data-action="none" class="hd-cartas-secondary">Desmarcar todos</button></div></div>`:''}<div class="hd-cartas-list">${mass&&!S.mode?'<div class="hd-cartas-empty">Seleccione una modalidad para cargar sus expedientes.</div>':renderRows()}</div></section>${S.selected.length?`<section class="hd-cartas-summary"><b>Expedientes seleccionados: ${S.selected.length}</b>${mass?`<span>Modalidad: ${esc(S.mode)} · Total clientes: ${total}</span>`:''}</section>`:''}<section class="hd-cartas-actions"><button data-action="preview" class="hd-cartas-primary" ${!S.selected.length?'disabled':''}>Vista previa</button><button data-action="word" class="hd-cartas-export" ${!S.selected.length||S.exporting?'disabled':''}>${S.exporting?'Preparando Word...':'Exportar Word'}</button></section>${S.preview?renderPreview():''}<p class="hd-cartas-footnote">Las observaciones, direcciones, estados, modalidades, clientes y fotografías se recuperan del expediente. No se registra un historial de cartas.</p></div>`;}
function onInput(e){const f=e.target.dataset.field;if(f==='query'){S.query=e.target.value;const pos=e.target.selectionStart;render();const q=$('hdCartasMount')?.querySelector('[data-field="query"]');if(q){q.focus();q.setSelectionRange(pos,pos);}}}
function onChange(e){const f=e.target.dataset.field;if(f==='type'){S.type=e.target.value;S.mode='';S.selected=[];S.preview=false;render();}else if(f==='mode'){S.mode=e.target.value;S.selected=[];S.preview=false;render();}else if(f==='field'){S.field=e.target.value;render();}else if(e.target.dataset.select){const id=e.target.dataset.select;if(e.target.checked){if(S.type!=='5')S.selected=[id];else if(!S.selected.includes(id))S.selected.push(id);}else S.selected=S.selected.filter(x=>x!==id);S.preview=false;render();}}

async function onClick(e){const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;if(a==='close')return close();if(a==='search'){S.preview=false;render();return;}if(a==='all'){S.selected=filtered().filter(eligible).map(r=>r.id);S.preview=false;render();return;}if(a==='none'){S.selected=[];S.preview=false;render();return;}if(a==='preview'){if((S.type==='1'||S.type==='2')&&S.selected.length!==1){window.alert('Seleccione un expediente para esta carta.');return;}if((S.type==='3'||S.type==='4')&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}S.preview=true;render();return;}if(a==='word'){
 if((S.type!=='5')&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}
 if(S.type==='5'&&!S.mode){window.alert('Seleccione una modalidad.');return;}
 S.exporting=true;render();
 try{
  const body=renderPreview();
  const title=TYPES.find(x=>x.id===S.type)?.label||'Carta HIDRANDINA';
  const officeHtml='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>body{font-family:Arial,sans-serif;color:#202c3c;font-size:11pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #8fa4bf;padding:5px;text-align:left}th{background:#edf2f8}.hd-cartas-paper{border:0;padding:0}</style></head><body>'+body+'</body></html>';
  const blob=new Blob(['\ufeff',officeHtml],{type:'application/msword;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='Carta_HIDRANDINA_'+new Date().toISOString().slice(0,10)+'.doc';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(err){window.alert('No se pudo preparar el archivo: '+(err.message||String(err)));}
 finally{S.exporting=false;render();}
}}

function sync(){bindLaunch();}
window.HDCartasOM5={open,close,sync};
function bindLaunch(){const btn=$('hdCartasOM5Launch');if(!btn)return;btn.type='button';btn.onclick=function(e){if(e){e.preventDefault();e.stopPropagation();}open().catch(err=>window.alert(err.message||String(err)));return false;};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync);else sync();
})();
