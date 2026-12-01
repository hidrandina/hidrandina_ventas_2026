/* HIDRANDINA_VENTAS — HD_CampoOM5. Captura móvil y cola offline aislada. */
(function(){'use strict';
const DB='hidrandina-campo-om5',STORE='cola',VERSION=1;
const active=new Map(),knownVersion=new Map(),meta=new Map(),pendingUpload=new Map(),activeRecord=new Map();
let syncing=false, capturing=false;
const mobile=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const token=()=>window.hidraSessionToken||'';
const allowed=()=>!!token()&&!!window.HDInspecciones?.allowed?.();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function db(){return new Promise((resolve,reject)=>{const q=indexedDB.open(DB,VERSION);q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
async function put(item){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put(item);tx.oncomplete=()=>{d.close();resolve();};tx.onerror=()=>{d.close();reject(tx.error);};});}
async function getAll(){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readonly'),q=tx.objectStore(STORE).getAll();q.onsuccess=()=>{d.close();resolve(q.result||[]);};q.onerror=()=>{d.close();reject(q.error);};});}
async function del(id){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=()=>{d.close();resolve();};tx.onerror=()=>{d.close();reject(tx.error);};});}
async function count(){return (await getAll()).length;}
function rootForm(){return $('.hdi168-work', $('#hdiOpsBody')||document);}
function recordId(form){return $('.hdi162-checklist[data-record]',form)?.dataset.record||'';}
function snapshot(form){
 const id=recordId(form);if(!id)throw Error('No se identificó la inspección abierta.');
 const checklist={};
 $$('.hdi-requirement',form).forEach(row=>{const inp=$('[data-hdi-check]',row);if(!inp)return;const req=inp.dataset.hdiCheck,chosen=$$('[data-hdi-check="'+CSS.escape(req)+'"]:checked',row)[0];checklist[req]={resultado:chosen?.value||'',observacion:$('[data-hdi-note="'+CSS.escape(req)+'"]',row)?.value||''};});
 const metrado={};$$('[data-hdi-meter]',form).forEach(el=>metrado[el.dataset.hdiMeter]=el.value);
 const values=Object.values(checklist),complete=values.length>0&&values.every(x=>x.resultado==='Conforme');
 const version=knownVersion.get(id);if(version==null||!Number.isInteger(Number(version)))throw Error('Abre la inspección con conexión al menos una vez para registrar su versión antes de trabajar sin señal.');
 const payload={id,version:Number(version),checklist,modoCampo:true,campoMeta:metaFor(id,false)};
 if(complete){payload.metrado=metrado;payload.fechaInspeccion=$('#hdiInspectionDate',form)?.value||'';payload.observacionTecnica=$('#hdiTechnicalNote',form)?.value||'';}
 return {id,version:Number(version),payload,complete,form};
}
function selectedFile(form){return $('#hdiEvidenceCamera',form)?.files?.[0]||$('#hdiEvidenceFile',form)?.files?.[0]||null;}
function selectedReq(form){return $('#hdiAttachmentReq',form)?.value||'';}
async function gps(){if(!navigator.geolocation)return null;return new Promise(resolve=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy}),()=>resolve(null),{enableHighAccuracy:true,timeout:7000,maximumAge:60000}));}
function metaFor(id,closing){const m=meta.get(String(id))||{};if(closing&&!m.cierre)m.cierre={at:new Date().toISOString(),gps:null};return {inicio:m.inicio||null,cierre:m.cierre||null};}
function prepareRecord(r,editable){if(!mobile()||!editable||!r)return;const id=String(r.id);knownVersion.set(id,Number(r.version));activeRecord.set(id,r);if(!active.has(id)){active.set(id,true);const m={inicio:{at:new Date().toISOString(),gps:null},cierre:null};meta.set(id,m);gps().then(point=>{m.inicio.gps=point;});}}
function isActiveFor(id){return mobile()&&active.get(String(id))===true;}
function evidenceComplete(r){const files=(r?.adjuntos||[]).filter(a=>/^image\/(jpeg|png|webp|gif)$/i.test(String(a.mime||'')));return (r?.checklist||[]).every(c=>files.some(a=>String(a.requisito)===String(c.id)));}
function uploadMetaFor(id,file,req){let key=String(id)+'|'+String(req)+'|'+String(file?.name)+'|'+String(file?.size)+'|'+String(file?.lastModified);let item=pendingUpload.get(key);if(!item){item={clientUploadId:crypto.randomUUID(),capturadaEn:new Date().toISOString(),gps:null};pendingUpload.set(key,item);gps().then(g=>{item.gps=g;});}return item;}
function applyGate(form){if(!form)return;const id=recordId(form),record=activeRecord.get(id);if(!isActiveFor(id)||!record)return;const ok=evidenceComplete(record);form.classList.add('hdcampo-active');setStatus(form,ok?'Evidencias completas. El checklist determina el acceso a metrados.':'Metrado bloqueado: faltan fotografías de requisitos.',ok?'ok':'warning');}
async function refreshRecord(id){try{const r=await window.postGateway({action:'amplInspRead'},120000),a=r?.asignaciones?.find(x=>String(x.id)===String(id));if(a){activeRecord.set(String(id),a);knownVersion.set(String(id),Number(a.version));const f=rootForm();if(f&&recordId(f)===String(id))applyGate(f);}}catch(e){}}
function serverMutationConfirmed(action,d,r){const id=String(d?.id||'');if(id&&Number.isFinite(Number(r?.version)))knownVersion.set(id,Number(r.version));if(action==='amplInspUpload'){for(const [k,v] of pendingUpload)if(k.startsWith(id+'|'))pendingUpload.delete(k);}if(id)refreshRecord(id); }
function setStatus(form,text,state='info'){const el=$('.hdcampo-status',form);if(el){if(el.textContent!==text)el.textContent=text;if(el.dataset.state!==state)el.dataset.state=state;}}
async function attachPanel(form){const id=recordId(form);if(!id||$('.hdcampo-panel',form))return;
 if(!mobile()||!isActiveFor(id)||!$('[data-hdi-act="save"]:not(:disabled)',form))return;
 const panel=document.createElement('section');panel.className='hdcampo-panel';panel.innerHTML='<div><h4><i class="fa-solid fa-location-dot"></i> Inspección en campo</h4><div class="hdcampo-status" aria-live="polite"></div></div><div class="hdcampo-actions"><button type="button" class="hdcampo-btn" data-hdcampo="save-offline">Guardar en el celular</button><button type="button" class="hdcampo-btn" data-hdcampo="sync">Sincronizar pendientes</button></div>';
 const info=$('.hdi-info',form);if(info)info.insertAdjacentElement('afterend',panel);else form.prepend(panel);
 const isOn=true;
 addCaptureButtons(form);if(isOn)applyGate(form);
 const legacy=$('#hdiAttachmentReq',form)?.closest('.hdi168-sub');if(legacy){legacy.hidden=true;legacy.style.display='none';}
 const n=await count().catch(()=>0);if(n)setStatus(form,n+' inspección(es) pendiente(s) de sincronización.','warning');
}
function addCaptureButtons(form){
 $$('.hdi-requirement',form).forEach(row=>{if($('.hdcampo-req-photo',row))return;const inp=$('[data-hdi-check]',row);if(!inp)return;const req=inp.dataset.hdiCheck,wrap=document.createElement('div');wrap.className='hdcampo-req-photo';wrap.innerHTML='<button type="button" data-hdcampo-capture="'+esc(req)+'"><i class="fa-solid fa-camera"></i> Tomar foto de este requisito</button><button type="button" data-hdcampo-gallery="'+esc(req)+'">Elegir foto (contingencia)</button><span class="hdcampo-evidence" data-hdcampo-evidence="'+esc(req)+'"></span>';row.appendChild(wrap);});
}
async function readBlobBase64(blob){return new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.onerror=()=>reject(Error('No se pudo leer la fotografía.'));fr.readAsDataURL(blob);});}
async function queueCurrent(withFile=false,submit=false,deferSync=false){const form=rootForm();if(!form)throw Error('Abre primero una inspección.');const snap=snapshot(form),id=snap.id;let item=(await getAll()).find(x=>x.id===id);if(item&&item.baseVersion!==snap.version&&!Number.isInteger(item.syncVersion))throw Error('La versión local no coincide. Sincroniza o actualiza la inspección antes de continuar.');item=item||{id,baseVersion:snap.version,syncVersion:null,payload:snap.payload,files:[],submitRequested:false,updatedAt:new Date().toISOString()};item.payload=snap.payload;item.updatedAt=new Date().toISOString();item.submitRequested=item.submitRequested||submit;
 if(withFile){const file=selectedFile(form),req=selectedReq(form);if(!file)throw Error('Selecciona o toma una fotografía antes de guardar.');if(!req)throw Error('Selecciona el requisito al que pertenece la fotografía.');if(!/^image\/(jpeg|png|webp|gif)$/i.test(file.type))throw Error('En modo campo se requiere una fotografía JPG, PNG, WEBP o GIF.');if(file.size>10*1024*1024)throw Error('La fotografía supera 10 MB.');const metaItem=uploadMetaFor(id,file,req);if(!item.files.some(x=>x.clientUploadId===metaItem.clientUploadId))item.files.push({clientUploadId:metaItem.clientUploadId,requisito:req,name:file.name,type:file.type,blob:file,capturadaEn:metaItem.capturadaEn,gps:metaItem.gps});}
 await put(item);const n=await count();setStatus(form,'Guardado en este dispositivo · '+n+' pendiente(s) de sincronización.','ok');const cam=$('#hdiEvidenceCamera',form),fi=$('#hdiEvidenceFile',form);if(withFile){if(cam)cam.value='';if(fi)fi.value='';}if(navigator.onLine&&!deferSync)syncAll().catch(e=>setStatus(form,'Guardado localmente. Sincronización pendiente: '+e.message,'warning'));
}
async function syncAll(){if(syncing||capturing||!navigator.onLine||!allowed())return;syncing=true;const form=rootForm();try{const queue=await getAll();for(const item of queue){const latest=await window.postGateway({action:'amplInspRead'},120000);if(!latest?.success)throw Error(latest?.message||'No se pudo validar la inspección.');const current=latest.asignaciones.find(x=>String(x.id)===String(item.id));if(!current)throw Error('La inspección '+item.id+' ya no está disponible.');const expected=item.syncVersion==null?item.baseVersion:item.syncVersion;if(Number(current.version)!==Number(expected)){const same=Object.entries(item.payload.checklist||{}).every(([req,v])=>{const live=(current.checklist||[]).find(c=>String(c.id)===String(req));return !!live&&String(live.resultado||'')===String(v.resultado||'')&&String(live.observacion||'')===String(v.observacion||'');});if(same){item.syncVersion=Number(current.version);await put(item);}else{setStatus(form,'Conflicto de versión en '+item.id+'. No se sobrescribieron datos; actualiza y revisa con supervisión.','error');continue;}}
 const p0={id:item.id,version:Number(current.version),checklist:item.payload.checklist,modoCampo:true,campoMeta:item.payload.campoMeta};
 const saved=await window.postGateway({action:'amplInspSave',datos:JSON.stringify(p0)},120000);if(!saved?.success)throw Error(saved?.message||'No se pudo guardar el checklist pendiente.');item.syncVersion=Number(saved.version);await put(item);
 for(const f of item.files.slice()){
  const b64=await readBlobBase64(f.blob);const d={id:item.id,version:item.syncVersion,requisito:f.requisito};
  const up=await window.postGateway({action:'amplInspUpload',datos:JSON.stringify(d),nombre:f.name,base64:b64,clientUploadId:f.clientUploadId,capturadaEn:f.capturadaEn,gps:JSON.stringify(f.gps||null)},120000);
  if(!up?.success)throw Error(up?.message||'No se pudo sincronizar una fotografía.');item.syncVersion=Number(up.version||item.syncVersion);item.files=item.files.filter(x=>x.clientUploadId!==f.clientUploadId);await put(item);
 }
 const vals=Object.values(item.payload.checklist||{}),complete=vals.length>0&&vals.every(x=>x.resultado==='Conforme');
 if(item.submitRequested){if(!complete)throw Error('El envío queda pendiente: hay requisitos sin conformidad.');const final={...item.payload,id:item.id,version:item.syncVersion,modoCampo:true,campoMeta:item.payload.campoMeta};const res=await window.postGateway({action:'amplInspSubmit',datos:JSON.stringify(final)},120000);if(!res?.success)throw Error(res?.message||'No se pudo presentar la inspección.');}
 else if(complete&&item.payload.metrado&&Object.keys(item.payload.metrado).length){const final={...item.payload,id:item.id,version:item.syncVersion,modoCampo:true,campoMeta:item.payload.campoMeta};const res=await window.postGateway({action:'amplInspSave',datos:JSON.stringify(final)},120000);if(!res?.success)throw Error(res?.message||'No se pudo guardar el metrado.');}
 await refreshRecord(item.id);await del(item.id);
 }
 const left=await count();if(form)setStatus(form,left?'Quedan '+left+' pendientes de sincronización.':'Todo el trabajo de campo está sincronizado.','ok');
 if(!left){window.HDInspecciones?.reset?.();await window.HDInspecciones?.enter?.('ops');}
 }finally{syncing=false;}}
