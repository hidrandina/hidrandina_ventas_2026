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
const S={open:false,loading:false,error:'',data:null,type:'1',mode:'',query:'',field:'todos',selected:[],preview:false,exporting:false};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const fmt=v=>String(v??'').trim();
const api=async(action,extra={})=>{if(typeof window.postGateway!=='function')throw Error('No está disponible la conexión segura con Apps Script.');return await window.postGateway({action,...extra},110000);};
function modal(){const el=$(ID),mount=$('hdCartasMount');if(!el||!mount)return null;if(!mount.dataset.hdCartasBound){mount.dataset.hdCartasBound='1';mount.addEventListener('click',onClick);mount.addEventListener('change',onChange);mount.addEventListener('input',onInput);}return el;}
function close(){S.open=false;S.preview=false;if(typeof window.switchTab==='function')window.switchTab('om5');}
async function open(){if(!window.hidraSessionToken){window.alert('Inicia sesión para acceder a Emisión de Cartas.');return;}const el=modal();if(!el){window.alert('No está disponible la sección Emisión de Cartas. Actualiza la página.');return;}S.open=true;S.loading=true;S.error='';S.type='1';S.mode='';S.query='';S.field='todos';S.selected=[];S.preview=false;if(typeof window.switchTab==='function')await window.switchTab('cartas-om5');render();try{const r=await api('hdCartasRead');if(!r?.success)throw Error(r?.message||'No se pudieron consultar los expedientes.');S.data=r;S.loading=false;render();}catch(e){S.loading=false;S.error=e.message||String(e);render();}}
function records(){return S.data?.registros||[];}
function filtered(){const q=norm(S.query);return records().filter(r=>{if(S.type==='5'&&(!S.mode||norm(r.modalidad)!==norm(S.mode)))return false;if(!q)return true;const vals={solicitud:r.solicitudes||'',solicitante:r.solicitante||'',sector:r.sector||'',expediente:r.id||''};if(S.field==='todos')return Object.values(vals).some(v=>norm(v).includes(q));return norm(vals[S.field]||'').includes(q);});}
function eligible(r){return norm(r.estado)==='conforme';}
function current(){return records().find(r=>r.id===S.selected[0]);}
function obsList(r){return S.type==='1'?(r.observacionesExpediente||[]):(r.observacionesCampo||[]);}
function renderRows(){const list=filtered();if(!list.length)return '<div class="hd-cartas-empty">'+(S.type==='5'&&!S.mode?'Seleccione una modalidad para consultar sus expedientes.':'No se encontraron expedientes.')+'</div>';
 return list.map(r=>{const checked=S.selected.includes(r.id),disabled=(S.type==='5'||S.type==='3'||S.type==='4')&&!eligible(r);return `<div class="hd-cartas-row"><label class="hd-cartas-check"><input type="checkbox" data-select="${esc(r.id)}" ${checked?'checked':''} ${disabled?'disabled':''}></label><div class="hd-cartas-record"><strong>${esc(r.solicitante||'(Sin solicitante)')}</strong><small>Solicitud: ${esc(r.solicitudes||'—')} · Expediente: ${esc(r.item||r.id)}</small><small>${esc(r.sector||'')}</small>${S.type==='5'?`<small>${esc(r.modalidad||'')} · ${Number(r.clientes)||0} clientes</small>`:''}</div><span class="hd-cartas-status ${eligible(r)?'ok':'warn'}">${esc(r.estado||'Sin estado')}</span></div>`;}).join('');}

