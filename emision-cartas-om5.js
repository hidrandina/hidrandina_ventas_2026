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
const S={open:false,loading:false,error:'',data:null,type:'1',mode:'',query:'',field:'todos',selected:[],preview:false,exporting:false,number:''};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const fmt=v=>String(v??'').trim();
const api=async(action,extra={})=>{if(typeof window.postGateway!=='function')throw Error('No está disponible la conexión segura con Apps Script.');return await window.postGateway({action,...extra},110000);};
function modal(){const el=$(ID),mount=$('hdCartasMount');if(!el||!mount)return null;if(!mount.dataset.hdCartasBound){mount.dataset.hdCartasBound='1';mount.addEventListener('click',onClick);mount.addEventListener('change',onChange);mount.addEventListener('input',onInput);}return el;}
function close(){S.open=false;S.preview=false;S.number='';if(typeof window.switchTab==='function')window.switchTab('om5');}
async function open(){if(!window.hidraSessionToken){window.alert('Inicia sesión para acceder a Emisión de Cartas.');return;}const el=modal();if(!el){window.alert('No está disponible la sección Emisión de Cartas. Actualiza la página.');return;}S.open=true;S.loading=true;S.error='';S.type='1';S.mode='';S.query='';S.field='todos';S.selected=[];S.preview=false;S.number='';if(typeof window.switchTab==='function')await window.switchTab('cartas-om5');render();try{const r=await api('hdCartasRead');if(!r?.success)throw Error(r?.message||'No se pudieron consultar los expedientes.');S.data=r;S.loading=false;render();}catch(e){S.loading=false;S.error=e.message||String(e);render();}}
function records(){return S.data?.registros||[];}
function filtered(){const q=norm(S.query);return records().filter(r=>{if(S.type==='5'&&(!S.mode||norm(r.modalidad)!==norm(S.mode)))return false;if(!q)return true;const vals={solicitud:r.solicitudes||'',solicitante:r.solicitante||'',sector:r.sector||'',expediente:r.id||''};if(S.field==='todos')return Object.values(vals).some(v=>norm(v).includes(q));return norm(vals[S.field]||'').includes(q);});}
function eligible(r){return norm(r.estado)==='conforme';}
function current(){return records().find(r=>r.id===S.selected[0]);}
function obsList(r){return S.type==='1'?(r.observacionesExpediente||[]):(r.observacionesCampo||[]);}
function renderRows(){const list=filtered();if(!list.length)return '<div class="hd-cartas-empty">'+(S.type==='5'&&!S.mode?'Seleccione una modalidad para consultar sus expedientes.':'No se encontraron expedientes.')+'</div>';
 return list.map(r=>{const checked=S.selected.includes(r.id),disabled=(S.type==='5'||S.type==='3'||S.type==='4')&&!eligible(r);return `<div class="hd-cartas-row"><label class="hd-cartas-check"><input type="checkbox" data-select="${esc(r.id)}" ${checked?'checked':''} ${disabled?'disabled':''}></label><div class="hd-cartas-record"><strong>${esc(r.solicitante||'(Sin solicitante)')}</strong><small>Solicitud: ${esc(r.solicitudes||'—')} · Expediente: ${esc(r.item||r.id)}</small><small>${esc(r.sector||'')}</small>${S.type==='5'?`<small>${esc(r.modalidad||'')} · ${Number(r.clientes)||0} clientes</small>`:''}</div><span class="hd-cartas-status ${eligible(r)?'ok':'warn'}">${esc(r.estado||'Sin estado')}</span></div>`;}).join('');}