async function updateEvidenceLabels(form){const id=recordId(form),record=activeRecord.get(id);const item=(await getAll().catch(()=>[])).find(x=>x.id===id);$$('[data-hdcampo-evidence]',form).forEach(el=>{const req=el.dataset.hdcampoEvidence;const saved=(record?.adjuntos||[]).some(a=>String(a.requisito)===req&&/^image\//i.test(String(a.mime||'')));const queued=(item?.files||[]).some(a=>String(a.requisito)===req);el.textContent=queued?'Foto guardada en celular · pendiente de sincronizar':saved?'Evidencia registrada':'Foto requerida';});}
function enhance(){if(!mobile())return;const form=rootForm();if(!form)return;const id=recordId(form);if(!id)return;attachPanel(form).then(()=>updateEvidenceLabels(form)).catch(()=>{});}
function bind(){if(!mobile())return;
 document.addEventListener('click',async e=>{
  const cap=e.target.closest('[data-hdcampo-capture],[data-hdcampo-gallery]');if(cap){const form=cap.closest('.hdi168-work'),req=cap.dataset.hdcampoCapture||cap.dataset.hdcampoGallery,sel=$('#hdiAttachmentReq',form);if(syncing||capturing){setStatus(form,'Espera a que termine el guardado o sincronización.','warning');return;}if(sel)sel.value=req;const input=cap.dataset.hdcampoGallery?$('#hdiEvidenceFile',form):$('#hdiEvidenceCamera',form)||$('#hdiEvidenceFile',form);if(input){input.accept='image/jpeg,image/png,image/webp,image/gif';input.value='';input.click();}else setStatus(form,'La cámara no está disponible.','error');return;}
  const action=e.target.closest('[data-hdcampo]');if(action){e.preventDefault();e.stopImmediatePropagation();const form=rootForm(),id=recordId(form);try{if(capturing||syncing)throw Error('Espera a que termine la operación.');if(action.dataset.hdcampo==='save-offline'){await queueCurrent(!!selectedFile(form),false);}else if(action.dataset.hdcampo==='sync'){await syncAll();}}catch(err){setStatus(form,err.message,'error');}return;}
 },true);
 document.addEventListener('change',async e=>{const input=e.target;if(!['hdiEvidenceCamera','hdiEvidenceFile'].includes(input.id)||!input.files?.length)return;const form=input.closest('.hdi168-work');if(!form||!isActiveFor(recordId(form)))return;if(syncing||capturing){setStatus(form,'Espera a que termine la operación y vuelve a seleccionar la foto.','warning');return;}capturing=true;try{await queueCurrent(true,false,true);await updateEvidenceLabels(form);setStatus(form,'Foto guardada en el celular. Sincroniza al terminar el checklist.','ok');}catch(err){setStatus(form,err.message,'error');}finally{capturing=false;}},true);
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-hdi-act="save"],[data-hdi-act="submit"],[data-hdi-act="upload"]');if(!b)return;const form=rootForm(),id=recordId(form);if(!form||!isActiveFor(id)||b.disabled)return;if(capturing||syncing){e.preventDefault();e.stopImmediatePropagation();setStatus(form,'Espera a que termine la operación.','warning');return;}
  e.preventDefault();e.stopImmediatePropagation();try{await queueCurrent(b.dataset.hdiAct==='upload'||!!selectedFile(form),b.dataset.hdiAct==='submit');}catch(err){setStatus(form,err.message,'error');}
 },true);
 window.addEventListener('online',()=>syncAll().catch(()=>{}));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine)syncAll().catch(()=>{});});
 if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.ready.then(()=>{}).catch(()=>{});
 if(mobile())enhance();
}
window.HDCampoOM5={prepareRecord,afterRender:enhance,isActiveFor,evidenceComplete,metaFor,uploadMetaFor,serverMutationConfirmed};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