function xmlEsc(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function docxRun(text,bold){return '<w:r><w:rPr>'+(bold?'<w:b/>':'')+'</w:rPr><w:t xml:space="preserve">'+xmlEsc(text)+'</w:t></w:r>';}
function docxPara(text,bold,align){return '<w:p><w:pPr>'+(align?'<w:jc w:val="'+align+'"/>':'')+'<w:spacing w:after="140"/></w:pPr>'+docxRun(text,bold)+'</w:p>';}
function docxCell(text,bold){return '<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/></w:tcPr>'+docxPara(text,bold)+'</w:tc>';}
function docxTable(rows){return '<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="6" w:color="8AA6C8"/><w:left w:val="single" w:sz="6" w:color="8AA6C8"/><w:bottom w:val="single" w:sz="6" w:color="8AA6C8"/><w:right w:val="single" w:sz="6" w:color="8AA6C8"/><w:insideH w:val="single" w:sz="4" w:color="B8C8DC"/><w:insideV w:val="single" w:sz="4" w:color="B8C8DC"/></w:tblBorders></w:tblPr>'+rows.map((row,i)=>'<w:tr>'+row.map(v=>docxCell(v,i===0||i===rows.length-1)).join('')+'</w:tr>').join('')+'</w:tbl>';}
function docxImage(relId,cx,cy){return '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+relId.replace(/\D/g,'')+'" name="Evidencia fotográfica"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="evidencia"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+relId+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';}
function b64ToBytes(b64){const s=atob(b64),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a;}
async function buildApprovedLetterDocx(data,type,mode){
 if(!window.JSZip)throw Error('No se cargó JSZip. Actualiza la página e inténtalo nuevamente.');
 const zip=new JSZip(),rows=data.rows||[],r=rows[0],photos=data.fotos||[],parts=[],rels=[],contentTypes=new Set(),close='Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';
 const p=(t,b=false,a='')=>parts.push(docxPara(t,b,a));
 const table=t=>parts.push(docxTable(t));
 p('CARTA N.º '+data.numero,true,'center');p('Trujillo, '+data.fecha,false,'right');
 if(type==='4'||type==='5'){p('Señores:',true);p('GERENCIA TÉCNICA');p('HIDRANDINA S.A.');}
 else{p('Señor:',true);p(r.solicitante);p('Dirección: '+(r.direccion||''));}
 const subjects={'1':'OBSERVACIÓN DE EXPEDIENTE DE AMPLIACIÓN OM5','2':'OBSERVACIONES DE LA INSPECCIÓN DE CAMPO','3':'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5','4':'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN','5':'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'};
 p('Asunto: '+subjects[type],true);p('Referencia: '+(type==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+r.solicitudes),true);p('De nuestra consideración:');
 if(type==='1'){
  p('Por medio de la presente, comunicamos que, como resultado de la revisión documental de su expediente relacionado con la solicitud de ampliación de red eléctrica, se han identificado observaciones que deberán ser subsanadas para continuar con el procedimiento correspondiente.');
  p('OBSERVACIONES IDENTIFICADAS EN EL EXPEDIENTE:',true);(r.observacionesExpediente||[]).forEach(o=>p(o.texto));
  p('En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.');
 }else if(type==='2'){
  p('Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han registrado observaciones que deberán ser atendidas.');
  p('OBSERVACIONES DE CAMPO:',true);(r.observacionesCampo||[]).forEach(o=>p(o.texto));
  p('Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.');
  p('En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.');
  p(close,true);p('Atentamente,');p('GERENCIA COMERCIAL',true);p('HIDRANDINA S.A.');p('ANEXO FOTOGRÁFICO',true,'center');p('MUESTRA DE EVIDENCIAS FOTOGRÁFICAS',true,'center');
  let imageIndex=0;
  for(const obs of (r.observacionesCampo||[])){
   p(obs.texto,true);
   const matches=photos.filter(x=>String(x.requisito||'')===String(obs.requisito||'') && x.base64);
   for(const photo of matches){
    imageIndex++;const ext=/png/i.test(photo.mime)?'png':/gif/i.test(photo.mime)?'gif':'jpg',path='word/media/evidencia'+imageIndex+'.'+ext,rel='rIdImg'+imageIndex;
    zip.file(path,b64ToBytes(photo.base64));contentTypes.add(ext);
    rels.push('<Relationship Id="'+rel+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/evidencia'+imageIndex+'.'+ext+'"/>');
    parts.push(docxImage(rel,5486400,Math.round(5486400*0.62)));
   }
  }
 }else if(type==='3'){
  p('Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra CONFORME.');
  p('En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.');
 }else if(type==='4'){
  p('Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.');
  p('RELACIÓN DEL EXPEDIENTE DERIVADO',true);
  table([['Dato','Información'],['N.º de solicitud',r.solicitudes],['Solicitante',r.solicitante],['Nombre del sector',r.sector],['Dirección',r.direccion||'']]);
  p('En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.');
  p('Se remite la información correspondiente al expediente para los fines pertinentes.');
 }else{
  p('Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad '+mode+', que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.');
  p('En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.');
  p('RELACIÓN DE EXPEDIENTES DERIVADOS',true);
  const rowsTable=[['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección','N.º de clientes']];
  rows.forEach((x,i)=>rowsTable.push([String(i+1),x.solicitudes,x.solicitante,x.sector,x.direccion||'',String(Number(x.clientes)||0)]));
  rowsTable.push(['','','','','TOTAL',String(rows.reduce((a,x)=>a+(Number(x.clientes)||0),0))]);table(rowsTable);
  p('Agradeceremos disponer las acciones correspondientes para la programación y ejecución de las ampliaciones solicitadas.');
 }
 if(type!=='2'){p(close);p('Atentamente,');p('GERENCIA COMERCIAL',true);p('HIDRANDINA S.A.');}
 const documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+parts.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+Array.from(contentTypes).map(x=>'<Default Extension="'+x+'" ContentType="image/'+(x==='jpg'?'jpeg':x)+'"/>').join('')+'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/document.xml',documentXml);
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.join('')+'</Relationships>');
 zip.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:style></w:styles>');
 return await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
}
function renderPreview(){
 const rows=records().filter(r=>S.selected.includes(r.id));if(!rows.length)return '';
 const r=rows[0],type=S.type,closeText='Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';
 const subject={
 '1':'OBSERVACIÓN DE EXPEDIENTE DE AMPLIACIÓN OM5',
 '2':'OBSERVACIONES DE LA INSPECCIÓN DE CAMPO',
 '3':'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5',
 '4':'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN',
 '5':'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'
 };
 let html=`<div class="hd-cartas-paper"><div class="hd-cartas-number">CARTA N.º [NUMERACIÓN AUTOMÁTICA]</div><p class="hd-cartas-date">Trujillo, [FECHA AUTOMÁTICA]</p>`;
 if(type==='4'||type==='5')html+='<p><b>Señores:</b><br>GERENCIA TÉCNICA<br>HIDRANDINA S.A.</p>';
 else html+=`<p><b>Señor:</b><br>${esc(r.solicitante)}<br><b>Dirección:</b> ${esc(r.direccion||'')}</p>`;
 html+=`<p><b>Asunto:</b> ${subject[type]}</p><p><b>Referencia:</b> ${type==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+esc(r.solicitudes)}</p><p>De nuestra consideración:</p>`;
 if(type==='1'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la revisión documental de su expediente relacionado con la solicitud de ampliación de red eléctrica, se han identificado observaciones que deberán ser subsanadas para continuar con el procedimiento correspondiente.</p><b>OBSERVACIONES IDENTIFICADAS EN EL EXPEDIENTE:</b><ul>'+obsList(r).map(x=>`<li>${esc(x.texto)}</li>`).join('')+'</ul><p>En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.</p>';
 }else if(type==='2'){
  html+='<p>Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han registrado observaciones que deberán ser atendidas.</p><b>OBSERVACIONES DE CAMPO:</b><ul>'+obsList(r).map(x=>`<li>${esc(x.texto)}</li>`).join('')+'</ul><p>Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.</p><p>En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.</p><p><b>${closeText}</b></p><p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p><hr><b>ANEXO FOTOGRÁFICO</b><p><b>MUESTRA DE EVIDENCIAS FOTOGRÁFICAS</b></p>'+obsList(r).map(x=>`<div class="hd-cartas-photo-caption"><b>${esc(x.texto)}</b><div class="hd-cartas-photo-placeholder">Fotografía registrada en inspección · ${Number(x.fotos)||0} archivo(s)</div></div>`).join('');
 }else if(type==='3'){
  html+='<p>Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra <b>CONFORME</b>.</p><p>En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.</p>';
 }else if(type==='4'){
  html+='<p>Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.</p><b>RELACIÓN DEL EXPEDIENTE DERIVADO</b><div class="hd-cartas-table-wrap"><table><tbody>'+
  `<tr><th>Dato</th><th>Información</th></tr><tr><td>N.º de solicitud</td><td>${esc(r.solicitudes)}</td></tr><tr><td>Solicitante</td><td>${esc(r.solicitante)}</td></tr><tr><td>Nombre del sector</td><td>${esc(r.sector)}</td></tr><tr><td>Dirección</td><td>${esc(r.direccion||'')}</td></tr>`+
  '</tbody></table></div><p>En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><p>Se remite la información correspondiente al expediente para los fines pertinentes.</p>';
 }else{
  html+='<p>Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad <b>'+esc(S.mode)+'</b>, que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.</p><p>En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.</p><b>RELACIÓN DE EXPEDIENTES DERIVADOS</b><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección</th><th>N.º de clientes</th></tr></thead><tbody>'+rows.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.solicitudes)}</td><td>${esc(x.solicitante)}</td><td>${esc(x.sector)}</td><td>${esc(x.direccion||'')}</td><td>${Number(x.clientes)||0}</td></tr>`).join('')+`<tr><td colspan="5"><b>TOTAL</b></td><td><b>${rows.reduce((a,x)=>a+(Number(x.clientes)||0),0)}</b></td></tr></tbody></table></div><p>Agradeceremos disponer las acciones correspondientes para la programación y ejecución de las ampliaciones solicitadas.</p>`;
 }
 if(type!=='2')html+=`<p>${closeText}</p><p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p>`;
 html+='</div>';return html;
}
function render(){const el=modal(),mount=$('hdCartasMount');if(!mount)return;const mass=S.type==='5',list=filtered(),chosen=records().filter(r=>S.selected.includes(r.id)),total=chosen.reduce((a,r)=>a+(Number(r.clientes)||0),0);mount.innerHTML=`<header class="hd-cartas-header"><div><h2 id="hdCartasTitle">EMISIÓN DE CARTAS</h2><small>AMPLIACIONES OM5 · GERENCIA COMERCIAL</small></div><button type="button" data-action="close" class="hd-cartas-close">× Cerrar</button></header><div class="hd-cartas-body">${S.loading?'<p class="hd-cartas-info">Consultando expedientes y catálogos...</p>':''}${S.error?'<p class="hd-cartas-error">'+esc(S.error)+'</p>':''}<label class="hd-cartas-label">1. Tipo de carta<select data-field="type">${TYPES.map(t=>`<option value="${t.id}" ${S.type===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}</select></label>${mass?`<section class="hd-cartas-mode"><label class="hd-cartas-label">2. Modalidad <span class="hd-cartas-chip">Catálogo dinámico · Menu A</span><select data-field="mode"><option value="">Seleccione una modalidad</option>${(S.data?.modalidades||[]).map(m=>`<option ${norm(S.mode)===norm(m)?'selected':''} value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label></section>`:''}<section class="hd-cartas-search"><h3>${mass?'3. Expedientes de la modalidad':'2. Búsqueda de expedientes'}</h3><div class="hd-cartas-search-grid"><input data-field="query" value="${esc(S.query)}" placeholder="Buscar por solicitante, sector o solicitud"><select data-field="field"><option value="todos" ${S.field==='todos'?'selected':''}>Todos los campos</option><option value="solicitud" ${S.field==='solicitud'?'selected':''}>Número de solicitud</option><option value="solicitante" ${S.field==='solicitante'?'selected':''}>Solicitante / nombre</option><option value="sector" ${S.field==='sector'?'selected':''}>Sector / dirección</option><option value="expediente" ${S.field==='expediente'?'selected':''}>Número de expediente</option></select><button data-action="search" class="hd-cartas-primary">Consultar</button></div><div class="hd-cartas-count">${mass&&!S.mode?'Seleccione una modalidad para continuar.':list.length+' expedientes encontrados'}</div>${mass&&S.mode?`<div class="hd-cartas-bulk"><span>Seleccionados: <b>${S.selected.length}</b> · Clientes: <b>${total}</b></span><div><button data-action="all" class="hd-cartas-primary" ${!list.some(eligible)?'disabled':''}>Seleccionar todos</button><button data-action="none" class="hd-cartas-secondary">Desmarcar todos</button></div></div>`:''}<div class="hd-cartas-list">${mass&&!S.mode?'<div class="hd-cartas-empty">Seleccione una modalidad para cargar sus expedientes.</div>':renderRows()}</div></section>${S.selected.length?`<section class="hd-cartas-summary"><b>Expedientes seleccionados: ${S.selected.length}</b>${mass?`<span>Modalidad: ${esc(S.mode)} · Total clientes: ${total}</span>`:''}</section>`:''}<section class="hd-cartas-actions"><button data-action="preview" class="hd-cartas-primary" ${!S.selected.length?'disabled':''}>Vista previa</button><button data-action="word" class="hd-cartas-export" ${!S.selected.length||S.exporting?'disabled':''}>${S.exporting?'Generando Word...':'Exportar Word (.docx)'}</button></section>${S.preview?renderPreview():''}<p class="hd-cartas-footnote">Las observaciones, direcciones, estados, modalidades, clientes y fotografías se recuperan del expediente. No se registra un historial de cartas.</p></div>`;}
function onInput(e){const f=e.target.dataset.field;if(f==='query'){S.query=e.target.value;const pos=e.target.selectionStart;render();const q=$('hdCartasMount')?.querySelector('[data-field="query"]');if(q){q.focus();q.setSelectionRange(pos,pos);}}}
function onChange(e){const f=e.target.dataset.field;if(f==='type'){S.type=e.target.value;S.mode='';S.selected=[];S.preview=false;render();}else if(f==='mode'){S.mode=e.target.value;S.selected=[];S.preview=false;render();}else if(f==='field'){S.field=e.target.value;render();}else if(e.target.dataset.select){const id=e.target.dataset.select;if(e.target.checked){if(S.type!=='5')S.selected=[id];else if(!S.selected.includes(id))S.selected.push(id);}else S.selected=S.selected.filter(x=>x!==id);S.preview=false;render();}}
async function onClick(e){const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;if(a==='close')return close();if(a==='search'){S.preview=false;render();return;}if(a==='all'){S.selected=filtered().filter(eligible).map(r=>r.id);S.preview=false;render();return;}if(a==='none'){S.selected=[];S.preview=false;render();return;}if(a==='preview'){if((S.type==='1'||S.type==='2')&&S.selected.length!==1){window.alert('Seleccione un expediente para esta carta.');return;}if((S.type==='3'||S.type==='4')&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}S.preview=true;render();return;}if(a==='word'){if((S.type!=='5')&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}if(S.type==='5'&&!S.mode){window.alert('Seleccione una modalidad.');return;}S.exporting=true;render();try{const r=await api('hdCartasWordData',{tipo:S.type,expedientes:JSON.stringify(S.selected),modalidad:S.mode});if(!r?.success||!r.numero||!Array.isArray(r.rows))throw Error(r?.message||'No se pudieron recuperar los datos para la carta.');const blob=await buildApprovedLetterDocx(r,S.type,S.mode);const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Carta_'+r.numero+'.docx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(err){window.alert(err.message||String(err));}finally{S.exporting=false;render();}}}
function sync(){bindLaunch();}
window.HDCartasOM5={open,close,sync};
function bindLaunch(){const btn=$('hdCartasTopButton');if(!btn)return;btn.type='button';btn.removeAttribute('aria-haspopup');btn.onclick=function(e){if(e){e.preventDefault();e.stopPropagation();}open();return false;};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync);else sync();
})();