function closeText(){return 'Sin otro particular, hacemos propicia la oportunidad para expresarle los sentimientos de nuestra especial consideración y estima.';}
function selectedRows(){return records().filter(r=>S.selected.includes(r.id));}
function letterModel(){
 const rows=selectedRows(),r=rows[0],t=S.type, today=new Date(),date=new Intl.DateTimeFormat('es-PE',{day:'2-digit',month:'long',year:'numeric',timeZone:'America/Lima'}).format(today);
 const subject={1:'OBSERVACIÓN DE EXPEDIENTE DE AMPLIACIÓN OM5',2:'COMUNICACIÓN DE OBSERVACIONES DE INSPECCIÓN DE CAMPO',3:'COMUNICACIÓN DE CONFORMIDAD DE EXPEDIENTE OM5',4:'DERIVACIÓN DE EXPEDIENTE PARA PROGRAMACIÓN DE EJECUCIÓN',5:'DERIVACIÓN MASIVA DE EXPEDIENTES PARA PROGRAMACIÓN Y EJECUCIÓN DE AMPLIACIONES'}[t];
 const obs=t==='1'?(r?.observacionesExpediente||[]):(r?.observacionesCampo||[]);
 const L={number:S.number||'[NUMERACIÓN AUTOMÁTICA]',date:'Trujillo, '+date,subject,reference:t==='5'?'Solicitudes detalladas en la relación adjunta.':'Solicitud N.º '+(r?.solicitudes||''),recipient: t==='4'||t==='5'?['Señores:','GERENCIA TÉCNICA','HIDRANDINA S.A.']:['Señor:',r?.solicitante||'',r?.direccion||''],paragraphs:[],observations:obs,rows,mode:S.mode,total:rows.reduce((a,x)=>a+(Number(x.clientes)||0),0)};
 if(t==='1')L.paragraphs=[
 'Por medio de la presente, comunicamos que, como resultado de la revisión documental de su expediente relacionado con la solicitud de ampliación de red eléctrica, se han identificado observaciones que deberán ser subsanadas para continuar con el procedimiento correspondiente.',
 'OBSERVACIONES IDENTIFICADAS:',...obs.map(x=>x.texto),
 'En tal sentido, agradeceremos efectuar las subsanaciones correspondientes y presentar la documentación requerida para continuar con la evaluación de su solicitud.'
 ];
 if(t==='2')L.paragraphs=[
 'Por medio de la presente, comunicamos que, como resultado de la inspección técnica de campo efectuada en relación con su solicitud de ampliación de red eléctrica, se han registrado observaciones que deberán ser atendidas.',
 'OBSERVACIONES DE CAMPO:',...obs.map(x=>x.texto),
 'Para facilitar la identificación de las situaciones observadas, se adjunta una muestra de las evidencias fotográficas obtenidas durante la inspección técnica de campo.',
 'En consecuencia, deberá realizarse la subsanación de los aspectos señalados, a fin de continuar con el procedimiento de atención de su solicitud.'
 ];
 if(t==='3')L.paragraphs=[
 'Nos dirigimos a usted para comunicarle que, luego de haberse efectuado la revisión correspondiente de la documentación y de los requisitos aplicables a su solicitud de ampliación de red eléctrica, se ha determinado que el expediente se encuentra CONFORME.',
 'En tal sentido, se comunica que su expediente ha superado satisfactoriamente la etapa de revisión correspondiente y continuará con el procedimiento administrativo y técnico establecido para la atención de su solicitud.'
 ];
 if(t==='4')L.paragraphs=[
 'Por medio de la presente, remitimos para su atención el expediente correspondiente a la solicitud de ampliación de red eléctrica, el mismo que ha culminado satisfactoriamente la etapa de revisión y cuenta con la conformidad correspondiente.',
 'En ese sentido, agradeceremos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.'
 ];
 if(t==='5')L.paragraphs=[
 'Por medio de la presente, remitimos a su despacho la relación de expedientes correspondientes a solicitudes de ampliación de red eléctrica de la modalidad '+S.mode+', que han culminado satisfactoriamente la etapa de revisión y cuentan con la conformidad correspondiente.',
 'En ese sentido, solicitamos disponer las acciones necesarias para su evaluación técnica, programación y ejecución de los trabajos de ampliación, de acuerdo con las competencias de su área.'
 ];
 return L;
}
function renderPreview(){
 const L=letterModel();if(!L.rows.length)return '';
 const p=x=>`<p>${esc(x)}</p>`;
 let html=`<article class="hd-cartas-paper"><div class="hd-cartas-number">CARTA N.º ${esc(L.number)}</div><p class="hd-cartas-date">${esc(L.date)}</p>`;
 if(S.type==='4'||S.type==='5')html+=L.recipient.map(p).join('');
 else html+=`<p><b>Señor:</b><br>${esc(L.recipient[1])}<br><b>Dirección:</b> ${esc(L.recipient[2])}</p>`;
 html+=`<p><b>Asunto:</b> ${esc(L.subject)}</p><p><b>Referencia:</b> ${esc(L.reference)}</p><hr><p>De nuestra consideración:</p>`;
 L.paragraphs.forEach((x,i)=>{if((S.type==='1'||S.type==='2')&&i===1)html+=`<p><b>${esc(x)}</b></p>`;else html+=p(x);});
 if(S.type==='2'){
  html+='<div class="hd-cartas-annex"><h3>ANEXO FOTOGRÁFICO</h3><h4>MUESTRA DE EVIDENCIAS FOTOGRÁFICAS</h4>';
  L.observations.forEach((o,i)=>{html+=`<div class="hd-cartas-photo-caption"><b>${esc(o.texto)}</b><div class="hd-cartas-photo-placeholder">${Number(o.fotos)>0?'Fotografía registrada en inspección ('+Number(o.fotos)+' archivo(s))':'Fotografía no registrada para esta observación'}</div></div>`;});html+='</div>';
 }
 if(S.type==='4'){
  const r=L.rows[0];html+='<h4>RELACIÓN DEL EXPEDIENTE</h4><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección</th></tr></thead><tbody><tr><td>1</td><td>'+esc(r.solicitudes)+'</td><td>'+esc(r.solicitante)+'</td><td>'+esc(r.sector)+'</td><td>'+esc(r.direccion||'')+'</td></tr></tbody></table></div>';
 }
 if(S.type==='5'){
  html+='<h4>RELACIÓN DE EXPEDIENTES DERIVADOS</h4><div class="hd-cartas-table-wrap"><table><thead><tr><th>N.º</th><th>N.º de solicitud</th><th>Solicitante</th><th>Nombre del sector</th><th>Dirección</th><th>N.º de clientes</th></tr></thead><tbody>'+L.rows.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.solicitudes)}</td><td>${esc(x.solicitante)}</td><td>${esc(x.sector)}</td><td>${esc(x.direccion||'')}</td><td>${Number(x.clientes)||0}</td></tr>`).join('')+'</tbody></table></div><p><b>TOTAL DE CLIENTES: '+L.total+'</b></p>';
 }
 html+=`<p>${esc(closeText())}</p><p>Atentamente,</p><p><b>GERENCIA COMERCIAL</b><br>HIDRANDINA S.A.</p></article>`;
 return html;
}
function xmlEsc(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function docxParagraph(text,bold=false,align='left'){return `<w:p><w:pPr><w:jc w:val="${align}"/></w:pPr><w:r><w:rPr>${bold?'<w:b/>':''}<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/></w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;}
async function reserveNumber(){const r=await api('hdCartasWord',{tipo:S.type,expedientes:JSON.stringify(S.selected),modalidad:S.mode});if(!r?.success||!r.numero)throw Error(r?.message||'No se pudo reservar la numeración de la carta.');S.number=r.numero;}
async function exportWord(){
 if(!window.JSZip)throw Error('No se cargó el componente de documentos. Actualiza la página.');
 await reserveNumber();const L=letterModel(),zip=new JSZip(),W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';let body='';
 body+=docxParagraph('CARTA N.º '+L.number,true,'center')+docxParagraph(L.date,false,'right');
 L.recipient.forEach((x,i)=>body+=docxParagraph(x,i===0));
 body+=docxParagraph('Asunto: '+L.subject,true)+docxParagraph('Referencia: '+L.reference,true)+docxParagraph('De nuestra consideración:');
 L.paragraphs.forEach((x,i)=>body+=docxParagraph(x,(S.type==='1'||S.type==='2')&&i===1));
 if(S.type==='2'){body+=docxParagraph('ANEXO FOTOGRÁFICO',true,'center')+docxParagraph('MUESTRA DE EVIDENCIAS FOTOGRÁFICAS',true,'center');L.observations.forEach((o,i)=>{body+=docxParagraph(o.texto,true)+docxParagraph(Number(o.fotos)>0?'Fotografía registrada en inspección ('+Number(o.fotos)+' archivo(s))':'Fotografía no registrada para esta observación');});}
 const table=(headers,rows)=>{let out='<w:tbl><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(x=>`<w:${x} w:val="single" w:sz="4" w:color="9DB4D0"/>`).join('')+'</w:tblBorders></w:tblPr>';[headers,...rows].forEach((row,ri)=>{out+='<w:tr>'+row.map(v=>`<w:tc><w:tcPr><w:tcW w:w="2200" w:type="dxa"/></w:tcPr>${docxParagraph(v,ri===0)}</w:tc>`).join('')+'</w:tr>';});return out+'</w:tbl>';};
 if(S.type==='4'){const r=L.rows[0];body+=docxParagraph('RELACIÓN DEL EXPEDIENTE',true)+table(['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección'],[['1',r.solicitudes,r.solicitante,r.sector,r.direccion||'']]);}
 if(S.type==='5'){body+=docxParagraph('RELACIÓN DE EXPEDIENTES DERIVADOS',true)+table(['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección','N.º de clientes'],L.rows.map((x,i)=>[String(i+1),x.solicitudes,x.solicitante,x.sector,x.direccion||'',String(Number(x.clientes)||0)]))+docxParagraph('TOTAL DE CLIENTES: '+L.total,true);}
 body+=docxParagraph(closeText())+docxParagraph('Atentamente,')+docxParagraph('GERENCIA COMERCIAL',true)+docxParagraph('HIDRANDINA S.A.');
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 zip.file('_rels/.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
 zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`);
 const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});downloadBlob(blob,'Carta_'+L.number+'.docx');
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function exportExcel(){
 if(!window.XLSX)throw Error('No se cargó el componente Excel. Actualiza la página.');
 await reserveNumber();const L=letterModel(),aoa=[['CARTA N.º',L.number],['Fecha',L.date],['Destinatario',L.recipient.join(' ')],['Asunto',L.subject],['Referencia',L.reference],[],['De nuestra consideración:'],...L.paragraphs.map(x=>[x]),[closeText()],['Atentamente,'],['GERENCIA COMERCIAL'],['HIDRANDINA S.A.']];
 if(S.type==='4')aoa.push([],['RELACIÓN DEL EXPEDIENTE'],['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección'],['1',L.rows[0].solicitudes,L.rows[0].solicitante,L.rows[0].sector,L.rows[0].direccion||'']);
 if(S.type==='5'){aoa.push([],['RELACIÓN DE EXPEDIENTES DERIVADOS'],['N.º','N.º de solicitud','Solicitante','Nombre del sector','Dirección','N.º de clientes']);L.rows.forEach((x,i)=>aoa.push([i+1,x.solicitudes,x.solicitante,x.sector,x.direccion||'',Number(x.clientes)||0]));aoa.push(['','','','','TOTAL',L.total]);}
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(aoa);ws['!cols']=[{wch:16},{wch:22},{wch:28},{wch:38},{wch:40},{wch:16}];XLSX.utils.book_append_sheet(wb,ws,'Carta');XLSX.writeFile(wb,'Carta_'+L.number+'.xlsx');
}

function render(){const el=modal(),mount=$('hdCartasMount');if(!mount)return;const mass=S.type==='5',list=filtered(),chosen=records().filter(r=>S.selected.includes(r.id)),total=chosen.reduce((a,r)=>a+(Number(r.clientes)||0),0);mount.innerHTML=`<style>.hd-cartas-header{background:#173f78!important;color:#fff!important}.hd-cartas-header h2,.hd-cartas-header small{color:#fff!important}.hd-cartas-paper{background:#fff;color:#243247;border:1px solid #d4deeb;border-radius:8px;padding:30px 32px;font:14px/1.55 Arial,sans-serif}.hd-cartas-number{text-align:center;font-weight:700;margin:0 0 22px}.hd-cartas-date{text-align:right}.hd-cartas-paper table{width:100%;border-collapse:collapse;font-size:11px}.hd-cartas-paper th,.hd-cartas-paper td{border:1px solid #9db4d0;padding:6px;text-align:left;vertical-align:top}.hd-cartas-paper th{background:#eaf1f8;color:#173f78}.hd-cartas-annex{text-align:center}.hd-cartas-photo-placeholder{min-height:100px;border:1px dashed #9db4d0;margin:8px 0 18px;padding:30px;color:#65758b}.hd-cartas-actions{display:flex;gap:10px;flex-wrap:wrap}</style><header class="hd-cartas-header"><div><h2 id="hdCartasTitle">EMISIÓN DE CARTAS</h2><small>AMPLIACIONES OM5 · GERENCIA COMERCIAL</small></div><button type="button" data-action="close" class="hd-cartas-close">× Cerrar</button></header><div class="hd-cartas-body">${S.loading?'<p class="hd-cartas-info">Consultando expedientes y catálogos...</p>':''}${S.error?'<p class="hd-cartas-error">'+esc(S.error)+'</p>':''}<label class="hd-cartas-label">1. Tipo de carta<select data-field="type">${TYPES.map(t=>`<option value="${t.id}" ${S.type===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}</select></label>${mass?`<section class="hd-cartas-mode"><label class="hd-cartas-label">2. Modalidad <span class="hd-cartas-chip">Catálogo dinámico · Menu A</span><select data-field="mode"><option value="">Seleccione una modalidad</option>${(S.data?.modalidades||[]).map(m=>`<option ${norm(S.mode)===norm(m)?'selected':''} value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label></section>`:''}<section class="hd-cartas-search"><h3>${mass?'3. Expedientes de la modalidad':'2. Búsqueda de expedientes'}</h3><div class="hd-cartas-search-grid"><input data-field="query" value="${esc(S.query)}" placeholder="Buscar por solicitante, sector o solicitud"><select data-field="field"><option value="todos" ${S.field==='todos'?'selected':''}>Todos los campos</option><option value="solicitud" ${S.field==='solicitud'?'selected':''}>Número de solicitud</option><option value="solicitante" ${S.field==='solicitante'?'selected':''}>Solicitante / nombre</option><option value="sector" ${S.field==='sector'?'selected':''}>Sector / dirección</option><option value="expediente" ${S.field==='expediente'?'selected':''}>Número de expediente</option></select><button data-action="search" class="hd-cartas-primary">Consultar</button></div><div class="hd-cartas-count">${mass&&!S.mode?'Seleccione una modalidad para continuar.':list.length+' expedientes encontrados'}</div>${mass&&S.mode?`<div class="hd-cartas-bulk"><span>Seleccionados: <b>${S.selected.length}</b> · Clientes: <b>${total}</b></span><div><button data-action="all" class="hd-cartas-primary" ${!list.some(eligible)?'disabled':''}>Seleccionar todos</button><button data-action="none" class="hd-cartas-secondary">Desmarcar todos</button></div></div>`:''}<div class="hd-cartas-list">${mass&&!S.mode?'<div class="hd-cartas-empty">Seleccione una modalidad para cargar sus expedientes.</div>':renderRows()}</div></section>${S.selected.length?`<section class="hd-cartas-summary"><b>Expedientes seleccionados: ${S.selected.length}</b>${mass?`<span>Modalidad: ${esc(S.mode)} · Total clientes: ${total}</span>`:''}</section>`:''}<section class="hd-cartas-actions"><button data-action="preview" class="hd-cartas-primary" ${!S.selected.length?'disabled':''}>Vista previa</button><button data-action="word" class="hd-cartas-export" ${!S.selected.length||S.exporting?'disabled':''}>Exportar Word (.docx)</button><button data-action="excel" class="hd-cartas-export" ${!S.selected.length?'disabled':''}>Exportar Excel (.xlsx)</button></section>${S.preview?renderPreview():''}<p class="hd-cartas-footnote">Las observaciones, direcciones, estados, modalidades, clientes y fotografías se recuperan del expediente. No se registra un historial de cartas.</p></div>`;}
function onInput(e){const f=e.target.dataset.field;if(f==='query'){S.query=e.target.value;const pos=e.target.selectionStart;render();const q=$('hdCartasMount')?.querySelector('[data-field="query"]');if(q){q.focus();q.setSelectionRange(pos,pos);}}}
function onChange(e){const f=e.target.dataset.field;if(f==='type'){S.type=e.target.value;S.mode='';S.selected=[];S.preview=false;S.number='';render();}else if(f==='mode'){S.mode=e.target.value;S.selected=[];S.preview=false;render();}else if(f==='field'){S.field=e.target.value;render();}else if(e.target.dataset.select){const id=e.target.dataset.select;if(e.target.checked){if(S.type!=='5')S.selected=[id];else if(!S.selected.includes(id))S.selected.push(id);}else S.selected=S.selected.filter(x=>x!==id);S.preview=false;render();}}
async function onClick(e){const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;if(a==='close')return close();if(a==='search'){S.preview=false;render();return;}if(a==='all'){S.selected=filtered().filter(eligible).map(r=>r.id);S.preview=false;render();return;}if(a==='none'){S.selected=[];S.preview=false;render();return;}if(a==='preview'){if((S.type==='1'||S.type==='2')&&S.selected.length!==1){window.alert('Seleccione un expediente para esta carta.');return;}if((S.type==='3'||S.type==='4')&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}S.preview=true;render();return;}if(a==='word'||a==='excel'){if(S.type!=='5'&&S.selected.length!==1){window.alert('Seleccione un expediente.');return;}if(S.type==='5'&&!S.mode){window.alert('Seleccione una modalidad.');return;}try{S.exporting=true;render();if(a==='word')await exportWord();else await exportExcel();}catch(err){window.alert(err.message||String(err));}finally{S.exporting=false;render();}}}
function sync(){bindLaunch();}
window.HDCartasOM5={open,close,sync};
function bindLaunch(){const btn=$('hdCartasTopButton');if(!btn)return;btn.type='button';btn.removeAttribute('aria-haspopup');btn.onclick=function(e){if(e){e.preventDefault();e.stopPropagation();}open();return false;};}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync);else sync();
})();
