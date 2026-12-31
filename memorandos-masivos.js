/* HIDRANDINA_VENTAS REV47 — Memorandos masivos OM5 GC → GT.
   Interfaz aislada: no reemplaza los formularios ni el renderizado existentes. */
(function(){'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const isGroup=v=>/^(?:paquete|ampliacion)(?![a-z])/.test(normalize(v));
const modeOf=r=>String(r.Modalidad||r.modalidad||'').trim();
const api=(action,data={})=>window.postGateway({action,...data},110000);
let memos=[],items=[],modalOpen=false,editId='',busy=false,pdfUrl=null,localPdfUrl=null,serverReady=false;
const role=()=>{try{const u=(typeof currentUser!=='undefined'?currentUser:window.currentUser);return String(u?.tipo||u?.rol||'').trim()}catch(_){return ''}};
const mayEdit=()=>!!window.HDMenu214?.write('memo'),mayDelete=()=>!!window.HDMenu214?.manage('memo');
// Revalidar los permisos al abrir el módulo: durante DOMContentLoaded la sesión puede no estar restaurada.
function syncReadOnly211(){
 const allowed=mayEdit(),modal=$('hdMemoModal');if(!modal)return;
 modal.classList.toggle('hd-memo-readonly211',!allowed);
 $('hdMemoReadOnly211').hidden=allowed;
 for(const id of ['hdMemoNumber','hdMemoDate','hdMemoSubject','hdMemoPdf','hdMemoCamera','hdMemoLocalOpen','hdMemoNew']){const el=$(id);if(el)el.disabled=!allowed;}
 const save=$('hdMemoSave');if(save)save.disabled=busy||!allowed;
 const heading=$('hdMemoSectionSelect');heading.textContent=allowed?'Seleccionar modalidad':'Consulta de expedientes';
 heading.nextElementSibling.textContent=allowed?'El memorando incluirá todos los expedientes del paquete o ampliación.':'Escoge la modalidad para consultar los expedientes y sus memorandos.';
 const hist=$('hdMemoSectionHistory');hist.previousElementSibling.textContent=allowed?'03':'02';
}
function syncNewButton(){const b=$('hdMemoNew');if(!b)return;const allowed=mayEdit();b.disabled=!allowed;b.title=allowed?'Preparar un memorando nuevo':'Tu perfil solo permite consultar memorandos';}

const aviso171=(m,t='info',d='')=>{if(typeof window.hdAviso171_==='function')window.hdAviso171_(m,t,d);else window.alert(m+(d?'\n'+d:''));};
function alertBox(message,type='info'){
 const el=$('hdMemoStatus');if(!el)return;el.textContent=message;el.dataset.kind=type;
}
function setBusy(value){busy=value;$('hdMemoModalidad').disabled=value;const b=$('hdMemoSave');if(b){b.disabled=value||!mayEdit();b.textContent=value?'Guardando memorando…':(editId?'Guardar cambios del memorando':'Grabar memorando para todo el grupo');}const d=$('hdMemoDelete');if(d)d.disabled=value||!mayEdit();}
// Presentación exclusiva de los botones autorizados del panel de memorandos.
function installMemoButtonStyle(){
 const style=document.createElement('style');
 style.textContent=`#hdMemoModal :is(#hdMemoRefresh,#hdMemoLocalOpen,#hdMemoSave,#hdMemoNew,#hdMemoExport,[data-memo-view],[data-memo-pdf],[data-memo-edit],[data-memo-remove]){background:#1555a8!important;color:#fff!important;border-color:#1555a8!important}
 #hdMemoModal .hd-memo-processing{opacity:1!important;cursor:wait!important}
 #hdMemoModal .hd-memo-processing::before{content:'';display:inline-block;width:12px;height:12px;border:2px solid #ffffff66;border-top-color:#fff;border-radius:50%;margin-right:7px;vertical-align:-2px;animation:hdMemoSpin .7s linear infinite}
 @keyframes hdMemoSpin{to{transform:rotate(360deg)}}`;
 $('hdMemoModal').appendChild(style);
}
function memoProcessing(button){
 if(!button)return ()=>{};
 const html=button.innerHTML,disabled=button.disabled;
 button.classList.add('hd-memo-processing');button.disabled=true;button.textContent='Procesando...';
 return ()=>{button.classList.remove('hd-memo-processing');button.innerHTML=html;button.disabled=disabled;};
}
async function memoButtonOperation(button,operation){
 if(button.disabled)return;
 const restore=memoProcessing(button);try{return await operation();}finally{restore();}
}
function currentData(){return window.Ampliaciones?.getData?.('OM5');}
function serverError(e){const m=String(e?.message||e||'');return /acci[oó]n de ampliaciones desconocida|unknown action/i.test(m)?'La gestión de memorandos no está disponible. Comuníquese con el administrador. Puede consultar las modalidades, pero no registrar memorandos.':m;}
function setServerReady(ready){serverReady=!!ready;const b=$('hdMemoSave');if(b){b.disabled=busy||!mayEdit();b.title=serverReady?'Registrar o modificar el memorando':'El servidor no confirmó el módulo de memorandos: pulsa para ver el motivo';}const e=$('hdMemoExport');if(e&&!e.classList.contains('hd-memo-processing'))e.disabled=false;}
function selectModalidad(){const s=$('hdMemoModalidad');return s?.value||'';}
function renderModalities(){
 const data=currentData();if(!data){alertBox('No hay expedientes OM5 cargados. Actualiza los datos de OM5.','error');return;}
 const old=normalize(selectModalidad()),groups=new Map();
 for(const r of data.registros||[]){
  const name=modeOf(r),key=normalize(name);
  if(isGroup(name)&&!groups.has(key))groups.set(key,name);
 }
 const list=[...groups.values()].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 $('hdMemoModalidad').innerHTML='<option value="">Selecciona una modalidad</option>'+list.map(m=>'<option value="'+esc(m)+'">'+esc(m)+'</option>').join('');
 $('hdMemoModalidad').value=groups.get(old)||'';
 if(old&&!groups.has(old))resetForm();
}
function renderItems(){
 syncReadOnly211();
 const mod=selectModalidad(),data=currentData();
 items=isGroup(mod)&&data?data.registros.filter(r=>normalize(modeOf(r))===normalize(mod)):[];
 const counts=new Map();
 for(const m of memos){
  for(const id of new Set(m.expedientes.map(e=>String(e.id))))counts.set(id,(counts.get(id)||0)+1);
 }
 let full=0;
 $('hdMemoTotal').textContent=items.length+' expedientes de la modalidad';
 $('hdMemoItems').innerHTML=items.map((r,i)=>{
  const n=counts.get(String(r.__HD_ID))||(String(r.MemoEnvioGTmasivo||'').trim()?1:0);
  if(n>=4)full++;
  return '<tr><td>'+esc(i+1)+'</td><td>'+esc(r.Solicitante||'')+'</td><td>'+esc(r.NombreSector||'')+'</td><td>'+n+' / 4</td><td>'+esc(r.MemoEnvioGTmasivo||'')+'</td></tr>';
 }).join('')||'<tr><td colspan="5">Seleccione un paquete o una ampliación para consultar sus expedientes.</td></tr>';
 const editing=memos.find(m=>m.id===editId);
 $('hdMemoPicked').textContent=editing?editing.expedientes.length+' en el memorando':items.length+' de '+items.length+' incluidos';
 $('hdMemoGroupWarning').textContent=full&&!editing?'No se puede registrar otro memorando para el grupo. '+full+(full===1?' expediente tiene':' expedientes tienen')+' cuatro memorandos vigentes.':'';
}
function renderMemos(){
 const mod=selectModalidad(),matched=memos.filter(m=>normalize(m.modalidad)===normalize(mod));
 $('hdMemoHistory').innerHTML=matched.map(m=>'<tr><td>'+esc(m.numero)+'</td><td>'+esc(m.fecha)+'</td><td>'+m.expedientes.length+'</td><td>'+esc(m.asunto)+'</td><td class="hd-memo-actions"><button data-memo-view="'+esc(m.id)+'">Consultar</button>'+(m.archivo?'<button data-memo-pdf="'+esc(m.id)+'">Ver archivo</button>':'')+(mayEdit()?'<button data-memo-edit="'+esc(m.id)+'">Editar</button>':'')+(mayDelete()?'<button data-memo-remove="'+esc(m.id)+'">Eliminar</button>':'')+'</td></tr>').join('')||'<tr><td colspan="5">Esta modalidad aún no tiene memorandos registrados.</td></tr>';
 $('hdMemoHistory').querySelectorAll('[data-memo-view]').forEach(b=>b.addEventListener('click',()=>viewMemo(b.dataset.memoView)));
 $('hdMemoHistory').querySelectorAll('[data-memo-pdf]').forEach(b=>b.addEventListener('click',()=>memoButtonOperation(b,()=>showPdf(b.dataset.memoPdf))));
 $('hdMemoHistory').querySelectorAll('[data-memo-edit]').forEach(b=>b.addEventListener('click',()=>editMemo(b.dataset.memoEdit)));
 $('hdMemoHistory').querySelectorAll('[data-memo-remove]').forEach(b=>b.addEventListener('click',()=>removeMemo(b.dataset.memoRemove,b)));
 $('hdMemoCount').textContent=matched.length+' memorandos de esta modalidad';
}
function resetForm(){closeLocalPdf();$('hdMemoCamera').value='';editId='';$('hdMemoNumber').value='';$('hdMemoDate').value=(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})();$('hdMemoSubject').value='';$('hdMemoPdf').value='';if(!$('hdMemoSave').classList.contains('hd-memo-processing'))$('hdMemoSave').textContent='Grabar memorando para todo el grupo';$('hdMemoEditNote').textContent='Selecciona un paquete o una ampliación y completa los datos.';}
async function load(){const result=await api('amplMemoRead');if(!Array.isArray(result.memorandos))throw Error('Respuesta de memorandos incompleta.');memos=result.memorandos;setServerReady(true);}
async function reload(){
 if(busy)return;
 alertBox('Actualizando expedientes y memorandos…');
 try{
   await window.Ampliaciones.refresh('OM5');
   renderModalities();renderItems();renderMemos();
 }catch(e){alertBox('No se pudieron actualizar los expedientes OM5: '+e.message,'error');}
 try{
   await load();renderItems();renderMemos();
   alertBox('Expedientes y memorandos actualizados correctamente.','success');
 }catch(e){setServerReady(false);alertBox('Los expedientes OM5 pueden consultarse, pero no se recuperó el historial. '+serverError(e),'error');}
}
async function open(){
 syncReadOnly211();syncNewButton();
 if(modalOpen)return;
 $('hdMemoModal').hidden=false;modalOpen=true;resetForm();memos=[];setServerReady(false);
 alertBox('Cargando las modalidades de OM5…');
 // La lista de modalidades NO depende del historial ni de la acción amplMemoRead.
 try{
   if(!currentData())await window.Ampliaciones.refresh('OM5');
   if(!currentData())throw Error('No fue posible cargar la base OM5.');
   renderModalities();renderItems();renderMemos();
 }catch(e){alertBox('No se pudieron cargar expedientes OM5: '+e.message,'error');return;}
 alertBox('Modalidades disponibles. Consultando historial de memorandos…');
 try{
   await load();renderItems();renderMemos();
   alertBox(mayEdit()?'Selecciona un paquete o una ampliación. Se incluirán todos sus expedientes.':'Selecciona una modalidad para consultar los expedientes y memorandos registrados.','success');
 }catch(e){setServerReady(false);alertBox('Las modalidades ya están disponibles, pero no se puede consultar ni guardar el historial: '+serverError(e),'error');}
}
function close(){if(busy){alertBox('El memorando se está guardando. Espera la confirmación antes de cerrar.','info');return;}modalOpen=false;$('hdMemoModal').hidden=true;closePdf();closeLocalPdf();}
function viewMemo(id){const m=memos.find(m=>m.id===id);if(!m)return;alertBox('Memorando '+m.numero+' · '+m.fecha+' · '+m.expedientes.length+' expedientes. Ítems: '+m.expedientes.map((x,i)=>{const r=currentData()?.registros?.find(r=>String(r.__HD_ID)===String(x.id));return (i+1)+'. '+(r?.NombreSector||r?.Solicitante||'Expediente asociado');}).join('; ')+(m.asunto?' · '+m.asunto:''),'info');}
function pickedAttachment(){return $('hdMemoCamera')?.files?.[0]||$('hdMemoPdf')?.files?.[0]||null;}
function checkAttachment(f){if(!f)return;const ok=/\.(pdf|jpe?g|jfif|png|webp)$/i.test(f.name);if(!f.size)throw Error('El archivo seleccionado está vacío.');if(f.size>10*1024*1024)throw Error('El archivo supera el tamaño máximo permitido de 10 MB.');if(!ok)throw Error('Solo PDF, JPG, JPEG, JFIF, PNG o WEBP.');}
function hdMemoFechaInput(fecha){
 if(!fecha)return '';
 const t=String(fecha).trim();
 if(/^\d{4}-\d{2}-\d{2}$/.test(t))return t;
 const es=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 if(es)return es[3]+'-'+es[2].padStart(2,'0')+'-'+es[1].padStart(2,'0');
 const d=new Date(t);
 if(Number.isNaN(d.getTime()))return '';
 // Solo compatibilidad con respuestas antiguas. REV49 normaliza desde Apps Script.
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
 const byType=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return byType.year+'-'+byType.month+'-'+byType.day;
}
function editMemo(id){const m=memos.find(m=>m.id===id);if(!m||busy||!mayEdit())return;
 editId=id;renderItems();renderMemos();$('hdMemoNumber').value=m.numero;$('hdMemoDate').value=hdMemoFechaInput(m.fecha);$('hdMemoSubject').value=m.asunto;$('hdMemoPdf').value='';$('hdMemoCamera').value='';$('hdMemoSave').textContent='Guardar cambios del memorando';$('hdMemoEditNote').textContent='Editando memorando existente. Su relación con los expedientes no se modifica.';alertBox('Editando '+m.numero+'. Se conservarán los expedientes asociados originalmente.');
}
async function uploadAttachment(id,file){
 if(!file)return null;checkAttachment(file);
 const base64=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onerror=()=>reject(Error('No se pudo leer el archivo.'));fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.readAsDataURL(file);});
 return await api('amplMemoPdf',{operacion:'subir',memoId:id,nombre:file.name,base64});
}
async function save(){if(busy){alertBox('Ya se está procesando el memorando. Evita enviarlo dos veces.','info');return;}if(!mayEdit()){alertBox('No se puede registrar: tu sesión no tiene permisos de edición OM5. Rol detectado: '+(role()||'sin identificar')+'. Si eres Administrador, cierra sesión e ingresa nuevamente.','error');return;}if(!serverReady){alertBox('No se puede guardar: la conexión actual no confirmó las operaciones de memorandos. Pulsa Actualizar datos. Si sigue igual, publica la Revisión 45 de Codigo.gs sobre tu implementación actual.','error');return;}
 const numero=$('hdMemoNumber').value.trim(),fecha=$('hdMemoDate').value,asunto=$('hdMemoSubject').value.trim(),file=pickedAttachment();
 if(!selectModalidad()||!numero||!fecha){alertBox('Selecciona modalidad, número y fecha del memorando.','error');return;}
 const modalidad=selectModalidad(),memoId=editId;
 const ids=editId?[]:items.map(r=>String(r.__HD_ID||''));
 if(!isGroup(modalidad)||(!editId&&(!ids.length||ids.includes('')||new Set(ids).size!==ids.length||ids.length>1000))){
  alertBox('No se pudo validar el grupo completo. Actualiza los datos y revisa la modalidad.','error');return;
 }
 const warning=$('hdMemoGroupWarning').textContent;
 if(!editId&&warning){alertBox(warning,'error');return;}
 if(file){try{checkAttachment(file);}catch(e){alertBox(e.message+' No se ha registrado el memorando.','error');return;}}
 const cantidadSeleccionada=ids.length,esEdicion=!!memoId;
 if(!await hdConfirm172_(esEdicion?'¿Confirma que desea guardar los cambios del memorando?':'¿Confirma el registro del memorando en todos los expedientes de '+modalidad+' ('+ids.length+' en total)?'))return;
 if(busy||memoId!==editId||selectModalidad()!==modalidad)return;
 setBusy(true);const restore=memoProcessing($('hdMemoSave'));let registered=false;
 try{const payload={operacion:esEdicion?'editar':'agregar',memoId,modalidad,numero,fecha,asunto,expedientes:JSON.stringify(ids)};
  alertBox('Guardando memorando…');const result=await api('amplMemoWrite',payload);registered=true;
  if(file){alertBox('Memorando guardado. Adjuntando archivo…');await uploadAttachment(result.memoId,file);}
  // Recargar expedientes para reflejar el último memo y la nueva versión.
  await Promise.all([window.Ampliaciones.refresh('OM5'),load()]);resetForm();renderModalities();renderItems();renderMemos();
  alertBox((esEdicion?'Cambios del memorando guardados correctamente.':'Memorando grabado correctamente en '+cantidadSeleccionada+' expedientes.')+(file?' Archivo adjunto guardado correctamente.':''),'success');aviso171(esEdicion?'Memorando masivo actualizado satisfactoriamente.':'Memorando masivo registrado satisfactoriamente.','success',(esEdicion?'':cantidadSeleccionada+' expedientes. ')+(file?'Archivo adjunto guardado.':''));
 }catch(e){alertBox((registered?'El memorando se guardó, pero quedó pendiente el archivo adjunto o la actualización visual. No vuelvas a registrarlo sin consultar el historial. ':'No se pudo guardar. ')+e.message,'error');aviso171(registered?'Memorando guardado con incidencias.':'No se pudo confirmar el guardado del memorando.',registered?'warning':e.respuestaServidor?'error':'uncertain',e.message+' Verifica el historial antes de repetir.');}
 finally{restore();setBusy(false);}
}
async function removeMemo(id,button){if(busy||!mayDelete()||!serverReady)return;const m=memos.find(x=>x.id===id);if(!m)return;
 if(!await hdConfirm172_('¿Confirma que desea eliminar el memorando '+m.numero+' de '+m.expedientes.length+' expedientes?'))return;
 setBusy(true);const restore=memoProcessing(button);try{await api('amplMemoWrite',{operacion:'eliminar',memoId:id,confirmar:'ELIMINAR_MEMORANDO'});
 await Promise.all([window.Ampliaciones.refresh('OM5'),load()]);if(editId===id)resetForm();renderModalities();renderItems();renderMemos();alertBox('Memorando eliminado correctamente.','success');aviso171('Memorando masivo eliminado satisfactoriamente.','success');
 }catch(e){alertBox('No se pudo eliminar el memorando: '+e.message,'error');aviso171('No se pudo confirmar la eliminación del memorando.',e.respuestaServidor?'error':'uncertain',e.message);}finally{restore();setBusy(false);}
}
// REV51: un único Excel profesional de la tabla visible "Historial de memorandos".
// No se crean reportes ni selectores adicionales. Se utiliza el exportador
// institucional existente (Tahoma 11, encabezados azules, bordes y pie de reporte).
function memoReportDate(value){
 const normalized=hdMemoFechaInput(value);
 return normalized?normalized.split('-').reverse().join('/'):String(value||'');
}
async function exportExcel(){
 if(busy){alertBox('Ya se está procesando otra operación.','info');return;}
 const button=$('hdMemoExport');
 let restore=()=>{};
 try{
  if(typeof hdExcelDescargar_!=='function')throw Error('No se cargó el exportador institucional de Excel.');
  if(!serverReady)throw Error('No se recuperó el historial. Pulsa Actualizar datos.');
  const modalidad=selectModalidad();
  if(!modalidad)throw Error('Selecciona una modalidad para descargar su historial.');
  const registros=memos.filter(m=>normalize(m.modalidad)===normalize(modalidad));
  if(!registros.length){alertBox('Esta modalidad todavía no tiene memorandos registrados.','info');return;}
  // Corresponde a la tabla en pantalla: Memorando, Fecha, Expedientes y Asunto.
  // La columna Acciones contiene botones; no es información exportable.
  const encabezados=['Memorando','Fecha','Expedientes','Asunto'];
  const filas=registros.map(m=>[
   m.numero||'',memoReportDate(m.fecha),Array.isArray(m.expedientes)?m.expedientes.length:0,m.asunto||''
  ]);
  restore=memoProcessing(button);
  alertBox('Preparando el historial de memorandos en Excel…');
  const safe=modalidad.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]/gi,'_').slice(0,40);
  await hdExcelDescargar_(
   'Historial de memorandos masivos GC a GT — '+modalidad,
   'Ampliaciones OM5 / '+modalidad,
   encabezados,filas,
   'Historial_Memorandos_OM5_'+safe+'_'+new Date().toISOString().slice(0,10)+'.xlsx'
  );
  alertBox('');
 }catch(e){alertBox('No se pudo descargar el Excel: '+String(e?.message||e),'error');aviso171('No se pudo generar el Excel.','error',e?.message||e);}
 finally{restore();}
}
function closeLocalPdf(){
 const el=$('hdMemoLocalPreview');if(el)el.hidden=true;
 const im=$('hdMemoLocalImage');if(im){im.hidden=true;im.removeAttribute('src');}
 const frame=$('hdMemoLocalFrame');if(frame){frame.hidden=false;frame.src='about:blank';}
 if(localPdfUrl){URL.revokeObjectURL(localPdfUrl);localPdfUrl=null;}
}
function previewLocalPdf(){
 if(!mayEdit())return;
 const file=pickedAttachment();if(!file){alertBox('Selecciona un PDF, una imagen o toma una foto primero.','error');return;}
 try{checkAttachment(file);}catch(e){alertBox(e.message,'error');return;}
 closeLocalPdf();localPdfUrl=URL.createObjectURL(file);
 const isImg=/\.(jpe?g|jfif|png|webp)$/i.test(file.name);
 $('hdMemoLocalFrame').hidden=isImg;$('hdMemoLocalImage').hidden=!isImg;
 if(isImg)$('hdMemoLocalImage').src=localPdfUrl;else $('hdMemoLocalFrame').src=localPdfUrl;
 $('hdMemoLocalPreview').hidden=false;
 $('hdMemoLocalDownload').href=localPdfUrl;$('hdMemoLocalDownload').download=file.name;
 alertBox('Vista previa local preparada. El archivo aún no ha sido guardado.','success');
 $('hdMemoLocalPreview').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function closePdf(){const im=$('hdMemoServerImage');if(im){im.hidden=true;im.removeAttribute('src');}const frame=$('hdMemoPdfFrame');if(frame){frame.hidden=false;frame.src='about:blank';}if(pdfUrl){URL.revokeObjectURL(pdfUrl);pdfUrl=null;}$('hdMemoPdfPreview').hidden=true;}
async function showPdf(id){const session=window.hidraSessionToken;try{
 alertBox('Recuperando archivo…');const first=await api('amplMemoPdf',{operacion:'ver',memoId:id,parte:0});if(!first.base64||!Number.isInteger(Number(first.total))||first.total>40)throw Error('Archivo demasiado grande o respuesta incompleta.');
 const chunks=new Array(Number(first.total));function decode(p,i){const raw=atob(p.base64),out=new Uint8Array(raw.length);for(let j=0;j<raw.length;j++)out[j]=raw.charCodeAt(j);chunks[i]=out;}
 decode(first,0);let cursor=1;await Promise.all(Array.from({length:Math.min(3,chunks.length-1)},async()=>{while(cursor<chunks.length){let i=cursor++;decode(await api('amplMemoPdf',{operacion:'ver',memoId:id,parte:i}),i);}}));
 closePdf();const mime=String(first.mime||'application/pdf');pdfUrl=URL.createObjectURL(new Blob(chunks,{type:mime}));const isImg=/^image\//.test(mime);$('hdMemoPdfFrame').hidden=isImg;$('hdMemoServerImage').hidden=!isImg;if(isImg)$('hdMemoServerImage').src=pdfUrl;else $('hdMemoPdfFrame').src=pdfUrl;$('hdMemoPdfDownload').href=pdfUrl;$('hdMemoPdfDownload').download=first.nombre||'memorando.pdf';$('hdMemoPdfPreview').hidden=false;alertBox('Archivo disponible para consulta o descarga.','success');
 }catch(e){
  if(!modalOpen||session!==window.hidraSessionToken)return;
  if(window.HDMensajes?.avisoAdjunto?.(e)){closePdf();alertBox('');return;}
  alertBox('No se pudo abrir el archivo: '+e.message,'error');
 }}
// Solo mostrar la opción de cámara en teléfonos. No basta con un ancho de pantalla
// pequeño: una ventana estrecha de PC no debe revelar el control.
function configureMobileCamera(){
 const container=$('hdMemoCameraBox');if(!container)return;
 const ua=String(navigator.userAgent||'');
 const isMobile=Boolean(navigator.userAgentData?.mobile)||/iPhone|iPod|Windows Phone|Android[^)]*Mobile|Android.*Mobile|Mobile.*Android/i.test(ua);
 container.hidden=!isMobile;
 container.style.display=isMobile?'block':'none';
 if(!isMobile&&$('hdMemoCamera'))$('hdMemoCamera').value='';
 const help=$('hdMemoFileHelp');
 if(help)help.textContent=isMobile
  ?'Puedes adjuntar un PDF, elegir una imagen o tomar una fotografía. Solo se adjunta un archivo por memorando.'
  :'Puedes adjuntar un PDF o elegir una imagen. Solo se adjunta un archivo por memorando.';
}
function init(){
 const btn=$('hdMemoLaunch');if(!btn)return;
 installMemoButtonStyle();
 configureMobileCamera();
 // Distribucion local del adjunto: conservar los mismos controles y eventos.
 const fileInput=$('hdMemoPdf'), fileEye=$('hdMemoLocalOpen');
 if(fileInput&&fileEye&&fileInput.parentElement){
  const fileRow=document.createElement('span');
  fileRow.style.cssText='display:flex;align-items:center;gap:6px;width:100%;min-width:0';
  fileInput.parentElement.insertBefore(fileRow,fileInput);
  fileRow.appendChild(fileInput);
  fileRow.appendChild(fileEye);
  fileInput.style.flex='1 1 0';
  fileInput.style.minWidth='0';
  fileEye.style.flex='0 0 auto';
  fileEye.style.margin='0';
 }
 btn.addEventListener('click',()=>{if(!window.hdPuedeModulo_?.('OM5')){alertBox('No tienes permiso para acceder a OM5.','error');return;}open();});$('hdMemoClose').addEventListener('click',close);$('hdMemoRefresh').addEventListener('click',()=>memoButtonOperation($('hdMemoRefresh'),reload));
 $('hdMemoModalidad').addEventListener('change',()=>{resetForm();renderItems();renderMemos();});
 $('hdMemoExport').addEventListener('click',exportExcel);$('hdMemoSave').addEventListener('click',()=>{save().catch(e=>alertBox('Error al registrar: '+String(e?.message||e),'error'));});$('hdMemoLocalOpen').addEventListener('click',previewLocalPdf);$('hdMemoLocalClose').addEventListener('click',closeLocalPdf);$('hdMemoPdf').addEventListener('change',()=>{closeLocalPdf();$('hdMemoCamera').value='';const f=pickedAttachment();if(f)alertBox('Archivo seleccionado: '+f.name+'. Puedes revisar su vista previa.','info');});$('hdMemoCamera').addEventListener('change',()=>{closeLocalPdf();$('hdMemoPdf').value='';const f=pickedAttachment();if(f)alertBox('Fotografía seleccionada: '+f.name+'. Puedes revisar su vista previa.','info');});$('hdMemoNew').addEventListener('click',()=>{if(busy)return;syncNewButton();if(!mayEdit()){alertBox('Tu perfil no tiene permiso para crear memorandos.','error');return;}resetForm();renderItems();alertBox('Formulario listo para grabar un memorando nuevo. Se incluirá todo el grupo de la modalidad elegida.','info');});$('hdMemoPdfClose').addEventListener('click',closePdf);
 syncReadOnly211();syncNewButton();
}
// El botón se construye en un manejador DOMContentLoaded posterior a este script.
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0));else setTimeout(init,0);
window.HDMemoMasivos={open,close,reload};
})();
