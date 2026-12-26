/* REVISION CARTAS OM5: plantillas aprobadas y exportación Word OOXML. */
/* HIDRANDINA_VENTAS — Emisión de Cartas OM5. Módulo independiente integrado como vista normal. */
(function(){
'use strict';
const ID='tab-cartas-om5';
const TYPES=[
 {id:'1',label:'Observación de expediente'},
 {id:'2',label:'Observaciones de campo'},
 {id:'3',label:'Conformidad de expediente'},
 {id:'4',label:'Derivación individual al área técnica'},
 {id:'5',label:'Derivación masiva para ampliaciones'}
];
const S={open:false,loading:false,error:'',data:{registros:[],modalidades:[]},type:'1',mode:'',query:'',field:'todos',selected:[],preview:false,prepared:null,exporting:false,buttonBusy:'',queried:false,requestSeq:0};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const normMode=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const fmt=v=>String(v??'').trim();
const api=async(action,extra={})=>{if(typeof window.postGateway!=='function')throw Error('No está disponible la conexión segura con Apps Script.');return await window.postGateway({action,...extra},110000);};
function modal(){const el=$(ID),mount=$('hdCartasMount');if(!el||!mount)return null;if(!mount.dataset.hdCartasBound){mount.dataset.hdCartasBound='1';mount.addEventListener('click',onClick);mount.addEventListener('change',onChange);mount.addEventListener('input',onInput);}return el;}
function close(){S.open=false;S.preview=false;S.prepared=null;if(typeof window.switchTab==='function')window.switchTab('om5');}
async function open(){
 if(!window.HDMenu214?.canTab('cartas-om5'))return;
 if(!window.HDMenu214.write('cartas-om5')){
   S.open=false;S.requestSeq++;
   await window.switchTab('cartas-om5');
   if(!$(ID).classList.contains('hidden'))window.dukeCartasConsulta25?.();
   return;
 }
 window.dukeCartasConsulta25?.();
 if(!window.hidraSessionToken){window.alert('Inicia sesión para acceder a Emisión de Cartas.');return;}const el=modal();if(!el){window.alert('No está disponible la sección Emisión de Cartas. Actualiza la página.');return;}S.open=true;S.loading=true;S.error='';S.type='1';S.mode='';S.query='';S.field='todos';S.selected=[];S.preview=false;S.prepared=null;S.queried=false;S.requestSeq++;S.data={registros:[],modalidades:[]};if(typeof window.switchTab==='function')await window.switchTab('cartas-om5');render();try{const r=await api('hdCartasRead',{soloModalidades:'1'});if(!r?.success||!Array.isArray(r.modalidades))throw Error(r?.message||'No se pudo cargar el catálogo de modalidades.');S.data={registros:[],modalidades:r.modalidades};S.loading=false;render();}catch(e){S.loading=false;S.error=e.message||String(e);render();}}
function records(){return S.data?.registros||[];}
function filtered(){const q=norm(S.query);return records().filter(r=>{if(S.type==='5'&&(!S.mode||normMode(r.modalidad)!==normMode(S.mode)))return false;if(!q)return true;const vals={solicitud:r.solicitudes||'',solicitante:r.solicitante||'',sector:r.sector||'',direccion:r.direccion||'',modalidad:r.modalidad||'',expediente:r.id||''};if(S.field==='todos')return Object.values(vals).some(v=>norm(v).includes(q));return norm(vals[S.field]||'').includes(q);});}
function eligible(r){return norm(r.estado)==='conforme';}
function current(){return records().find(r=>r.id===S.selected[0]);}
function obsList(r){return S.type==='1'?(r.observacionesExpediente||[]):(r.observacionesCampo||[]);}
function renderTypeTabs(){return `<div class="hd-cartas-type-tabs">${TYPES.map(t=>`<button type="button" data-action="type" data-type="${t.id}" class="hd-cartas-type-tab ${S.type===t.id?'active':''}" aria-pressed="${S.type===t.id?'true':'false'}">${esc(t.label)}</button>`).join('')}</div>`;}
function renderRows(){
 const list=filtered();
 if(!list.length)return '<div class="hd-cartas-empty">'+(!S.queried?(S.type==='5'&&!S.mode?'Seleccione una modalidad y pulse Consultar para cargar sus expedientes.':'Pulse Consultar para buscar expedientes.'):'No se encontraron expedientes.')+'</div>'; 
 return `<table class="hd-cartas-grid"><thead><tr><th class="hd-cartas-select-col"></th><th>N.º de solicitud</th><th>Expediente</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección de notificación</th><th>Modalidad</th><th>N.º de clientes</th><th>Estado</th></tr></thead><tbody>${list.map(r=>{
  const checked=S.selected.includes(r.id),disabled=(S.type==='5'||S.type==='3'||S.type==='4')&&!eligible(r);
  return `<tr><td class="hd-cartas-select-col"><input type="checkbox" data-select="${esc(r.id)}" ${checked?'checked':''} ${disabled?'disabled':''} aria-label="Seleccionar expediente ${esc(r.item||r.id)}"></td><td>${esc(r.solicitudes||'—')}</td><td>${esc(r.item||r.id)}</td><td>${esc(r.solicitante||'(Sin solicitante)')}</td><td>${esc(r.sector||'—')}</td><td>${esc(r.direccion||'—')}</td><td>${esc(r.modalidad||'—')}</td><td class="hd-cartas-number-cell">${Number(r.clientes)||0}</td><td><span class="hd-cartas-status ${eligible(r)?'ok':'warn'}">${esc(r.estado||'Sin estado')}</span></td></tr>`;
 }).join('')}</tbody></table>`;
}
function renderPreview(){
 const d=S.prepared;if(!d||!Array.isArray(d.rows)||!d.rows.length)return '<div class="hd-cartas-paper"><p>Preparando vista previa...</p></div>';
 const rows=d.rows,r=rows[0],type=String(d.tipo),closeText='Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';
 const subjects={'1':'COMUNICACIÓN DE OBSERVACIONES A LA REVISIÓN DOCUMENTAL DEL EXPEDIENTE DE AMPLIACIÓN OM5','2':'COMUNICACIÓN DE OBSERVACIONES DE LA INSPECCIÓN TÉCNICA DE CAMPO','3':'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5','4':'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN','5':'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'};
 let html=`<div class="hd-cartas-paper"><div class="hd-cartas-number">CARTA N.º</div><p class="hd-cartas-date">Trujillo, ${esc(d.fecha||'')}</p>`;
 if(type==='4'||type==='5')html+='<p><b>Señores:</b><br>GERENCIA TÉCNICA<br>HIDRANDINA S.A.</p>';
 else html+=`<p><b>Señor:</b><br>${esc(r.solicitante||'')}${r.responsable?'<br>'+esc(r.responsable):''}${r.direccion?'<br><b>Dirección de notificación:</b> '+esc(r.direccion):''}</p>`;
 html+=`<p><b>Asunto:</b> ${subjects[type]}</p><p><b>Referencia:</b> ${type==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+esc(r.solicitudes||'')}</p><p>De nuestra consideración:</p>`;
 if(type==='1'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la revisión documental de su expediente relacionado con la solicitud de ampliación de red eléctrica, se han identificado observaciones que deberán ser subsanadas para continuar con el procedimiento correspondiente.</p><b>OBSERVACIONES IDENTIFICADAS EN EL EXPEDIENTE:</b>'+(r.observacionesExpediente||[]).map(o=>`<p>${esc(o.texto)}</p>`).join('')+'<p>En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.</p>';
 }else if(type==='2'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han registrado observaciones que deberán ser atendidas.</p><b>OBSERVACIONES DE CAMPO:</b>'+(r.observacionesCampo||[]).map(o=>`<p>${esc(o.texto)}</p>`).join('')+'<p>Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.</p><p>En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.</p>';
 }else if(type==='3'){
  html+='<p>Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra <b>CONFORME</b>.</p><p>En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.</p>';
 }else if(type==='4'){
  html+='<p>Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.</p><b>RELACIÓN DEL EXPEDIENTE DERIVADO</b><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección de notificación</th><th>N.º de clientes</th></tr></thead><tbody><tr><td>1</td><td>'+esc(r.solicitudes)+'</td><td>'+esc(r.solicitante)+'</td><td>'+esc(r.sector)+'</td><td>'+esc(r.direccion)+'</td><td>'+Number(r.clientes||0)+'</td></tr></tbody></table></div><p>En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><p>Se remite la información correspondiente al expediente para los fines pertinentes.</p>';
 }else{
  html+='<p>Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad <b>'+esc(d.modalidad||'')+'</b>, que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.</p><p>En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><b>RELACIÓN DE EXPEDIENTES DERIVADOS</b><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección de notificación</th><th>N.º de clientes</th></tr></thead><tbody>'+rows.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.solicitudes)}</td><td>${esc(x.solicitante)}</td><td>${esc(x.sector)}</td><td>${esc(x.direccion||'')}</td><td>${Number(x.clientes)||0}</td></tr>`).join('')+`<tr><td colspan="5"><b>TOTAL</b></td><td><b>${rows.reduce((a,x)=>a+(Number(x.clientes)||0),0)}</b></td></tr></tbody></table></div><p>Agradeceremos disponer las acciones correspondientes para la programación y ejecución de las ampliaciones solicitadas.</p>`;
 }
 html+=`<p>${closeText}</p>`;
 html+='<p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p>';
 if(type==='2'){
  html+='<div style="page-break-before:always"></div><h3 style="text-align:center">ANEXO FOTOGRÁFICO</h3><h4 style="text-align:center">MUESTRA DE EVIDENCIAS FOTOGRÁFICAS</h4>';
  const photos=d.fotos||[];
  photos.forEach(ph=>{html+=`<div class="hd-cartas-photo-caption"><b>${esc(ph.observacion||'Evidencia fotográfica')}</b><br><img alt="Evidencia fotográfica" style="display:block;max-width:100%;max-height:520px;margin:8px auto" src="data:${esc(ph.mime||'image/jpeg')};base64,${ph.base64}"></div>`;});
 }
 html+='</div>';return html;
}
function processingLabel(){return '<span style="display:inline-flex;align-items:center;gap:6px"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="white" stroke-opacity=".35" stroke-width="3"/><path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".8s" repeatCount="indefinite"/></path></svg>Procesando...</span>';}
function render(){
 const el=modal(),mount=$('hdCartasMount');if(!mount)return;
 const mass=S.type==='5',list=filtered(),chosen=records().filter(r=>S.selected.includes(r.id)),total=chosen.reduce((a,r)=>a+(Number(r.clientes)||0),0);
 mount.innerHTML=`<header class="hd-cartas-header"><div><h2 id="hdCartasTitle">EMISIÓN DE CARTAS</h2><small>AMPLIACIONES OM5 · GERENCIA COMERCIAL</small></div><button type="button" data-action="close" class="hd-cartas-close">× Cerrar</button></header>
 <div class="hd-cartas-body">${S.loading?'<p class="hd-cartas-info">'+(S.queried?'Consultando expedientes...':'Cargando catálogo de modalidades...')+'</p>':''}${S.error?'<p class="hd-cartas-error">'+esc(S.error)+'</p>':''}
 <section class="hd-cartas-type-panel"><h3>1. Tipo de carta</h3>${renderTypeTabs()}</section>
 ${mass?`<section class="hd-cartas-mode"><label class="hd-cartas-label">2. Modalidad <span class="hd-cartas-chip">Catálogo dinámico · Menu A</span><select data-field="mode"><option value="">Seleccione una modalidad</option>${(S.data?.modalidades||[]).filter(m=>norm(m)!=='independiente').map(m=>`<option ${norm(S.mode)===norm(m)?'selected':''} value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label></section>`:''}
 <section class="hd-cartas-search"><h3>${mass?'3. Expedientes de la modalidad':'2. Búsqueda de expedientes'}</h3>
 <div class="hd-cartas-search-grid"><input data-field="query" value="${esc(S.query)}" placeholder="Buscar por solicitante, sector, solicitud o dirección">
 <select data-field="field"><option value="todos" ${S.field==='todos'?'selected':''}>Todos los campos</option><option value="solicitud" ${S.field==='solicitud'?'selected':''}>Número de solicitud</option><option value="solicitante" ${S.field==='solicitante'?'selected':''}>Solicitante / nombre</option><option value="sector" ${S.field==='sector'?'selected':''}>Nombre del sector</option><option value="direccion" ${S.field==='direccion'?'selected':''}>Dirección de notificación</option><option value="modalidad" ${S.field==='modalidad'?'selected':''}>Modalidad</option><option value="expediente" ${S.field==='expediente'?'selected':''}>Número de expediente</option></select><button data-action="search" class="hd-cartas-primary" ${S.loading||S.buttonBusy?'disabled':''}>${S.buttonBusy==='search'?processingLabel():'Consultar'}</button></div>
 <div class="hd-cartas-count">${!S.queried?(mass&&!S.mode?'Seleccione una modalidad para continuar.':'La consulta se ejecutará al pulsar Consultar.'):(list.length+' expedientes encontrados')}</div>
 ${mass&&S.mode&&S.queried?`<div class="hd-cartas-bulk"><span>Seleccionados: <b>${S.selected.length}</b> · Clientes: <b>${total}</b></span><div><button data-action="all" class="hd-cartas-primary" ${!list.some(eligible)?'disabled':''}>Seleccionar todos</button><button data-action="none" class="hd-cartas-secondary">Desmarcar todos</button></div></div>`:''}
 <div class="hd-cartas-list">${!S.queried?'<div class="hd-cartas-empty">'+(mass&&!S.mode?'Seleccione una modalidad y pulse Consultar.':'Pulse Consultar para mostrar los expedientes.')+'</div>':renderRows()}</div></section>
 ${S.selected.length?`<section class="hd-cartas-summary"><b>Expedientes seleccionados: ${S.selected.length}</b>${mass?`<span>Modalidad: ${esc(S.mode)} · Total clientes: ${total}</span>`:''}</section>`:''}
 <section class="hd-cartas-actions"><button data-action="preview" class="hd-cartas-primary" ${!S.selected.length||S.buttonBusy?'disabled':''}>${S.buttonBusy==='preview'?processingLabel():'Vista previa'}</button><button data-action="word" class="hd-cartas-primary" ${!S.selected.length||S.exporting||S.buttonBusy?'disabled':''}>${S.buttonBusy==='word'?processingLabel():'Exportar Word'}</button></section>
 ${S.preview?renderPreview():''}<p class="hd-cartas-footnote">Las observaciones, direcciones, estados, modalidades, clientes y fotografías se recuperan del expediente. No se registra un historial de cartas.</p></div>`;
}
function onInput(e){const f=e.target.dataset.field;if(f==='query'){S.query=e.target.value;}}
function onChange(e){const f=e.target.dataset.field;if(f==='mode'){S.mode=e.target.value;S.selected=[];S.queried=false;S.data={...S.data,registros:[]};S.preview=false;S.prepared=null;S.requestSeq++;render();}else if(f==='field'){S.field=e.target.value;render();}else if(e.target.dataset.select){const id=e.target.dataset.select;if(e.target.checked){if(S.type!=='5')S.selected=[id];else if(!S.selected.includes(id))S.selected.push(id);}else S.selected=S.selected.filter(x=>x!==id);S.preview=false;S.prepared=null;render();}}

function wordXmlEscape(v){
 return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
function wordParagraph(text,opts={}){
 const ppr=(opts.align?`<w:pPr><w:jc w:val="${opts.align}"/></w:pPr>`:'');
 const rpr=`<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="${opts.size||20}"/>${opts.bold?'<w:b/>':''}${opts.color?`<w:color w:val="${opts.color}"/>`:''}</w:rPr>`;
 const lines=String(text??'').split(/\r?\n/);
 const runs=lines.map((line,i)=>`${i?'<w:r><w:br/></w:r>':''}<w:r>${rpr}<w:t xml:space="preserve">${wordXmlEscape(line)}</w:t></w:r>`).join('');
 return `<w:p>${ppr}${runs}</w:p>`;
}
function wordTable(rows,header=true){
 const cols=Math.max(1,...rows.map(r=>r.length)),width=Math.floor(9600/cols);
 const cell=(v,fill,color,bold)=>`<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:shd w:fill="${fill}"/><w:tcMar><w:top w:w="80" w:type="dxa"/><w:start w:w="85" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:end w:w="85" w:type="dxa"/></w:tcMar></w:tcPr>${wordParagraph(v,{bold,color,size:18})}</w:tc>`;
 const trs=rows.map((row,i)=>{
  const isHeader=header&&i===0,isTotal=i===rows.length-1&&row.some(v=>String(v||'').trim().toUpperCase()==='TOTAL');
  const fill=isHeader?'173875':isTotal?'DCE8F5':(i%2?'FFFFFF':'F1F5FA'),color=isHeader?'FFFFFF':'243247';
  return `<w:tr>${row.map(v=>cell(v,fill,color,isHeader||isTotal)).join('')}</w:tr>`;
 }).join('');
 return `<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="5" w:color="9DB4D0"/><w:left w:val="single" w:sz="5" w:color="9DB4D0"/><w:bottom w:val="single" w:sz="5" w:color="9DB4D0"/><w:right w:val="single" w:sz="5" w:color="9DB4D0"/><w:insideH w:val="single" w:sz="4" w:color="C7D5E8"/><w:insideV w:val="single" w:sz="4" w:color="C7D5E8"/></w:tblBorders></w:tblPr>${trs}</w:tbl>`;
}
function wordImage(relId,idx){
 const cx=5200000,cy=3300000;
 return `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${idx}" name="Evidencia ${idx}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${idx}" name="Evidencia ${idx}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
async function buildCartaDocx(data){
 if(!window.JSZip)throw Error('No está disponible el componente Word (JSZip). Actualice la página e inténtelo nuevamente.');
 const zip=new JSZip(),parts=[],rels=[],photoTypes=new Set(),r=data.rows[0],type=String(data.tipo),date=data.fecha;
 const p=(t,b=false,a='')=>parts.push(wordParagraph(t,{bold:b,align:a}));
 const table=rows=>parts.push(wordTable(rows,true));
 const closeText='Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';
 const subjects={
  '1':'COMUNICACIÓN DE OBSERVACIONES A LA REVISIÓN DOCUMENTAL DEL EXPEDIENTE DE AMPLIACIÓN OM5',
  '2':'COMUNICACIÓN DE OBSERVACIONES DE LA INSPECCIÓN TÉCNICA DE CAMPO',
  '3':'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5',
  '4':'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN',
  '5':'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'
 };
 p('CARTA N.º',true);
 p('Trujillo, '+date,false,'right');
 if(type==='4'||type==='5'){p('Señores:',true);p('GERENCIA TÉCNICA');p('HIDRANDINA S.A.');}
 else{p('Señor:',true);p(r.solicitante||'');if(r.responsable)p(r.responsable);p('Dirección de notificación: '+(r.direccion||''));}
 p('Asunto: '+subjects[type],true);
 p('Referencia: '+(type==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+(r.solicitudes||'')),true);
 p('De nuestra consideración:');
 const observations=list=>(list||[]).forEach(o=>p(o.texto||''));
 if(type==='1'){
  p('Por medio de la presente, comunicamos que, como resultado de la revisión documental de su expediente relacionado con la solicitud de ampliación de red eléctrica, se han identificado observaciones que deberán ser subsanadas para continuar con el procedimiento correspondiente.');
  p('OBSERVACIONES IDENTIFICADAS EN EL EXPEDIENTE:',true);observations(r.observacionesExpediente);
  p('En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.');
 }else if(type==='2'){
  p('Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han registrado observaciones que deberán ser atendidas.');
  p('OBSERVACIONES DE CAMPO:',true);observations(r.observacionesCampo);
  p('Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.');
  p('En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.');
 }else if(type==='3'){
  p('Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra CONFORME.');
  p('En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.');
 }else if(type==='4'){
  p('Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.');
  p('RELACIÓN DEL EXPEDIENTE DERIVADO',true);
  table([['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección de notificación','N.º de clientes'],['1',r.solicitudes||'',r.solicitante||'',r.sector||'',r.direccion||'',String(Number(r.clientes)||0)]]);
  p('En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.');
  p('Se remite la información correspondiente al expediente para los fines pertinentes.');
 }else{
  p('Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad '+String(data.modalidad||'')+', que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.');
  p('En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.');
  p('RELACIÓN DE EXPEDIENTES DERIVADOS',true);
  const rows=[['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección de notificación','N.º de clientes']];
  (data.rows||[]).forEach((x,i)=>rows.push([String(i+1),x.solicitudes||'',x.solicitante||'',x.sector||'',x.direccion||'',String(Number(x.clientes)||0)]));
  rows.push(['','','','','TOTAL',String((data.rows||[]).reduce((a,x)=>a+(Number(x.clientes)||0),0))]);
  table(rows);
  p('Agradeceremos disponer las acciones correspondientes para la programación y ejecución de las ampliaciones solicitadas.');
 }
 p(closeText);p('Atentamente,');p('GERENCIA COMERCIAL',true);p('HIDRANDINA S.A.');
 if(type==='2'){
  parts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  p('ANEXO FOTOGRÁFICO',true,'center');p('MUESTRA DE EVIDENCIAS FOTOGRÁFICAS',true,'center');
  let i=0;
  for(const photo of (data.fotos||[])){
   p(photo.observacion||'OBSERVACIÓN',true);
   const ext=photo.mime==='image/png'?'png':'jpg',name='image'+(++i)+'.'+ext,rel='rIdImg'+i;
   zip.file('word/media/'+name,Uint8Array.from(atob(photo.base64),c=>c.charCodeAt(0)));
   rels.push(`<Relationship Id="${rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`);
   photoTypes.add(ext);parts.push(wordImage(rel,i));
  }
 }
 const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const doc=xmlHead+`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${parts.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="850" w:bottom="900" w:left="850" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>`;
 zip.file('[Content_Types].xml',xmlHead+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
 zip.file('_rels/.rels',xmlHead+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/document.xml',doc);
 zip.file('word/_rels/document.xml.rels',xmlHead+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
 const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Carta_Hidrandina.docx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

async function prepareCarta(){
 if(S.prepared)return S.prepared;
 const r=await api('hdCartasPreview',{tipo:S.type,expedientes:JSON.stringify(S.selected),modalidad:S.mode});
 if(!r||r.success!==true||!Array.isArray(r.rows)||!r.rows.length||!r.fecha)throw Error(r?.message||'El servidor no devolvió los datos completos de la carta.');
 S.prepared=r;return r;
}
async function onClick(e){
 const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;
 if(a==='close')return close();
 if(a==='type'){S.type=String(b.dataset.type||'1');S.mode='';S.selected=[];S.queried=false;S.data={...S.data,registros:[]};S.requestSeq++;S.preview=false;S.prepared=null;render();return;}
 if(a==='search'){if(S.type==='5'&&!S.mode){window.alert('Seleccione una modalidad antes de consultar.');return;}const seq=++S.requestSeq;S.buttonBusy='search';S.loading=true;S.error='';S.selected=[];S.preview=false;S.prepared=null;S.queried=false;render();try{const r=await api('hdCartasRead',{tipo:S.type,modalidad:S.mode,consulta:S.query,campo:S.field});if(seq!==S.requestSeq||!S.open)return;if(!r?.success||!Array.isArray(r.registros))throw Error(r?.message||'No se pudieron consultar los expedientes.');S.data={registros:r.registros,modalidades:Array.isArray(r.modalidades)?r.modalidades:(S.data?.modalidades||[])};S.queried=true;if(S.type==='5')S.selected=r.registros.filter(eligible).map(x=>x.id);}catch(err){if(seq===S.requestSeq)S.error=err.message||String(err);}finally{S.buttonBusy='';if(seq===S.requestSeq){S.loading=false;render();}else if(S.open)render();}return;}
 if(a==='all'){S.selected=filtered().filter(eligible).map(r=>r.id);S.preview=false;S.prepared=null;render();return;}
 if(a==='none'){S.selected=[];S.preview=false;S.prepared=null;render();return;}
 if(!['preview','word'].includes(a))return;
 if(!S.selected.length){window.alert('Seleccione al menos un expediente.');return;}
 if(S.type!=='5'&&S.selected.length!==1){window.alert('Seleccione un solo expediente para esta carta.');return;}
 if(S.type==='5'&&!S.mode){window.alert('Seleccione una modalidad.');return;}
 S.buttonBusy=a;S.exporting=true;S.error='';render();
 try{
  const d=await prepareCarta(a!=='preview');
  if(a==='preview'){S.preview=true;render();return;}
  if(a==='word')await buildCartaDocx(d);
 }catch(err){S.error=err.message||String(err);if(typeof window.hdAviso171_==='function')window.hdAviso171_('No se pudo completar la operación.','error',S.error);else window.alert(S.error);}
 finally{S.buttonBusy='';S.exporting=false;render();}
}
function sync(){bindLaunch();}
window.HDCartasOM5={open,close,sync};
function bindLaunch(){const btn=$('hdCartasOM5Launch');if(!btn)return;btn.type='button';btn.setAttribute('aria-haspopup','true');btn.onclick=function(e){if(e){e.preventDefault();e.stopPropagation();}open();return false;};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync);else sync();
})();
