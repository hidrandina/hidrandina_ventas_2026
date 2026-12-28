/* HIDRANDINA_VENTAS REV62 - Corrección de encabezados OM5 sobre REV61; no modifica backend. */
(function(){
'use strict';
const MODS={OM5:{titulo:'AMPLIACIONES DE REDES OM5',sol:6,res:2},UIA:{titulo:'AMPLIACIONES UIA',sol:3,res:0}};
const ETAPAS=[['Registro',0,29],['Revisión de expediente',29,36],['Inspección de campo',36,49],['Montaje',49,57],['Gestión de clientes',57,60]];
const STORE={OM5:null,UIA:null},NAV={OM5:{page:0,filter:'',col:'todos',start:'',end:'',selected:''},UIA:{page:0,filter:'',col:'todos',start:'',end:'',selected:''}};
// Fichas individuales recuperadas bajo demanda. Se limpian al actualizar listas
// o después de cualquier operación que pueda cambiar registros/adjuntos.
const FICHA_CACHE={OM5:new Map(),UIA:new Map()},FICHA_PENDING=new Map();
let curso='OM5',registro=null,etapa=0,ocrCandidates=[],ocrCanceled=false,ocrFile=null,recognizer=null;
// SIGVEN PERF: índice en memoria de adjuntos por expediente/campo. Se invalida
// automáticamente cuando STORE recibe un arreglo nuevo y explícitamente si se muta.
let attachmentIndexCache={mod:'',expedienteId:'',source:null,byField:null,all:null};
function attachmentIndexFor(mod,expedienteId){
 const source=Array.isArray(formSheet267(mod).adjuntos)?formSheet267(mod).adjuntos:[];
 if(attachmentIndexCache.mod!==mod||attachmentIndexCache.expedienteId!==String(expedienteId)||attachmentIndexCache.source!==source){
  const byField=new Map(),all=[];
  for(const a of source){
   if(String(a.expedienteId)!==String(expedienteId))continue;
   all.push(a);const k=key(a.campo);if(!byField.has(k))byField.set(k,[]);byField.get(k).push(a);
  }
  attachmentIndexCache={mod,expedienteId:String(expedienteId),source,byField,all};
 }
 return attachmentIndexCache;
}
function invalidateAttachmentIndex(mod){if(!mod||attachmentIndexCache.mod===mod)attachmentIndexCache={mod:'',expedienteId:'',source:null,byField:null,all:null};}
const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const canonical=n=>String(n??'').replace(/\D/g,'').replace(/^0+/,'');
const values=(x)=>String(x??'').split(/[\n\r;,|/]+/).map(s=>canonical(s)).filter(Boolean);
const head=(headers,...aliases)=>headers.find(x=>aliases.some(a=>key(x)===key(a)))||'';
const get=(row,h,...aliases)=>row[head(h,...aliases)]??'';
const field=(h,prefix,n)=>head(h,prefix+n);
const item=(d)=>get(d,STORE[curso]?.headers||[],'Item','Ítem');
const id=(d)=>d.__HD_ID||'';
const adm=()=>['Administrador','Administrador Total','Administrador OM5'].includes((typeof currentUser !== 'undefined' && currentUser ? currentUser.tipo : ''));
const asis=()=>['Asistente OM5','Asistente Documentos/OM5/UIA'].includes((typeof currentUser !== 'undefined' && currentUser ? currentUser.tipo : ''));
const oper=()=>['Operador OM5','Operador Documentos/OM5/UIA'].includes((typeof currentUser !== 'undefined' && currentUser ? currentUser.tipo : ''));
const montaje209=()=>window.HDMenu214?.level('om5')==='M';
const montajeCampo209=h=>['fechaprogramadaejecucionumd','tipoom','nroom','fechaejecutacionumd','fechaejecucionumd','estadoumd'].includes(key(h));
const view=()=>!!(window.HDMenu214?.canTab('om5')||window.HDMenu214?.canTab('uia'));
const edit=(mod=activeAmplModule()||curso)=>!!window.HDMenu214?.write(String(mod).toLowerCase());
// REV212: permiso de edición ligado al módulo y al expediente real.
const canEdit212=(mod,row)=>edit(mod)||(montaje209()&&mod==='OM5'&&!!row&&key(get(row,sheet(mod).headers,'EstadoInspeccionVentas'))==='conforme');
const metaFormPromises={OM5:null,UIA:null};
async function ensureFormMeta212(mod){
 if(STORE[mod]?._metaLoaded)return true;
 if(!metaFormPromises[mod]){
  metaFormPromises[mod]=(async()=>{
   const data=await api('amplMetaRead',{modulo:mod});
   if(!data||!Array.isArray(data.headers)||!data.headers.length)
    throw Error('Apps Script no devolvió los encabezados de '+mod+'.');
   if(activeAmplModule()!==mod)return false;
   const current=STORE[mod]||{registros:[],adjuntos:[]};
   STORE[mod]=normalizeReadData_(mod,{
    ...current,...data,registros:current.registros||[],
    adjuntos:current.adjuntos||[],_metaLoaded:true
   });
   return true;
  })();
 }
 try{return await metaFormPromises[mod];}
 finally{metaFormPromises[mod]=null;}
}
async function openNewForModule(mod){
 mod=String(mod||'').toUpperCase();
 if(!['OM5','UIA'].includes(mod))throw Error('Módulo no válido para nuevo expediente.');
 if(!rolesReady())throw Error('No tienes acceso a este módulo.');
 if(!edit(mod))throw Error('No tienes permiso para registrar expedientes.');
 if(activeAmplModule()!==mod)return false;
 const newButton=$('amplNew');
 if(newButton?.disabled)return false;
 const originalNodes=newButton?Array.from(newButton.childNodes):[];
 let indicatorStyle=null;
 curso=mod;
 update('Preparando formulario de nuevo expediente '+mod+'...');
 try{
  if(newButton){
   indicatorStyle=document.createElement('style');
   indicatorStyle.textContent=`#amplNew.hd-om5-nuevo-procesando{background:#1555a8!important;color:#fff!important;opacity:1!important;cursor:wait!important;white-space:nowrap}#amplNew.hd-om5-nuevo-procesando::before{content:''!important;display:inline-block!important;width:12px;height:12px;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;vertical-align:middle;margin-right:6px;animation:hdOm5NuevoGiro .7s linear infinite}@keyframes hdOm5NuevoGiro{to{transform:rotate(360deg)}}`;
   document.head.appendChild(indicatorStyle);
   newButton.disabled=true;
   newButton.classList.add('hd-om5-nuevo-procesando');
   newButton.textContent='Procesando...';
  }
  const ready=await ensureFormMeta212(mod);
  if(!ready||activeAmplModule()!==mod)return false;
  curso=mod;
  open('',0,true);
  return true;
 }catch(e){
  if(activeAmplModule()===mod)update('No se pudo preparar el formulario '+mod+': '+(e.message||e));
  throw e;
 }finally{
  if(newButton){
   newButton.replaceChildren(...originalNodes);
   newButton.classList.remove('hd-om5-nuevo-procesando');
   newButton.disabled=false;
   indicatorStyle?.remove();
  }
 }
}
async function openList212(rid,stage=0,editable=false){
 const mod=activeAmplModule();if(!mod)return;curso=mod;
 if(!rid)return openNewForModule(mod);
 const row=sheet(mod).registros.find(r=>id(r)===String(rid));
 if(!row){update('Expediente no disponible. Actualiza la lista.');return;}
 if(editable&&!canEdit212(mod,row)){update('Sin permiso de edición para este expediente.');return;}
 return open(rid,stage,editable);
}

const update=(txt,type='info')=>{let e=$('amplStatus');if(e)e.textContent=txt;let m=$('amplFormStatus');if(m&&!$('amplModal')?.hidden&&registro?.editable){m.textContent=txt;m.dataset.type=type;m.hidden=!txt;}};
let saving=false;
const aviso171=(m,t='info',d='')=>{if(typeof window.hdAviso171_==='function')window.hdAviso171_(m,t,d);else window.alert(m+(d?'\n'+d:''));};
function formAlert(message,type='error',fieldName=''){
 const t=String(message||'No se pudo completar la operación.');update(t,type);
 const e=$('amplFormStatus');if(e){e.hidden=false;e.scrollIntoView({block:'nearest',behavior:'smooth'});}
 const target=fieldName?[...$('amplFormBody').querySelectorAll('[data-k]')].find(el=>key(el.getAttribute('data-k'))===key(fieldName)):null;
 if(target){target.classList.add('hd-ampl-invalid');target.setAttribute('aria-invalid','true');target.focus({preventScroll:true});}
}
function validateBeforeSave(payload,mod,isNew){
 // Las reglas existentes de edición histórica se conservan. Solo exigir
 // datos base en expedientes nuevos; las solicitudes nuevas siempre llevan fecha.
 const hs=formSheet267(mod).headers;
 if(mod==='OM5'&&isNew){
  const missing=om5MissingColumns_();
  if(missing.length)return {message:'No se permite guardar: faltan campos reales de la base OM5 ('+missing.slice(0,6).join(', ')+(missing.length>6?'…':'')+'). Revisa la versión publicada de Apps Script y la estructura de datos. No se ha modificado la base.',field:''};
 }
 const lookup=(name)=>Object.keys(payload).find(h=>key(h)===key(name));
 if(isNew){
  const required=mod==='OM5'?['Solicitante','NombreSector','Departamento','Provincia','Distrito','UUEE','ClientesCaptar']:['Nombre','Direccion','Departamento','Provincia','Distrito'];
  for(const label of required){
   const actual=head(hs,label),k=lookup(label);
   if(actual && (!k||!String(payload[k]??'').trim()))return {message:'Falta un campo obligatorio: '+(formSheet267(mod).etiquetas?.[key(actual)]||label)+'.',field:actual};
  }
 }
 let documents=0;
 const specs=mod==='OM5'?[['NroSolicitud','FechaSolicitud',6,'Solicitud'],['NroResolución','FechaResolucion',2,'Resolución']]:[['NroSolicitud','FechaSolicitud',3,'Solicitud']];
 for(const [numberPrefix,datePrefix,max,label] of specs){
  for(let i=1;i<=max;i++){
   const numberField=field(hs,numberPrefix,i),dateField=field(hs,datePrefix,i);
   if(!numberField)continue;
   const n=lookup(numberField),d=dateField?lookup(dateField):null;
   const number=n?String(payload[n]??'').trim():'';
   const date=d?String(payload[d]??'').trim():'';
   if(number){documents++;
    // No bloquear la edición de una fila histórica incompleta y no modificada.
    const previous=registro?.row||{};
    const unchanged=!isNew && String(previous[numberField]??'').trim()===number;
    if(dateField&&!date&&(!unchanged||!!String(previous[dateField]??'').trim()))return {message:'La '+label.toLowerCase()+' '+i+' necesita una fecha válida. Completa la fecha antes de guardar.',field:dateField};
   } else if(date){return {message:'Falta el número de '+label.toLowerCase()+' '+i+' para la fecha ingresada.',field:numberField};}
  }
 }
 if(isNew&&!documents)return {message:'Debes ingresar al menos una solicitud'+(mod==='OM5'?' o una resolución':'')+' con su fecha.',field:field(hs,'NroSolicitud',1)};
 return null;
}
const api=async(action,data={})=>{let res=await window.postGateway({action,...data},110000);return res;};
// REV267. Una ficha de revisión tiene su propia fuente. La lista general permanece completa.
function formSheet267(mod){
 return mod==='OM5'&&registro?.reviewMode?registro.reviewMode.data:sheet(mod);
}
function sheet(mod){return STORE[mod]||{headers:[],registros:[],adjuntos:[],catalogos:{}};}
/* REV62. La respuesta de algunas implementaciones contiene los registros pero
   omite o entrega incompletos los encabezados. Recuperarlos de las CLAVES
   ORIGINALES de los registros, sin inventar ni renombrar columnas de Sheets. */
function normalizeReadData_(mod,data){
 if(!data||!Array.isArray(data.registros))return data;
 // REV227: reconstruir objetos desde el transporte compacto de la consulta.
 // Se conservan los nombres originales de columnas y los metadatos internos
 // que utilizan selección, apertura, edición y control de concurrencia.
 if(data.registrosCompactos===true&&Array.isArray(data.headers)){
  const hs=data.headers,meta=data.compactMeta||{};
  const idIndex=Number.isInteger(meta.idIndex)?meta.idIndex:hs.length;
  const versionIndex=Number.isInteger(meta.versionIndex)?meta.versionIndex:hs.length+1;
  const decoded=data.registros.map(values=>{
   const row={};
   hs.forEach((h,i)=>{row[h]=values[i]===undefined?'':values[i];});
   row.__HD_ID=values[idIndex]===undefined?'':values[idIndex];
   row.__HD_VERSION=values[versionIndex]===undefined?0:values[versionIndex];
   return row;
  });
  data={...data,registros:decoded,registrosCompactos:false};
 }
 const supplied=Array.isArray(data.headers)?data.headers.filter(h=>typeof h==='string'&&h&&!h.startsWith('__')):[];
 const rows=data.registros;
 const discovered=[];
 const present=new Set();
 for(const row of rows.slice(0,Math.min(8,rows.length))){
  if(!row||typeof row!=='object')continue;
  for(const h of Object.keys(row)){
   if(h.startsWith('__')||!h||present.has(key(h)))continue;
   present.add(key(h));discovered.push(h);
  }
 }
 const actual=new Map(discovered.map(h=>[key(h),h]));
 // Priorizar los nombres que efectivamente aparecen en los registros: son los
 // mismos identificadores que acepta amplSave en el servidor.
 const normalized=supplied.map(h=>actual.get(key(h))||h);
 const seen=new Set(normalized.map(key));
 for(const h of discovered)if(!seen.has(key(h))){normalized.push(h);seen.add(key(h));}
 return {...data,headers:normalized,registros:rows};
}
function om5MissingColumns_(){
 const hs=sheet('OM5').headers;
 const required=['Solicitante','NombreSector','Suministro','TipoSuministro','IniciativaObra','ObservacionesObras','UUEE','Departamento','Provincia','Distrito','Alimentador','ClientesCaptar'];
 for(let i=1;i<=6;i++)required.push('NroSolicitud'+i,'FechaSolicitud'+i);
 for(let i=1;i<=2;i++)required.push('NroResolución'+i,'FechaResolucion'+i);
 return required.filter(name=>!head(hs,name));
}
function section(){return $('tab-'+curso.toLowerCase());}
function format(v){if(v===null||v===undefined)return '';if(typeof v==='object')return '';return String(v);}
function fieldsByStage(mod,stage){
 const hs=formSheet267(mod).headers;
 if(mod==='OM5'&&stage===1&&registro?.reviewMode)return hs.filter(registro.reviewMode.isField);
 if(mod==='UIA')return hs.filter(h=>!h.startsWith('__')&&key(h)!=='tipo');
 if(stage===0){
  // Nunca depender de índices fijos si la hoja agregó o reordenó columnas.
  const names=['Solicitante','NombreSector','Suministro','TipoSuministro','IniciativaObra','ObservacionesObras','UUEE','Departamento','Provincia','Distrito','Alimentador','ClientesCaptar'];
  for(let i=1;i<=6;i++)names.push('NroSolicitud'+i,'FechaSolicitud'+i);
  for(let i=1;i<=2;i++)names.push('NroResolución'+i,'FechaResolucion'+i);
  return names.map(name=>head(hs,name)).filter(Boolean);
 }
 // REV269. Solo cambia la etapa de Modalidad. Los rangos físicos de las demás columnas se conservan.
 const cols=hs.slice(ETAPAS[stage][1],ETAPAS[stage][2]).filter(h=>!h.startsWith('__')&&key(h)!=='modalidad');
 if(stage===1){
  const mode=head(hs,'Modalidad');
  if(mode)cols.push(mode);
 }
 return cols;
}
function rolesReady(){return typeof currentUser !== 'undefined' && !!currentUser && view();}
function activeAmplModule(){const parent=$('amplWorkspace')?.parentElement?.id;return parent==='tab-uia'?'UIA':parent==='tab-om5'?'OM5':null;}
async function enter(mod){
 if(!window.HDMenu214?.canTab(String(mod).toLowerCase()))return;
 curso=mod;
 $('amplNew').hidden=!edit(mod);
 $('amplDelete').hidden=!window.HDMenu214.manage(mod.toLowerCase());
 if(!rolesReady()){update('No tienes acceso a este módulo.');return;}
 // OM5 y UIA: no descargar ni mostrar expedientes al ingresar.
 // La consulta se ejecuta exclusivamente cuando el usuario pulsa "Consultar".
 if(mod==='OM5'||mod==='UIA'){
  if(activeAmplModule()===mod){
   $('amplTableHead').innerHTML='';
   $('amplTableBody').innerHTML='';
   $('amplStages').innerHTML='';
   $('amplCount').textContent='';
   update('Presiona Consultar para cargar los expedientes '+mod+'.');
  }
  return;
 }
 if(!STORE[mod]){
  // Evitar que se vea un listado OM5 mientras carga UIA, o viceversa.
  if(activeAmplModule()===mod){$('amplTableHead').innerHTML='';$('amplTableBody').innerHTML='<tr><td>Consultando expedientes '+mod+'...</td></tr>';$('amplStages').innerHTML='';$('amplCount').textContent='';}
  await refresh(mod);
 }else if(activeAmplModule()===mod)render(mod);
}

async function refresh(mod,light=false){
 const __diagStart=performance.now();
 let __diagApiMs=null,__diagNormalizeMs=null,__diagRenderMs=null,__diagCount=0;
 if(activeAmplModule()===mod){curso=mod;update('Cargando '+mod+'...');}
 try{
  const __diagApiStart=performance.now();
  const data=await api('amplRead',{modulo:mod,...(mod==='OM5'?{incluirGT:'1'}:{}),...(light?{vista:'lista'}:{})});
  __diagApiMs=performance.now()-__diagApiStart;
  if(!data||!Array.isArray(data.registros))throw Error('Respuesta de '+mod+' sin registros válidos.');
  __diagCount=data.registros.length;
  const __diagNormStart=performance.now();
  STORE[mod]=normalizeReadData_(mod,{...data,_metaLoaded:!data.consultaLigera&&!!data.catalogos});
  FICHA_CACHE[mod].clear();
  invalidateAttachmentIndex(mod);
  __diagNormalizeMs=performance.now()-__diagNormStart;
  // Una consulta atrasada NO puede sobrescribir la vista del otro módulo.
  if(activeAmplModule()!==mod)return;
  curso=mod;
  const __diagRenderStart=performance.now();
  render(mod);
  __diagRenderMs=performance.now()-__diagRenderStart;
  update(mod+': '+data.registros.length+' expedientes disponibles.');
  console.info('[SIGVEN-DIAG-CONSULTA]',JSON.stringify({
   modulo:mod,registros:__diagCount,api_y_red_ms:Math.round(__diagApiMs),
   normalizacion_ms:Math.round(__diagNormalizeMs),render_tabla_ms:Math.round(__diagRenderMs),
   total_cliente_ms:Math.round(performance.now()-__diagStart),
   pagina_registros:Math.min(30,__diagCount)
  }));
 }catch(e){
  console.warn('[SIGVEN-DIAG-CONSULTA-ERROR]',mod,e&&e.message?e.message:String(e));
  if(activeAmplModule()===mod)update('No se pudo cargar '+mod+': '+e.message);
 }
}

function numDocs(row,mod){let h=sheet(mod).headers,n=MODS[mod].sol;let s=[];for(let i=1;i<=n;i++){let x=field(h,'NroSolicitud',i),f=field(h,'FechaSolicitud',i);if(x&&row[x])s.push(String(row[x])+(f&&row[f]?' · '+format(row[f]):''));}return s.join('\n');}
function numRes(row,mod){let h=sheet(mod).headers,n=MODS[mod].res;let s=[];for(let i=1;i<=n;i++){let x=field(h,'NroResolución',i),f=field(h,'FechaResolucion',i);if(x&&row[x])s.push(String(row[x])+(f&&row[f]?' · '+format(row[f]):''));}return s.join('\n');}
function estadoColor(value){let v=key(value);return !v?'#8c96a6':/terminado|conforme|atendido/.test(v)?'#1e67d2':/proceso/.test(v)?'#e59624':/pendiente|observado/.test(v)?'#d64545':'#8c96a6';}
function filt(row,mod){let n=NAV[mod],h=sheet(mod).headers,q=key(n.filter);if(q){let val=n.col==='todos'?h.filter(k=>mod!=='UIA'||key(k)!=='tipo').map(k=>format(row[k])).join(' '):n.col==='sol'?numDocs(row,mod):n.col==='res'?numRes(row,mod):format(row[head(h,n.col)]);if(mod==='OM5'&&row.__HD_GT&&n.col==='todos')val+=' '+row.__HD_GT.numero+' '+row.__HD_GT.fecha;if(!key(val).includes(q))return false;}
 if(n.start||n.end){let dates=h.filter(x=>/^fecha(solicitud|resoluc)/i.test(key(x))).map(k=>format(row[k]).slice(0,10)).filter(v=>/^\d{4}-\d{2}-\d{2}$/.test(v));if(!dates.some(d=>(!n.start||d>=n.start)&&(!n.end||d<=n.end)))return false;}
 return true;}
function visible(mod){return sheet(mod).registros.filter(r=>filt(r,mod));}

/* Se conservan las 40 columnas originales. Las fechas adicionales se proyectan al
   final del reporte y conservan la línea de cada memorando en las celdas múltiples. */
const OM5_REPORT_HEADERS = ["Ítem", "Solicitante", "NombreSector", "Solcitudes", "Fechas", "Resoluciones", "Fechas Resoluciones", "Suministro", "TipoSuministro", "IniciativaObra", "ObservacionesObras", "UUEE", "Departamento", "Provincia", "Distrito", "Alimentador", "ClientesCaptar", "ObsExpedientes", "Memorandos Expedientes", "EstadoExpVentas", "ObsInspecciones", "MemoObsInspGC", "RedesMT", "PostesMT", "SED", "PostesBT", "RedesBT", "MemoRespGC", "EstadoInspeccionVentas", "MemoEnvioIndividualGT", "MemoEnvioGTmasivo", "Modalidad", "FechaProgramadaEjecuciónUMD", "TipoOM", "NroOM", "FechaEjecutacionUMD", "EstadoUMD", "ClientesCaptados", "ObsCaptacionClientes", "EstadoCaptacionClientes"];
OM5_REPORT_HEADERS.push("Fechas de memorandos del expediente", "Fechas de memorandos de inspección", "Fecha de respuesta GC", "Fecha de memorando individual a GT", "Fecha de memorando masivo a GT");
const OM5_REPORT_GROUPS = {"Solcitudes": ["NroSolicitud1", "NroSolicitud2", "NroSolicitud3", "NroSolicitud4", "NroSolicitud5", "NroSolicitud6"], "Fechas": ["FechaSolicitud1", "FechaSolicitud2", "FechaSolicitud3", "FechaSolicitud4", "FechaSolicitud5", "FechaSolicitud6"], "Resoluciones": ["NroResolución1", "NroResolución2"], "Fechas Resoluciones": ["FechaResolucion1", "FechaResolucion2"], "ObsExpedientes": ["ObsExpediente1", "ObsExpediente2", "ObsExpediente3"], "Memorandos Expedientes": ["MemoObsGC1", "MemoObsGC2", "MemoObsGC3"], "ObsInspecciones": ["ObsInspecciones1", "ObsInspecciones2", "ObsInspecciones3"], "MemoObsInspGC": ["MemoObsInspGC1", "MemoObsInspGC2", "MemoObsInspGC3"]};
OM5_REPORT_GROUPS['Fechas de memorandos del expediente']=OM5_REPORT_GROUPS['Memorandos Expedientes'].map(h=>'Fecha'+h);
OM5_REPORT_GROUPS['Fechas de memorandos de inspección']=OM5_REPORT_GROUPS.MemoObsInspGC.map(h=>'Fecha'+h);
const OM5_REPORT_PAIRS = [['Solcitudes','Fechas'],['Resoluciones','Fechas Resoluciones'],['ObsExpedientes','Memorandos Expedientes','Fechas de memorandos del expediente'],['ObsInspecciones','MemoObsInspGC','Fechas de memorandos de inspección']];
function om5ReportDate(header,value){
  if(!/fecha/i.test(header))return value;
  const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m?m[3]+'/'+m[2]+'/'+m[1]:value;
}
function om5ReportRows(data){
 const rows=data.registros||[],headers=new Map();
 // El primer guardado puede crear fechas después de haber cargado la lista.
 for(const h of data.headers||[])if(!headers.has(key(h)))headers.set(key(h),h);
 for(const row of rows)for(const h of Object.keys(row)){
  if(/^fecha/i.test(h)&&!headers.has(key(h)))headers.set(key(h),h);
 }
 const col=h=>headers.get(key(h));
 const respuesta=OM5_MEMO_RESPUESTA_FIELDS_.map(col).find(Boolean)||'MemoRespGC';
 const nombres={'MemoRespGC':respuesta,'Fecha de respuesta GC':'Fecha'+respuesta,
  'Fecha de memorando individual a GT':'FechaMemoEnvioIndividualGT'};
 const simples=OM5_REPORT_HEADERS.filter(h=>!OM5_REPORT_GROUPS[h]).map(h=>[h,col(nombres[h]||h)]);
 // Resolver las columnas una vez por consulta, no por expediente o por celda.
 const conjuntos=OM5_REPORT_PAIRS.map(campos=>campos.map(h=>[h,OM5_REPORT_GROUPS[h].map(col)]));
 return rows.map((row,i)=>{
  const out={};
  for(const [h,c] of simples)out[h]=c?om5ReportDate(h,format(row[c])):'';
  for(const grupo of conjuntos){
   const indices=[];
   for(let j=0;j<grupo[0][1].length;j++){
    if(grupo.some(([,cols])=>cols[j]&&format(row[cols[j]]).trim()))indices.push(j);
   }
   for(const [h,cols] of grupo){
    out[h]=indices.map(j=>{
     const valor=cols[j]?format(row[cols[j]]):'';
     if(!valor&&indices.length>1&&grupo.length===3&&h!==grupo[0][0])return '—';
     return om5ReportDate(h,valor);
    }).join('\n');
   }
  }
  const gt=row.__HD_GT;
  if(gt!==undefined)out.MemoEnvioGTmasivo=gt?.numero||'';
  out['Fecha de memorando masivo a GT']=row.__HD_GTError?'No disponible':om5ReportDate('Fecha',gt?.fecha||'');
  out['Ítem']=i+1;
  out.__HD_ID=row.__HD_ID||'';
  return out;
 });
}
window.HDReporteOM5={headers:OM5_REPORT_HEADERS,convert:om5ReportRows};


/* REV19 — Exclusivamente UIA: se omite el campo duplicado Tipo de los 27 campos originales; 18 columnas del
   archivo Reporte_UIA. El modelo de UIA es independiente del de OM5. */
const UIA_REPORT_HEADERS = ["Item", "Nombre", "Direcciòn", "NroSolicitudes", "Fechasolicitudes", "Departamento", "Provincia", "Distrito", "SED Referencia", "N° Clientes", "MemorandosGC", "Tipo de OM", "Nro OM", "FechaEjecutadoUMD", "Estado Actual", "Clentes Captados", "Estado Captación Clientes", "Observación Captación Clientes"];
const UIA_REPORT_GROUPS = {
 'NroSolicitudes':['NroSolicitud1','NroSolicitud2','NroSolicitud3'],
 'Fechasolicitudes':['Fechasolicitud1','Fechasolicitud2','Fechasolicitud3'],
 'MemorandosGC':['MemorandoGC1','MemorandoGC2','MemorandoGC3','MemorandoGC4','MemorandoGC5']
};
function uiaReportColumn(row,header,hs){
 if(header==='NroSolicitudes'||header==='Fechasolicitudes'){
  const isDate=header==='Fechasolicitudes';
  const numbers=UIA_REPORT_GROUPS.NroSolicitudes,dates=UIA_REPORT_GROUPS.Fechasolicitudes;
  // Correspondencia por posición: una fecha nunca se desplaza a otra solicitud.
  const positions=numbers.map((_,i)=>i).filter(i=>{
   const n=head(hs,numbers[i]),d=head(hs,dates[i]);
   return (n&&String(row[n]??'').trim())||(d&&String(row[d]??'').trim());
  });
  return positions.map(i=>{
   const col=head(hs,isDate?dates[i]:numbers[i]);
   const v=col?format(row[col]):'';
   return isDate?om5ReportDate('Fecha',v):v;
  }).join('\n');
 }
 if(header==='MemorandosGC'){
  return UIA_REPORT_GROUPS.MemorandosGC.map(f=>{
   const col=head(hs,f);return col?format(row[col]):'';
  }).filter(v=>String(v).trim()).join('\n');
 }
 if(key(header)==='tipo')return ''; // Campo duplicado UIA excluido del reporte.
 const col=head(hs,header);return col?(/fecha/i.test(header)?om5ReportDate('Fecha',format(row[col])):format(row[col])):'';
}
function uiaReportRows(data){
 const hs=data.headers||[];
 return (data.registros||[]).map((row,i)=>{
  const result={};
  for(const header of UIA_REPORT_HEADERS)result[header]=key(header)==='item'?i+1:uiaReportColumn(row,header,hs);
  result.__HD_ID=row.__HD_ID||'';
  return result;
 });
}
window.HDReporteUIA={headers:UIA_REPORT_HEADERS,convert:uiaReportRows};

function render(mod){
 // Una acción fuera de la lista activa no debe sustituir sus datos.
 if(activeAmplModule()!==mod)return;
 curso=mod;
 const title=$('amplWorkspace')?.querySelector('h2');if(title)title.textContent=MODS[mod].titulo;
 update(mod+': '+sheet(mod).registros.length+' expedientes disponibles.');
 const n=NAV[mod], source=visible(mod), sub=source.slice(n.page*30,(n.page+1)*30), h=sheet(mod).headers;
 const body=$('amplTableBody'),theader=$('amplTableHead');if(!body||!theader)return;
 if(mod==='OM5'){
  const columns=OM5_REPORT_HEADERS, report=om5ReportRows({headers:h,registros:sub});
  theader.innerHTML='<tr><th class="hd-choose" title="Seleccionar expediente" aria-label="Seleccionar expediente"><i class="fa-solid fa-xmark" aria-hidden="true"></i></th><th class="hd-report-actions" title="Acciones" aria-label="Acciones"><i class="fa-regular fa-eye" aria-hidden="true"></i>'+((edit()||(mod==='OM5'&&montaje209()))?' <i class="fa-solid fa-pen" aria-hidden="true"></i>':'')+'</th>'+columns.map(k=>'<th>'+safe(k)+'</th>').join('')+'</tr>';
  body.innerHTML=report.map((row,i)=>{const original=sub[i],uid=id(original),chosen=n.selected===uid;row['Ítem']=n.page*30+i+1;
    return '<tr data-id="'+safe(uid)+'" class="'+(chosen?'hd-ampl-selected':'')+'"><td class="hd-choose"><input type="radio" name="amplElegido" '+(chosen?'checked':'')+' aria-label="Seleccionar ítem '+safe(row['Ítem'])+'" onchange="Ampliaciones.select(\''+safe(uid)+'\')"></td>'+
    '<td class="hd-report-actions"><button type="button" class="hd-om5-eye" title="Consultar expediente" aria-label="Consultar expediente" onclick="Ampliaciones.openList212(\''+safe(uid)+'\',0,false)"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>'+(canEdit212(mod,original)?'<button type="button" class="hd-om5-pencil" title="Editar expediente" aria-label="Editar expediente" onclick="Ampliaciones.openList212(\''+safe(uid)+'\',0,true)"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>':'')+'</td>'+
    columns.map(k=>'<td title="'+safe(row[k]).replace(/\n/g,' / ')+'" class="'+(OM5_REPORT_GROUPS[k]?'hd-report-multiline':'')+'">'+safe(row[k])+'</td>').join('')+'</tr>';
  }).join('')||'<tr><td colspan="'+(columns.length+2)+'">No se encontraron expedientes</td></tr>';
 }else{
  // UIA: 18 campos sin la columna duplicada Tipo; Elegir y Acción se conservan.
  const columns=UIA_REPORT_HEADERS,report=uiaReportRows({headers:h,registros:sub});
  theader.innerHTML='<tr><th class="hd-choose" title="Seleccionar expediente" aria-label="Seleccionar expediente"><i class="fa-solid fa-xmark" aria-hidden="true"></i></th><th class="hd-report-actions" title="Acciones" aria-label="Acciones"><i class="fa-regular fa-eye" aria-hidden="true"></i>'+((edit()||(mod==='OM5'&&montaje209()))?' <i class="fa-solid fa-pen" aria-hidden="true"></i>':'')+'</th>'+columns.map(k=>'<th>'+safe(k)+'</th>').join('')+'</tr>';
  body.innerHTML=report.map((r,i)=>{
   const original=sub[i],uid=id(original),chosen=n.selected===uid;r.Item=n.page*30+i+1;
   return '<tr data-id="'+safe(uid)+'" class="'+(chosen?'hd-ampl-selected':'')+'"><td class="hd-choose"><input type="radio" name="amplElegido" '+(chosen?'checked':'')+' aria-label="Seleccionar ítem '+safe(r['Item'])+'" onchange="Ampliaciones.select(\''+safe(uid)+'\')"></td>'+
    '<td class="hd-report-actions"><button type="button" class="hd-uia-eye" title="Consultar expediente" aria-label="Consultar expediente" onclick="Ampliaciones.openList212(\''+safe(uid)+'\',0,false)"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>'+(edit()?'<button type="button" class="hd-uia-pencil" title="Editar expediente" aria-label="Editar expediente" onclick="Ampliaciones.openList212(\''+safe(uid)+'\',0,true)"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>':'')+'</td>'+
    columns.map(k=>'<td title="'+safe(r[k]).replace(/\n/g,' / ')+'" class="'+(UIA_REPORT_GROUPS[k]?'hd-report-multiline':'')+'">'+safe(r[k])+'</td>').join('')+'</tr>';
  }).join('')||'<tr><td colspan="20">No se encontraron expedientes UIA</td></tr>';
 }
 $('amplCount').textContent=source.length+' expedientes; página '+(n.page+1)+' de '+Math.max(1,Math.ceil(source.length/30));
 $('amplPrev').disabled=n.page===0;$('amplNext').disabled=(n.page+1)*30>=source.length;
 const buttons=$('amplStages');
 if(buttons){
  const selected=mod==='OM5'?sheet(mod).registros.find(r=>id(r)===n.selected):null;
  const stateFields=[null,'EstadoExpVentas','EstadoInspeccionVentas','EstadoUMD','EstadoCaptacionClientes'];
  buttons.innerHTML=mod==='OM5'?ETAPAS.map((et,i)=>{
   const stateField=stateFields[i];
   // El registro existe y está completo si el usuario ha seleccionado un expediente.
   // Sin selección, todas las etapas se muestran en plomo.
   const state=selected&&stateField?get(selected,h,stateField):'';
   const color=i===0?(selected?'#1e67d2':'#8c96a6'):estadoColor(state);
   const label=i===0?(selected?'Terminado':'Sin información'):(String(state||'').trim()||'Sin información');
   return '<button type="button" style="background:'+color+'" title="'+safe(et[0]+': '+label)+'" '+(selected?'':'disabled')+' onclick="Ampliaciones.openList212(\''+safe(n.selected)+'\','+i+',false)">'+safe(et[0])+'</button>';
  }).join(''):'<span class="hd-ampl-muted">UIA no utiliza etapas</span>';
 }
 $('amplNew').hidden=!edit(mod);$('amplDelete').hidden=!window.HDMenu214?.manage(mod.toLowerCase());
}

function select(idValue){const mod=activeAmplModule();if(!mod)return;curso=mod;NAV[curso].selected=idValue;render(curso);}
function page(delta){const mod=activeAmplModule();if(!mod)return;curso=mod;let n=NAV[curso];n.page=Math.max(0,n.page+delta);render(curso);}
function search(){const mod=activeAmplModule();if(!mod)return;curso=mod;let n=NAV[curso];n.filter=$('amplSearch').value;n.col=$('amplField').value;n.start=$('amplStart').value;n.end=$('amplEnd').value;n.page=0;render(curso);}
function valuesOptions(c){let catalog=formSheet267(curso).catalogos||{},map={Modalidad:'A',TipoSuministro:'B',Departamento:'C',Provincia:'D',Distrito:'E',EstadoExpVentas:'F',EstadoInspeccionVentas:'G',EstadoUMD:'H',EstadoCaptacionClientes:'I',UUEE:'J'};let col=map[Object.keys(map).find(x=>key(x)===key(c))];return col?catalog[col]||[]:[];}
function om5MetradoSoloLectura_(campo){const mod=registro?.mod||curso;return mod==='OM5'&&['redesmt','postesmt','sed','postesbt','redesbt'].includes(key(campo));}
function om5EstadoInspeccionSoloLectura_(campo){return curso==='OM5'&&!!registro?.id&&key(campo)==='estadoinspeccionventas';}
// Montaje OM5. Consultar solo al abrir la etapa, sin alterar la fila ni los borradores.
// Al volver a la pestaña se comparte únicamente una petición todavía en curso.
const memoMontajePendiente=new WeakMap();

// La fecha es del documento, independiente de la fecha de carga y de envío.
// Los controles se insertan en la misma fila que su número, incluso en borradores.
function fechaDocumentoOM5_(numero,row){
 const name='Fecha'+numero;
 const campo=head(Object.keys(row),name)||name;
 const value=format(row[campo]).trim();
 const m=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 return {campo,valor:m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):value.slice(0,10)};
}
function incluirFechasOM5_(form,editable){
 const respuesta=OM5_MEMO_RESPUESTA_FIELDS_.map(key);
 form.querySelectorAll('.hd-ampl-doc [data-k]').forEach(numero=>{
  const k=key(numero.dataset.k);
  if(!/^memo(?:obsgc[1-3]|obsinspgc[1-3]|envioindividualgt)$/.test(k)&&!respuesta.includes(k))return;
  const fila=numero.closest('.hd-ampl-doc'),celda=numero.closest('label');
  if(!celda||fila.querySelector('[data-fecha-carta]'))return;
  const fecha=fechaDocumentoOM5_(numero.dataset.k,registro.row);
  const label=document.createElement('label'),titulo=document.createElement('span'),input=document.createElement('input');
  fila.classList.add('hd-om5-con-fecha');
  label.className='hd-ampl-doc-cell hd-fecha-documento';
  titulo.textContent='Fecha del documento';
  input.type='date';input.dataset.k=fecha.campo;input.dataset.fechaCarta=numero.dataset.k;
  if(respuesta.includes(k)&&key(celda.querySelector('span').textContent)===k)celda.querySelector('span').textContent='N.º de memorando GC';
  input.setAttribute('aria-label','Fecha del documento · '+celda.querySelector('span').textContent);
  input.value=fecha.valor;
  if(fecha.valor&&!input.value){
   input.dataset.fechaInvalida='1';
   input.title='Fecha original no reconocida. Se conserva hasta que registre una fecha válida.';
  }
  input.disabled=!editable||numero.disabled||numero.readOnly;
  label.append(titulo,input);celda.after(label);
 });
}
function conservarGT_(nueva,anterior){
 const campo=head(Object.keys(nueva),'MemoEnvioGTmasivo');
 if(campo&&nueva[campo]===anterior[campo]){
  for(const k of ['__HD_GT','__HD_GTError'])if(anterior[k]!==undefined)nueva[k]=anterior[k];
 }
 return nueva;
}
function camposMasivoOM5_(input){
 const grupo=input.closest('.hd-om5-field-grid');
 grupo.classList.add('hd-om5-masivo-lectura');
 grupo.querySelectorAll('.hd-gt-lectura').forEach(el=>el.remove());
 const fecha=document.createElement('label'),arch=document.createElement('div');
 fecha.className=arch.className='hd-ampl-label hd-gt-lectura';
 fecha.innerHTML='<span>Fecha del memorando</span><input type="text" readonly aria-readonly="true" placeholder="Sin fecha">';
 arch.innerHTML='<span>Archivo del memorando</span><div class="hd-gt-archivos" aria-live="polite"></div>';
 grupo.append(fecha,arch);
 const lista=arch.lastElementChild;
 lista.textContent='Sin archivo';
 return {lista,mostrar(data,vigente){
  fecha.firstElementChild.textContent=data.memoTipoFecha==='documento'?'Fecha del documento':data.memoTipoFecha==='envio'?'Fecha de envío':'Fecha del memorando';
  fecha.lastElementChild.value=om5ReportDate('Fecha',data.memoFecha||'');
  lista.replaceChildren();
  if(!data.archivos?.length){lista.textContent='Sin archivo';return;}
  for(const [n,archivo] of data.archivos.entries()){
   const btn=document.createElement('button');
   btn.type='button';btn.title=archivo.nombre;btn.setAttribute('aria-label','Ver archivo '+archivo.nombre);
   btn.innerHTML='<i class="fa-regular fa-eye" aria-hidden="true"></i> Ver archivo'+(data.archivos.length>1?' '+(n+1):'');
   btn.onclick=async()=>{
    if(!vigente()||btn.disabled)return;
    const normal=btn.innerHTML;
    btn.disabled=true;btn.setAttribute('aria-busy','true');
    btn.innerHTML='<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Procesando…';
    try{
     await previewSaved(null,async(parte,tag)=>{
      if(!vigente())throw Error('La consulta ha cambiado.');
      const resp=await api('amplMemoRead',{vista:'montajeVigente',expedienteId:data.expedienteId,archivoGT:archivo.ref,parte,tag:tag||''});
      if(!vigente()||!resp?.success||resp.expedienteId!==data.expedienteId||(parte&&resp.tag!==tag))
       throw Error('Vuelva a consultar el memorando.');
      return resp;
     });
    }finally{btn.innerHTML=normal;btn.disabled=false;btn.removeAttribute('aria-busy');}
   };
   lista.append(btn);
  }
 }};
}

async function consultarMemoMontaje(input,ficha){
 const campos=camposMasivoOM5_(input);
 const id=String(ficha.id||''),session=window.hidraSessionToken;
 input.readOnly=true;
 input.setAttribute('aria-readonly','true');
 input.value='';
 input.title='Último memorando masivo vigente de Asignación masiva o Documentos adicionales.';
 if(!id)return;
 const vigente=()=>registro===ficha&&input.isConnected&&session===window.hidraSessionToken;
 const grupo=ficha.drafts;
 campos.lista.textContent='Consultando…';
 input.placeholder='Consultando memorando…';
 input.setAttribute('aria-busy','true');
 let pendiente=memoMontajePendiente.get(grupo);
 if(!pendiente||pendiente.id!==id||pendiente.session!==session){
  pendiente={id,session,peticion:api('amplMemoRead',{vista:'montajeVigente',expedienteId:id})};
  memoMontajePendiente.set(grupo,pendiente);
 }
 try{
  const data=await pendiente.peticion;
  if(!vigente())return;
  if(!data?.success||data.expedienteId!==id||typeof data.memoMasivo!=='string'||!Array.isArray(data.archivos))
   throw Error('No se recibió el memorando del expediente.');
  input.value=data.memoMasivo;
  input.placeholder=data.memoMasivo?'':'Sin memorando';
  campos.mostrar(data,vigente);
  const fuente=sheet('OM5').registros.find(r=>String(r.__HD_ID)===id);
  if(fuente){
   delete fuente.__HD_GTError;
   fuente.__HD_GT=data.memoMasivo?{numero:data.memoMasivo,fecha:data.memoFecha||'',tipo:data.memoTipoFecha}:null;
  }
  if(input.value)input.title=input.value;
 }catch(e){
  if(!vigente())return;
  campos.lista.textContent='Consulta no disponible';
  input.placeholder='No se pudo consultar el memorando';
  const retry=document.createElement('button');
  retry.type='button';
  retry.textContent='Reintentar consulta';
  retry.onclick=()=>{retry.remove();if(vigente())consultarMemoMontaje(input,ficha);};
  input.after(retry);
 }finally{
  if(memoMontajePendiente.get(grupo)===pendiente)memoMontajePendiente.delete(grupo);
  input.removeAttribute('aria-busy');
 }
}
function fieldInput(h,value,editable){
 if(curso==='OM5'&&key(h)==='memoenviogtmasivo')
  return `<input data-k="${safe(h)}" type="text" readonly aria-readonly="true" autocomplete="off" ${editable?'':'disabled'} value="">`;
 let date=/^fecha/i.test(key(h)),text=/observac|obs|memo/i.test(key(h)),opts=valuesOptions(h);if(curso==='OM5'&&/^memo(envio|obs)/.test(key(h)))text=false;if(key(h)==='estadoactual'&&curso==='UIA')opts=['Pendiente','Atendido'];const metradoReadonly=om5MetradoSoloLectura_(h);let disabled=editable&&!metradoReadonly&&!om5EstadoInspeccionSoloLectura_(h)?'':'disabled';let val=format(value);
 if(date&&/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val)){
  const [dd,mm,yyyy]=val.split('/');val=yyyy+'-'+mm.padStart(2,'0')+'-'+dd.padStart(2,'0');
 }
 // REV118: únicamente OM5 / 4. Montaje: valor inicial visualmente vacío, OM5 u OM4.
 // Un dato heredado fuera del catálogo se conserva visible para no sobrescribirlo al editar.
 if(curso==='OM5'&&registro?.stage===3&&key(h)==='tipoom'){
  const legacy=val&&!['OM5','OM4'].includes(val)?`<option value="${safe(val)}" selected hidden>${safe(val)}</option>`:'';
  return `<select data-k="${safe(h)}" ${disabled}><option value="" ${!val?'selected':''}></option><option value="OM5" ${val==='OM5'?'selected':''}>OM5</option><option value="OM4" ${val==='OM4'?'selected':''}>OM4</option>${legacy}</select>`;
 }
 if(opts.length)return `<select data-k="${safe(h)}" ${disabled}><option value="">Seleccionar...</option>${[...new Set([...opts,val].filter(Boolean))].map(v=>`<option ${v===val?'selected':''} value="${safe(v)}">${safe(v)}</option>`).join('')}</select>`;
 if(text)return `<textarea ${disabled} rows="3" data-k="${safe(h)}">${safe(val)}</textarea>`;
 return `<input ${disabled} data-k="${safe(h)}" type="${date?'date':/^clientes|^redes|^postes/i.test(key(h))?'number':'text'}" ${/^clientes|^redes|^postes/i.test(key(h))?'min="0"':''} value="${safe(date?val.slice(0,10):val)}">`;
}
/* REV39: Navegación de cinco etapas. Los cambios escritos y los archivos seleccionados
   quedan en memoria hasta Guardar; cambiar de pestaña no los descarta. */
// REV130: cuatro estados iniciales OM5, sin alterar expedientes con avance registrado.
const OM5_ESTADOS_INICIALES_=['estadoexpventas','estadoinspeccionventas','estadoumd','estadocaptacionclientes'];
function om5RegistroCampo_(campo){
 const k=key(campo);
 return ['item','solicitante','nombresector','suministro','tiposuministro','iniciativaobra','observacionesobras','uuee','departamento','provincia','distrito','alimentador','clientescaptar'].includes(k)||/^(nrosolicitud|fechasolicitud)[1-6]$|^(nroresolucion|fecharesolucion)[1-2]$/.test(k);
}
// En un alta, elegir solo Modalidad conserva los estados iniciales pendientes.
function om5TieneAvance_(row,alta){
 return Object.entries(row||{}).some(([k,v])=>!k.startsWith('__')&&!om5RegistroCampo_(k)&&String(v??'').trim()!==''&&!(alta&&key(k)==='modalidad')&&!(OM5_ESTADOS_INICIALES_.includes(key(k))&&String(v??'').trim().toLowerCase()==='pendiente'));
}
function om5PendienteInicial_(row,original,rid,pendingFiles){
 if(om5TieneAvance_(row,!rid)||om5TieneAvance_(original))return false;
 if((formSheet267('OM5').adjuntos||[]).some(a=>rid&&String(a.expedienteId)===String(rid)&&!window.HDPlanosOM5?.isPlan(a.campo)&&!om5RegistroCampo_(a.campo)))return false;
 return !Object.entries(pendingFiles||{}).some(([stage,files])=>(files||[]).some(a=>!window.HDPlanosOM5?.isPlan(a.campo)&&(Number(stage)>0||!om5RegistroCampo_(a.campo))));
}
function captureStage(){
 if(!registro||!registro.editable||(montaje209()&&registro.stage!==3))return;
 const form=$('amplFormBody');if(!form)return;
 // REV89: recordar las filas que el usuario desplegó, incluso si están vacías.
 // Se conserva también al rechazar un guardado o al cambiar de etapa.
 if(registro.mod==='OM5'&&registro.stage===0){
  registro.expandedDocs=registro.expandedDocs||{};
  for(const kind of ['sol','res']){
   const rows=[...form.querySelectorAll('[data-doc="'+kind+'"]')];
   if(rows.length)registro.expandedDocs[kind]=Math.max(0,...rows.filter(el=>!el.hidden).map(el=>Number(el.dataset.num)||0));
  }
 }
 const changes={};
 form.querySelectorAll('[data-k]').forEach(el=>{
  if(el.closest('[data-doc]')?.hidden)return;
  const k=el.getAttribute('data-k');
  // REV269. El memo masivo se administra en su módulo. No reenviar una modalidad histórica sin cambios.
  if(registro.mod==='OM5'&&k){
   const fieldKey=key(k);
   if(fieldKey==='memoenviogtmasivo')return;
   if(el.dataset.fechaCarta){
    const anterior=fechaDocumentoOM5_(el.dataset.fechaCarta,registro.originalRow);
    if(el.disabled||el.value===anterior.valor||(!el.value&&el.dataset.fechaInvalida))return;
   }
   if(fieldKey==='modalidad'&&(registro.stage!==1||el.disabled||el.value===format(registro.originalRow[k])))return;
  }
  if(k&&!om5MetradoSoloLectura_(k)&&!om5EstadoInspeccionSoloLectura_(k)&&(!montaje209()||montajeCampo209(k))&&!(el.dataset.hdAutoPendiente==='1'&&el.value==='Pendiente'))changes[k]=String(el.value??'').trim();
 });
 registro.drafts[registro.stage]=changes;
 const selected=[];
 form.querySelectorAll('input[data-ampl-upload]').forEach(input=>{
  if(montaje209()||input.closest('[data-doc]')?.hidden)return;
  [...(input.files||[])].forEach(file=>selected.push({campo:input.getAttribute('data-ampl-upload'),file}));
 });
 // Los adjuntos elegidos en otras visitas a esta etapa permanecen pendientes.
 // Una nueva selección del mismo campo reemplaza la pendiente anterior de ese campo.
 const previous=registro.pendingFiles[registro.stage]||[];
 const replaced=new Set(selected.map(x=>key(x.campo)));
 registro.pendingFiles[registro.stage]=previous.filter(x=>!replaced.has(key(x.campo))).concat(selected);
}
/* REV60: comparar contra el estado ORIGINAL VISIBLE de cada etapa.
   Los valores nulos, las fechas y los selectores pueden normalizarse durante
   el render; eso no constituye un cambio hecho por el usuario. */
function snapshotStage_(){
 const data={};
 const form=$('amplFormBody');
 if(!form)return data;
 form.querySelectorAll('[data-k]').forEach(el=>{
  if(el.closest('[data-doc]')?.hidden)return;
  const k=el.getAttribute('data-k');
  if(k&&!om5MetradoSoloLectura_(k))data[k]=String(el.value??'').trim();
 });
 return data;
}
function hasUnsavedChanges_(){
 if(!registro?.editable&&!registro?.reviewMode)return false;
 const modified=Object.entries(registro.drafts||{}).some(([stage,values])=>
  Object.entries(values||{}).some(([k,v])=>{
   const baseline=registro.baselines?.[stage]||{};
   // Si el campo estaba oculto al abrir la etapa, su estado base era vacío
   // salvo que el dato histórico existiera en la base.
   const original=Object.prototype.hasOwnProperty.call(baseline,k)
    ?baseline[k]:String(registro.originalRow?.[k]??'').trim();
   return String(v??'').trim()!==String(original??'').trim();
  })
 );
 return registro.retired.size>0||modified||Object.values(registro.pendingFiles||{}).some(a=>Array.isArray(a)&&a.length>0);
}
function fechasCompletasOM5_(){
 if(registro?.mod!=='OM5'||!registro.editable)return true;
 const control=[...$('amplFormBody').querySelectorAll('[data-fecha-carta]')].find(el=>
  !el.disabled&&!el.closest('[data-doc]')?.hidden&&el.validity.badInput);
 if(!control)return true;
 formAlert('Complete la fecha del documento o deje el campo vacío.','error',control.dataset.k);
 return false;
}
function switchStage(next){
 if(!registro||registro.mod!=='OM5'||saving||registro.postSaveLocked)return;
 if(!Number.isInteger(next)||next<0||next>=ETAPAS.length||next===registro.stage)return;
 if(!fechasCompletasOM5_())return;
 const old=registro;
 captureStage();
 const scrollPanel=$('amplModal')?.querySelector('.hd-ampl-panel');
 // En el acceso desde Revisar, solo la etapa 2 (índice 1) conserva edición.
 // Las demás etapas se reconstruyen en consulta, sin perder los borradores de revisión.
 open(old.id,next,old.reviewMode?true:old.editor25,old.drafts,old.pendingFiles,old.baselines,old.expandedDocs,old.postSaveNew,old.reviewMode,old.retired);
 if(scrollPanel)scrollPanel.scrollTop=0;
}
function renderStageTabs(){
 const nav=$('amplStageTabs');if(!nav)return;
 if(curso!=='OM5'){nav.hidden=true;nav.innerHTML='';return;}
 nav.hidden=false;
 nav.innerHTML=ETAPAS.map(([title],i)=>'<button type="button" class="hd-ampl-stage-tab '+(i===registro.stage?'is-active':'')+'" '+(i===registro.stage?'aria-current="step"':'')+' onclick="Ampliaciones.switchStage('+i+')">'+(i+1)+'. '+safe(title)+'</button>').join('');
}

/* REV08: formularios compactos según estructura real de Google Sheets. */
function open(rid,stage=0,editable=false,carriedDrafts=null,carriedFiles=null,carriedBaselines=null,carriedExpandedDocs=null,carriedPostSaveNew=false,reviewMode=false,retired=new Set()){
 const editor25=editable;
 if(curso==='OM5'&&stage===1&&!window.HDMenu214?.manage('revision-om5'))editable=false;
 // Modo Revisar: exclusivamente la etapa 2 (índice 1) es editable.
 // La bandera se conserva al navegar entre etapas y al volver a la etapa 2.
 if(reviewMode){
  if(curso!=='OM5'||reviewMode.id!==rid||!window.HDMenu214?.canTab('revision-om5')||!reviewMode.valid())throw Error('Sin permiso de revisión OM5.');
  editable=stage===1&&window.HDMenu214.manage('revision-om5');
 }
 let row=rid?(reviewMode?reviewMode.data:sheet(curso)).registros.find(r=>id(r)===rid):null;
 if(rid&&!row){update('Expediente no disponible.');return;}
 if(montaje209()&&editable&&!reviewMode){if(curso!=='OM5'||!rid){update('Sin permiso de edición.');return;}if(stage!==3&&!carriedDrafts)stage=3;if(key(get(row,sheet(curso).headers,'EstadoInspeccionVentas'))!=='conforme'){update('La inspección debe estar conforme antes de editar montaje.');aviso171('La inspección debe estar conforme antes de editar montaje.','warning');return;}}else if(!reviewMode&&editable&&!edit()){update('Sin permisos de edición.');return;}
 const drafts=carriedDrafts||{},pendingFiles=carriedFiles||{},baselines=carriedBaselines||{};
 const expandedDocs=carriedExpandedDocs||{};
 const displayRow={...(row||{}),...Object.assign({},...Object.values(drafts))};
 registro={editor25,retired,id:rid||'',version:row?row.__HD_VERSION:0,editable:!!editable,stage,row:displayRow,originalRow:row||{},mod:curso,drafts,pendingFiles,baselines,expandedDocs,postSaveNew:!!carriedPostSaveNew,reviewMode};
 // REV213: conservar la sesión de edición y los borradores al navegar en consulta.
 if(montaje209()&&stage!==3)editable=false;
 const isNewOM5Entry=curso==='OM5'&&stage===0&&(!rid||!editable||registro.postSaveNew);
 const isOM5Consulta=curso==='OM5'&&!!rid&&!editable;
 const isOM5Registro=curso==='OM5'&&stage===0;
 $('amplModal')?.classList.toggle('hd-om5-entry',isNewOM5Entry);
 $('amplModal')?.classList.toggle('hd-om5-consulta',isOM5Consulta);
 $('amplModal')?.classList.toggle('hd-om5-postsave-new',curso==='OM5'&&registro.postSaveNew);
 $('amplModal')?.classList.toggle('hd-om5-consolidated',curso==='OM5');
 // REV101: diseño únicamente del formulario Nuevo expediente UIA.
 $('amplModal')?.classList.toggle('hd-uia-new-entry',curso==='UIA');
 $('amplModal')?.classList.toggle('hd-uia-edit-entry',curso==='UIA'&&!!rid&&!!editable&&!registro.postSaveNew);
 $('amplModal')?.classList.toggle('hd-uia-consulta',curso==='UIA'&&!!rid&&!editable);
 $('amplModal')?.classList.remove('hd-uia-saved-locked');
 // REV66: identificar la etapa para compactar únicamente el formulario OM5.
 for(let i=0;i<5;i++)$('amplModal')?.classList.toggle('hd-om5-stage-'+i,curso==='OM5'&&stage===i);
 const hs=fieldsByStage(curso,stage),all=formSheet267(curso).headers,ui=$('amplFormBody');
 renderStageTabs();
 $('amplFormTitle').textContent=curso==='UIA'&&registro.postSaveNew?'Nuevo expediente':rid?(editable?'Editar expediente':'Consultar expediente'):'Nuevo expediente';
 // Etiquetas legibles incluso cuando la hoja opcional EtiquetasOM5 no está disponible.
 const uiLabels={
  solicitante:'Solicitante',nombresector:'Nombre del sector',suministro:'Suministro',
  tiposuministro:'Tipo de suministro',iniciativaobra:'N.º de iniciativa de obras',
  observacionesobras:'Dirección de notificación',uuee:'Unidad empresarial (UUEE)',
  departamento:'Departamento',provincia:'Provincia',distrito:'Distrito',
  alimentador:'Alimentador',
  clientescaptar:'Clientes a captar',memoenviogtmasivo:'Memorando masivo de envío a Gerencia Técnica',
  modalidad:'Modalidad',fechaprogramadaejecucionumd:'Fecha programada',
  tipoom:'Tipo de orden de montaje',nroom:'N.º de orden de montaje',
  fechaejecucionumd:'Fecha de ejecución UMD',fechaejecutacionumd:'Fecha de ejecución UMD',estadoumd:'Estado UMD',
  clientescaptados:'Clientes captados',obscaptacionclientes:'Observaciones de captación de clientes',
  estadocaptacionclientes:'Estado de captación de clientes',
  estadoexpventas:'Estado del expediente',estadoinspeccionventas:'Estado de la inspección',
  memoenvioindividualgt:'Memorando individual de envío a Gerencia Técnica'
 };
 const grouped=new Set();
 // Ocultar solo los campos que se renderizan en filas agrupadas; nunca eliminar sus valores reales.
 if(stage===0||curso==='UIA'){
  for(const prefix of ['NroSolicitud','FechaSolicitud','NroResolución','FechaResolucion'])for(let j=1;j<=6;j++){
   const col=field(all,prefix,j);if(col)grouped.add(col);
  }
 }
 if(curso==='UIA')for(let j=1;j<=5;j++){const col=field(all,'MemorandoGC',j);if(col)grouped.add(col);}
 if(curso==='OM5'&&stage===1)for(let j=1;j<=3;j++)for(const prefix of ['ObsExpediente','MemoObsGC']){const col=field(all,prefix,j);if(col)grouped.add(col);}
 if(curso==='OM5'&&stage===2)for(let j=1;j<=3;j++)for(const prefix of ['ObsInspecciones','MemoObsInspGC']){const col=field(all,prefix,j);if(col)grouped.add(col);}
 // El memorando individual pertenece a Montaje, no a Inspección.
 const memoIndividual=curso==='OM5'&&stage===3?head(all,'MemoEnvioIndividualGT'):null;
 if(memoIndividual)grouped.add(memoIndividual);
 const out=[];
 hs.forEach(h=>{
  if(key(h)==='item'||grouped.has(h)||(curso==='OM5'&&/^fechamemo(?:obsgc[1-3]|obsinspgc[1-3]|envioindividualgt|respgc|respuestagc|inspeccionrespuestagc|respuestainspecciongc)$/.test(key(h))))return;
  let value=displayRow[h]??'';
  if(curso==='UIA'&&!rid&&key(h)==='estadoactual')value='Pendiente';
  if(curso==='OM5'&&editable&&OM5_ESTADOS_INICIALES_.includes(key(h))&&!String(value??'').trim()&&om5PendienteInicial_(displayRow,row,rid,pendingFiles))value='Pendiente';
  out.push(`<label class="hd-ampl-label"><span>${safe(uiLabels[key(h)]||formSheet267(curso).etiquetas?.[key(h)]||h)}</span>${fieldInput(h,value,editable&&(!montaje209()||montajeCampo209(h)))}</label>`);
 });
 if(stage===0||curso==='UIA'){
  out.push('<section class="hd-ampl-doc-group"><h4>Solicitudes</h4><div class="hd-ampl-doc-list" id="amplRequests"></div></section>');
  if(curso==='OM5')out.push('<section class="hd-ampl-doc-group hd-om5-resolutions"><div class="hd-om5-section-head"><h4>Resoluciones</h4></div><div class="hd-ampl-doc-list" id="amplResolutions"></div></section>');
 }
 if(curso==='UIA')out.push('<section class="hd-ampl-doc-group"><h4>Memorandos GC — sin fecha</h4><div class="hd-ampl-doc-list" id="amplMemosGC"></div></section>');
 if(curso==='OM5'&&stage===1)out.push('<section class="hd-ampl-doc-group"><h4>Observaciones al Expediente</h4><div class="hd-ampl-doc-list" id="amplObsExp"></div></section>');
 if(curso==='OM5'&&stage===2)out.push('<section class="hd-ampl-doc-group"><h4>Observaciones de inspección de campo</h4><div class="hd-ampl-doc-list" id="amplObsInsp"></div></section>');
 if(memoIndividual){
  out.push('<section class="hd-ampl-doc-group hd-ampl-memo-individual"><h4>Memorando de envío individual a la Gerencia Técnica</h4><div class="hd-ampl-doc-list"><div class="hd-ampl-doc hd-ampl-single-doc"><label class="hd-ampl-doc-cell"><span>Número de memorando</span>'+fieldInput(memoIndividual,displayRow[memoIndividual]??'',editable&&!montaje209())+'</label>'+inlineUpload(memoIndividual,editable&&!montaje209())+'</div></div></section>');
 }
 ui.innerHTML=out.join('');
 if(curso==='OM5'&&editable&&stage>0&&om5PendienteInicial_(displayRow,row,rid,pendingFiles)){
  for(const status of ui.querySelectorAll('[data-k]')){
   if(OM5_ESTADOS_INICIALES_.includes(key(status.dataset.k))&&!String(displayRow[status.dataset.k]??'').trim()&&status.value==='Pendiente'){status.dataset.hdAutoPendiente='1';status.addEventListener('change',()=>{delete status.dataset.hdAutoPendiente;});}
  }
 }
 // REV61: ingreso OM5: agrupar los campos ya existentes sin clonar inputs,
 // sin cambiar nombres de columna, datos, validaciones ni guardado.
 if(isOM5Registro){
  const groups=[
   {title:'Datos generales del expediente',icon:'fa-clipboard-list',fields:['Solicitante','NombreSector','Suministro','TipoSuministro','IniciativaObra','ObservacionesObras']},
   {title:'Ubicación y datos comerciales',icon:'fa-location-dot',fields:['UUEE','Departamento','Provincia','Distrito','Alimentador','ClientesCaptar']}
  ];
  const firstLabel=ui.querySelector('.hd-ampl-label');
  for(const group of groups){
   const sectionEl=document.createElement('section');sectionEl.className='hd-om5-form-section';
   sectionEl.innerHTML='<h3><i class="fa-solid '+group.icon+'" aria-hidden="true"></i> '+group.title+'</h3><div class="hd-om5-field-grid"></div>';
   const dest=sectionEl.querySelector('.hd-om5-field-grid');
   for(const wanted of group.fields){
    const label=[...ui.querySelectorAll(':scope > .hd-ampl-label')].find(el=>key(el.querySelector('[data-k]')?.dataset.k)===key(wanted));
    if(label)dest.appendChild(label);
   }
   if(dest.children.length){
    if(group===groups[0])ui.insertBefore(sectionEl,ui.firstElementChild);
    else{const requests=ui.querySelector('#amplRequests')?.closest('.hd-ampl-doc-group');if(requests)ui.insertBefore(sectionEl,requests);else ui.appendChild(sectionEl);}
   }
  }
 }


 // REV76: orden visual aprobado para etapas 2-5, sin alterar el campo
 // real data-k, el orden de las columnas de Sheets ni la lógica de guardado.
 // Los controles se MUEVEN (no se clonan); cada campo sigue siendo único.
 if(curso==='OM5' && stage>0){
  const originalLabels=[...ui.querySelectorAll(':scope > .hd-ampl-label')];
  const remaining=new Set(originalLabels);
  const originalDocs=[...ui.querySelectorAll(':scope > .hd-ampl-doc-group')];
  const rendered=[];
  function section(title,icon,labels,columns=3){
   if(!labels.length)return;
   const node=document.createElement('section');
   node.className='hd-om5-form-section hd-om5-stage-section hd-om5-ordered-section';
   const heading=document.createElement('h3');
   const i=document.createElement('i');i.className='fa-solid '+icon;i.setAttribute('aria-hidden','true');
   heading.append(i,document.createTextNode(' '+title));
   const grid=document.createElement('div');grid.className='hd-om5-field-grid';
   grid.style.setProperty('--hd-om5-stage-cols',String(columns));
   if(stage===1&&columns===1)grid.classList.add('hd-om5-review-choice');
   labels.forEach(label=>{remaining.delete(label);grid.appendChild(label);});
   node.append(heading,grid);rendered.push(node);
  }
  function take(...names){
   const wanted=new Set(names.map(key));
   return originalLabels.filter(label=>remaining.has(label)&&wanted.has(key(label.querySelector('[data-k]')?.dataset.k)));
  }
  function matches(re){
   return originalLabels.filter(label=>remaining.has(label)&&re.test(key(label.querySelector('[data-k]')?.dataset.k||'')));
  }
  function group(name){const el=originalDocs.find(node=>!!node.querySelector('#'+name));if(el)rendered.push(el);}
  if(stage===1){
   // Observaciones GC 1-3 aparecen antes del estado de expediente.
   group('amplObsExp');
   if(window.HDPlanosOM5)rendered.push(window.HDPlanosOM5.section(editable&&!montaje209(),inlineUpload,attachmentsFor));
   section('Modalidad','fa-tags',take('Modalidad'),1);
   section('Estado del expediente','fa-clipboard-check',take('EstadoExpVentas'),1);
  }else if(stage===2){
   // Observaciones, infraestructura y por último respuesta/estado.
   group('amplObsInsp');
   section('Metrado de redes a implementar','fa-network-wired',matches(/^(redes|postes|sed)/),3);
   // REV164: reutilizar el componente documental existente, sin duplicar data-k.
   const respuestas=take(...OM5_MEMO_RESPUESTA_FIELDS_);
   if(respuestas.length){
    const doc=document.createElement('section');
    doc.className='hd-ampl-doc-group hd-ampl-memo-individual hd-ampl-memo-respuesta';
    doc.innerHTML='<h4>Memorando de respuesta al solicitante</h4><div class="hd-ampl-doc-list"></div>';
    const list=doc.querySelector('.hd-ampl-doc-list');
    for(const label of respuestas){
     const campo=label.querySelector('[data-k]').dataset.k;
     const row=document.createElement('div');
     row.className='hd-ampl-doc hd-ampl-single-doc';
     row.style.gridTemplateColumns='minmax(0,1fr) minmax(0,1.5fr)';
     remaining.delete(label);
     label.classList.add('hd-ampl-doc-cell');
     row.appendChild(label);
     row.insertAdjacentHTML('beforeend',inlineUpload(campo,editable));
     list.appendChild(row);
    }
    rendered.push(doc);
   }
   section('Estado de la inspección','fa-clipboard-check',take('EstadoInspeccionVentas'),1);
  }else if(stage===3){
   // Memorando individual con su archivo, masivo, fechas, OM y estado.
   const individual=originalDocs.find(node=>node.classList.contains('hd-ampl-memo-individual'));
   if(individual)rendered.push(individual);
   section('Memorandos a Gerencia Técnica','fa-envelope',
    take('MemoEnvioGTmasivo'),3);
   // Etapa 4: cuatro campos en una sola fila, conservando sus columnas reales.
   // La base vigente usa 'FechaEjecutacionUMD' (ortografía histórica).
   // Se aceptan ambas denominaciones sin cambiar los datos de Sheets.
   const programa=take('FechaProgramadaEjecucionUMD','TipoOM','NroOM');
   const ejecucion=take('FechaEjecutacionUMD','FechaEjecucionUMD');
   section('Programación y orden de montaje','fa-calendar-days',
    [...programa,...ejecucion],4);
   section('Ejecución y estado UMD','fa-screwdriver-wrench',
    take('EstadoUMD'),1);
  }else if(stage===4){
   section('Captación de clientes','fa-users',take('ClientesCaptados'),1);
   section('Observaciones de captación','fa-pen-to-square',take('ObsCaptacionClientes'),1);
   section('Estado de captación','fa-clipboard-check',take('EstadoCaptacionClientes'),1);
  }
  // No descartar jamás campos nuevos/desconocidos procedentes de la base.
  // Se mantienen en su orden original y en una última sección complementaria.
  if(remaining.size)section('Otros datos de la etapa','fa-list-check',
   originalLabels.filter(label=>remaining.has(label)),3);
  for(const doc of originalDocs)if(!rendered.includes(doc))rendered.push(doc);
  ui.replaceChildren(...rendered);
 }

 // REV63: bloqueo DOM definitivo de metrados en TODOS los formularios OM5.
 // La única pantalla autorizada para escribirlos es la ficha independiente de campo.
 if((registro?.mod||curso)==='OM5'){
  const metradoFields=new Set(['redesmt','postesmt','sed','postesbt','redesbt']);
  ui.querySelectorAll('[data-k]').forEach(el=>{
   if(!metradoFields.has(key(el.dataset.k)))return;
   el.disabled=true;
   el.setAttribute('disabled','disabled');
   el.setAttribute('aria-readonly','true');
   el.setAttribute('data-hd-metrado-readonly','1');
   el.title='Solo lectura. Este metrado se registra y modifica exclusivamente en la ficha de inspección de campo.';
   if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)el.readOnly=true;
  });
 }

 if(curso==='OM5'&&stage===3){
  const ay=[...ui.querySelectorAll('[data-k]')].find(el=>key(el.dataset.k)==='memoenviogtmasivo');
  if(ay)consultarMemoMontaje(ay,registro);
 }
 if(stage===0||curso==='UIA'){docs('sol',editable);if(curso==='OM5')docs('res',editable);}
 if(isNewOM5Entry&&editable){
  const missing=om5MissingColumns_();
  if(missing.length){
   const warning=document.createElement('div');
   warning.className='hd-ampl-schema-warning';warning.setAttribute('role','alert');
   warning.textContent='No se puede registrar todavía: la respuesta de Apps Script no incluye los campos necesarios ('+missing.slice(0,8).join(', ')+(missing.length>8?'…':'')+'). Se ha bloqueado Guardar para proteger los expedientes. No cambies nombres de columnas en Google Sheets.';
   ui.prepend(warning);
  }
 }
 if(curso==='UIA')docs('memo',editable);
 // REV101: ordenar el formulario NUEVO UIA como los 18 campos del reporte.
 // Reubica los controles originales, nunca los clona; conserva data-k, adjuntos y guardado.
 // Item/Ítem es un identificador interno: no se muestra en el formulario.
 if(curso==='UIA'){
  const labels=[...ui.querySelectorAll(':scope > .hd-ampl-label')];
  const pending=new Set(labels);
  const groups=[];
  const norm=s=>key(s);
  function pick(...aliases){
   const wanted=new Set(aliases.map(norm));
   const found=labels.find(el=>pending.has(el)&&wanted.has(norm(el.querySelector('[data-k]')?.dataset.k)));
   if(found)pending.delete(found);
   return found||null;
  }
  function namedGroup(title,icon,items,colCount=2){
   const content=items.filter(Boolean);
   if(!content.length)return;
   const el=document.createElement('section');
   el.className='hd-uia-new-section';
   const h=document.createElement('h3');
   const i=document.createElement('i');i.className='fa-solid '+icon;i.setAttribute('aria-hidden','true');
   h.append(i,document.createTextNode(' '+title));
   const grid=document.createElement('div');grid.className='hd-uia-new-grid';
   grid.style.setProperty('--uia-columns',colCount);
   content.forEach(node=>grid.appendChild(node));
   el.append(h,grid);groups.push(el);
  }
  function docGroupNode(id){return ui.querySelector('#'+id)?.closest('.hd-ampl-doc-group');}
  namedGroup('Datos generales del expediente','fa-clipboard-list',[
   pick('Nombre'),pick('Direccion','Dirección','Direcciòn')
  ]);
  const solicitudes=docGroupNode('amplRequests');if(solicitudes)groups.push(solicitudes);
  namedGroup('Ubicación y datos técnicos','fa-location-dot',[
   pick('Departamento'),pick('Provincia'),pick('Distrito'),
   pick('SED Referencia','SEDReferencia'),pick('N° Clientes','Nº Clientes','N Clientes','NroClientes')
  ],3);
  const memos=docGroupNode('amplMemosGC');if(memos)groups.push(memos);
  namedGroup('Montaje y estado','fa-screwdriver-wrench',[
   pick('Tipo de OM','TipoOM'),pick('Nro OM','NroOM','N° OM'),
   pick('FechaEjecutadoUMD','Fecha Ejecutado UMD','FechaEjecutacionUMD'),
   pick('Estado Actual','EstadoActual')
  ]);
  namedGroup('Captación de clientes','fa-users',[
   pick('Clentes Captados','Clientes Captados','ClientesCaptados'),
   pick('Estado Captación Clientes','EstadoCaptacionClientes'),
   pick('Observación Captación Clientes','ObservacionCaptacionClientes','ObsCaptacionClientes')
  ]);
  // Si la hoja posee columnas extra, conservarlas y evitar pérdida silenciosa.
  if(pending.size)namedGroup('Otros datos del expediente','fa-list-check',labels.filter(el=>pending.has(el)));
  ui.replaceChildren(...groups);
 }

 if(curso==='OM5'&&stage===1)docs('obsExp',editable);
 if(curso==='OM5'&&stage===2)docs('obsInsp',editable);
 if(curso==='OM5'&&stage>=1&&stage<=3)incluirFechasOM5_(ui,editable);
 if(curso==='OM5'&&stage===2&&rid&&window.HDInspecciones?.allowed()){
  const link=document.createElement('button');link.type='button';link.className='hd-ampl-add';link.style.cssText='margin:8px 0;padding:10px;background:#17396f;color:white;border-radius:8px';link.textContent='Consultar inspección de campo vinculada';
  link.onclick=async()=>{try{if(!await window.HDInspecciones.canLeave())return;await window.HDInspecciones.consultExpediente(String(rid),String(displayRow.NombreSector||'Expediente OM5'));}catch(e){formAlert(e.message,'error');}};ui.prepend(link);
  if(window.HDInspecciones.mostrarReferencia292){
   const box=document.createElement('section'),heading=document.createElement('h4'),note=document.createElement('div');
   box.className='hd-ampl-doc-group';
   heading.textContent='Suministro de referencia y punto de entrega';
   note.style.padding='10px 14px';
   box.append(heading,note);link.after(box);
   window.HDInspecciones.mostrarReferencia292(note,rid);
  }
 }

 // Los archivos de cada solicitud/resolución/memorando se muestran junto a su campo.
 // La sección inferior solo conserva archivos que no tienen ubicación en las etapas
 // y la carga adicional para usuarios con permiso de edición.
 renderAttachments();
 if(editable)queueMicrotask(refreshInlinePreviews);
 // Primera apertura de la etapa: capturar los valores reales del formulario.
 // Al volver a una etapa, NO se sobrescribe su referencia inicial.
 if(editable&&!Object.prototype.hasOwnProperty.call(registro.baselines,String(stage)))
  registro.baselines[String(stage)]=snapshotStage_();
 // REV92: la misma ficha de cinco etapas para consultas desde OM5 y Búsqueda Inteligente.
 // Los campos se generan deshabilitados en fieldInput/compactNumberInput; no hay
 // Guardar, Agregar, Eliminar, Adjuntar ni llamadas de escritura en esta ruta.
 // Mantener únicamente las vistas previas y descargas de documentos guardados.
 const panel=$('amplModal')?.querySelector('.hd-ampl-panel');
 const footer=panel?.querySelector(':scope > .hd-ampl-controls:last-child');
 const closeButton=footer?.querySelector('.hd-ampl-cancel');
 const saveButton=$('amplSave');
 if(closeButton){
  closeButton.innerHTML=editable?'<i class="fa-solid fa-xmark" aria-hidden="true"></i> Cancelar':'<i class="fa-solid fa-xmark" aria-hidden="true"></i> '+(curso==='UIA'?'Cerrar':'Salir');
  closeButton.setAttribute('aria-label',editable?'Cancelar edición':'Salir de la consulta');
 }
 if(saveButton){
  saveButton.hidden=!editable;
  saveButton.style.setProperty('display',editable?'':'none',editable?'':'important');
  saveButton.disabled=!!(editable&&isNewOM5Entry&&om5MissingColumns_().length);
  saveButton.textContent='Guardar';
 }
 if(footer)footer.classList.toggle('hd-om5-readonly-footer',isOM5Consulta);
 if(isOM5Consulta)window.HDObservaciones193?.mount(ui,rid);
 $('amplModal').hidden=false;
 const note=$('amplFormStatus');if(note){note.textContent='';note.hidden=true;note.dataset.type='info';}

}
function docGroup(kind){
 let h=formSheet267(curso).headers;
 const defs={
  sol:{id:'amplRequests',max:MODS[curso].sol,label:'Solicitud',number:'NroSolicitud',date:'FechaSolicitud'},
  res:{id:'amplResolutions',max:MODS[curso].res,label:'Resolución',number:'NroResolución',date:'FechaResolucion'},
  memo:{id:'amplMemosGC',max:5,label:'Memorando GC',number:'MemorandoGC'},
  obsExp:{id:'amplObsExp',max:3,label:'Observación de expediente',number:'MemoObsGC',note:'ObsExpediente'},
  obsInsp:{id:'amplObsInsp',max:3,label:'Observación de inspección',number:'MemoObsInspGC',note:'ObsInspecciones'}
 };
 let d=defs[kind];if(!d)return null;
 let rows=[];
 for(let i=1;i<=d.max;i++){
  let num=field(h,d.number,i),date=d.date?field(h,d.date,i):'',note=d.note?field(h,d.note,i):'';
  if(!num || (d.date&&!date) || (d.note&&!note))continue;
  rows.push({i,num,date,note,v:format(registro.row[num]),f:date?format(registro.row[date]):'',obs:note?format(registro.row[note]):''});
 }
 return {...d,rows,kind};
}
function compactNumberInput(fieldName,value,editable){return `<input data-k="${safe(fieldName)}" type="text" value="${safe(value)}" ${editable?'':'disabled'} autocomplete="off">`;}
/* REV53: adjuntos dentro de su etapa y campo, sin alterar la hoja OM5.
   La asociación se hace por el nombre REAL de columna (no por posición visual). */
function attachmentsFor(fieldName){
 if(!registro?.id)return [];
 const list=attachmentIndexFor(registro.mod,registro.id).byField.get(key(fieldName))||[];
 return registro.retired.size?list.filter(x=>!registro.retired.has(String(x.id))):list;
}
function isPhoneCamera(){
 const ua=navigator.userAgent||'';
 return /Android.*Mobile|iPhone|iPod|Windows Phone|Mobile.*Firefox/i.test(ua);
}
function inlineUpload(fieldName,editable){
 const files=attachmentsFor(fieldName);
 const pending=Object.values(registro?.pendingFiles||{}).flat().filter(x=>key(x.campo)===key(fieldName));
 const pendingHtml=pending.length?'<div class="hd-ampl-pending">Pendiente de guardar: '+pending.map(x=>safe(x.file.name)).join(', ')+'</div>':'';
 const isNewUIA=curso==='UIA'&&editable&&(!registro?.id||registro.postSaveNew);
 const isUIAPostSave=curso==='UIA'&&editable&&!!registro?.id&&!!registro.postSaveNew;
 const isUIAEdit=curso==='UIA'&&editable&&!!registro?.id&&!registro.postSaveNew;
 const isExec=curso==='OM5'||isNewUIA||isUIAEdit;
 // REV94: solo el editor de un expediente OM5 existente. Nuevo/Consulta/UIA intactos.
 const isOM5Edit=isExec&&editable&&!!registro?.id&&!registro.postSaveNew;
 let saved=files.length?'<div class="hd-ampl-attached-files"><strong>Archivos guardados ('+files.length+')</strong>'+files.map(x=>
  '<div class="hd-ampl-file-line"><span title="'+safe(x.nombre)+'">'+safe(x.nombre)+'</span><div class="hd-ampl-file-actions">'+(isExec?
  '<button type="button" aria-label="Ver '+safe(x.nombre)+'" title="Ver archivo" onclick="Ampliaciones.previewSaved(\''+safe(x.id)+'\')"><i class="fa-regular fa-eye" aria-hidden="true"></i></button><button type="button" aria-label="Descargar '+safe(x.nombre)+'" title="Descargar archivo" onclick="Ampliaciones.download(\''+safe(x.id)+'\')"><i class="fa-solid fa-download" aria-hidden="true"></i></button>'+(editable?'<button type="button" class="hd-ampl-delete-file" aria-label="Eliminar '+safe(x.nombre)+'" title="Eliminar archivo" onclick="Ampliaciones.removeFile(\''+safe(x.id)+'\')"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>':''):
  '<button type="button" onclick="Ampliaciones.previewSaved(\''+safe(x.id)+'\')">Ver</button><button type="button" onclick="Ampliaciones.download(\''+safe(x.id)+'\')">Descargar</button>'+(editable?'<button type="button" class="hd-ampl-delete-file" onclick="Ampliaciones.removeFile(\''+safe(x.id)+'\')">Eliminar</button>':''))+'</div></div>').join('')+'</div>':'<span class="hd-ampl-no-attachment">Sin archivo guardado</span>';
 if(!editable&&curso==='UIA'){
  // REV112: la consulta usa la misma fila documental que Nuevo expediente,
  // solo con iconos de vista previa del archivo que existe realmente.
  // Nunca se generan controles de carga, reemplazo ni eliminación.
  const eyes=files.map(x=>'<button type="button" class="hd-uia-consulta-eye" title="Vista previa del documento" aria-label="Ver documento adjunto" onclick="Ampliaciones.previewSaved(\''+safe(x.id)+'\')"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>').join('');
  return '<div class="hd-ampl-inline-attachment hd-uia-readonly-attachment">'+(eyes||'<button type="button" class="hd-uia-consulta-eye" disabled title="Sin archivo" aria-label="Sin archivo"><i class="fa-regular fa-eye" aria-hidden="true"></i></button><span class="hd-ampl-local-name">Sin archivo</span>')+'</div>';
 }
 if(!editable)return '<div class="hd-ampl-inline-attachment">'+saved+'</div>';
 if(isOM5Edit||isUIAEdit||isUIAPostSave)saved=''; // mantener una sola fila compacta al terminar Nuevo expediente UIA
 const camera=isPhoneCamera()? (isExec?'<label class="hd-ampl-camera-label" title="Tomar fotografía" aria-label="Tomar fotografía"><i class="fa-solid fa-camera" aria-hidden="true"></i><input type="file" accept="image/*" capture="environment" data-ampl-upload="'+safe(fieldName)+'" aria-label="Fotografiar documento de '+safe(fieldName)+'"></label>':'<label class="hd-ampl-camera-label">Tomar fotografía (celular)<input type="file" accept="image/*" capture="environment" data-ampl-upload="'+safe(fieldName)+'" aria-label="Fotografiar documento de '+safe(fieldName)+'"></label>'):'';
 const chooser=isExec?'<label class="hd-ampl-choose-file" title="Adjuntar PDF o imagen"><i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i><input type="file" accept=".pdf,.jpg,.jpeg,.jfif,.png,.webp,.gif" data-ampl-upload="'+safe(fieldName)+'" aria-label="Adjuntar PDF o imagen a '+safe(fieldName)+'"></label>':'<label class="hd-ampl-choose-file">Adjuntar PDF o imagen<input type="file" accept=".pdf,.jpg,.jpeg,.jfif,.png,.webp,.gif" data-ampl-upload="'+safe(fieldName)+'" aria-label="Adjuntar archivo a '+safe(fieldName)+'"></label>';
 const button=isExec?'<button type="button" class="hd-ampl-view-selected" '+((isOM5Edit||isUIAEdit||isUIAPostSave)&&files.length?'data-hd-saved-id="'+safe(files[0].id)+'" ':'')+'data-hd-view-field="'+safe(fieldName)+'" '+((isOM5Edit||isUIAEdit||isUIAPostSave)&&files.length?'':'disabled ')+'aria-label="Vista previa del archivo seleccionado" title="Selecciona un archivo para visualizarlo"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>':'<button type="button" class="hd-ampl-view-selected" data-hd-view-field="'+safe(fieldName)+'" disabled title="Selecciona un archivo para visualizarlo" aria-label="Ver archivo seleccionado">👁</button>';
 const editChooser=(isOM5Edit||isUIAEdit)&&files.length?chooser.replace('title="Adjuntar PDF o imagen"','title="Actualizar archivo (reemplazar el actual)"').replace('fa-file-arrow-up','fa-arrows-rotate').replace('Adjuntar PDF o imagen a ','Reemplazar archivo de '):chooser;
 // REV95: en Editar OM5, nada de nombres ni lista aparte. El tacho elimina SOLO adjuntos.
 // Si un campo tiene varios archivos, cada uno recibe su ojo y tacho, sin mostrar nombres.
 const editTrash=(isOM5Edit||isUIAEdit)?files.map(x=>'<button type="button" class="hd-ampl-edit-trash" title="Eliminar archivo adjunto" aria-label="Eliminar adjunto '+safe(x.nombre)+'" onclick="Ampliaciones.removeFile(\''+safe(x.id)+'\')"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>').join(''):'';
 const otherSaved=(isOM5Edit||isUIAEdit)?files.slice(1).map(x=>'<button type="button" class="hd-ampl-edit-extra-eye" title="Ver archivo adjunto" aria-label="Ver adjunto '+safe(x.nombre)+'" onclick="Ampliaciones.previewSaved(\''+safe(x.id)+'\')"><i class="fa-regular fa-eye" aria-hidden="true"></i></button>').join(''):'';
 if(curso==='UIA'||(curso==='OM5'&&!montaje209())){
  const trash='<button type="button" class="hd-ampl-edit-trash" data-om5-trash disabled aria-label="Eliminar archivo" title="Sin archivo"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>';
  const extras=files.slice(1).map(x=>'<button type="button" class="hd-ampl-edit-extra-eye" data-om5-eye="'+safe(x.id)+'" title="Ver '+safe(x.nombre)+'" aria-label="Ver '+safe(x.nombre)+'"><i class="fa-regular fa-eye"></i></button>'+trash.replace('data-om5-trash disabled','data-om5-trash="'+safe(x.id)+'"').replace(/Eliminar archivo|Sin archivo/g,()=> 'Eliminar '+safe(x.nombre))).join('');
  const nameUIA=isNewUIA?'<span class="hd-ampl-local-name" aria-live="polite">'+(files.length?safe(files[0].nombre):'Sin archivo')+'</span>':'';
  return '<div class="hd-ampl-inline-attachment hd-ampl-edit-compact" data-om5-files style="flex-wrap:wrap!important">'+editChooser+camera+button+trash+extras+nameUIA+'</div>';
 }
 const shownName=isUIAPostSave&&files.length?'Archivo guardado':'Sin archivo';
 return '<div class="hd-ampl-inline-attachment'+((isOM5Edit||isUIAEdit)?' hd-ampl-edit-compact':'')+'">'+saved+editChooser+camera+button+otherSaved+editTrash+(isExec&&!isOM5Edit&&!isUIAEdit?'<span class="hd-ampl-local-name" aria-live="polite">'+shownName+'</span>':'')+((isOM5Edit||isUIAEdit)?'':pendingHtml)+'<span class="hd-ampl-local-actions" data-preview-files></span></div>';
}

function docs(kind,editable){
 const g=docGroup(kind),container=g?$(g.id):null;if(!g||!container)return;
 if(!g.rows.length){container.innerHTML='<p class="hd-ampl-schema-warning">La estructura de columnas recibida no contiene los campos esperados para '+safe(g.label)+'. No se ha cambiado ni borrado información. Comprueba que la aplicación lea la base correcta.</p>';return;}
 // En un expediente nuevo OM5 no se solicita una resolución por defecto.
 // En edición se muestran las resoluciones ya existentes; no se pierden datos.
 // REV89: las resoluciones son opcionales SOLO antes de introducirlas.
 // Si hay valores en borradores, no deben volver a ocultarse al reconstruir el formulario.
 const populated=Math.max(0,...g.rows.filter(x=>x.v||x.f||x.obs||((kind==='obsExp'||kind==='obsInsp')&&fechaDocumentoOM5_(x.num,registro.row).valor)||attachmentsFor(x.num).length||(curso==='OM5'&&registro.pendingFiles[registro.stage]?.some(t=>key(t.campo)===key(x.num)))).map(x=>x.i));
 const reviewExpanded=registro.reviewMode&&kind==='obsExp'?Number(registro.expandedDocs?.[kind]||0):0;
 const expanded=(curso==='OM5'&&!registro.id&&registro.stage===0)?Number(registro.expandedDocs?.[kind]||0):0;
 const optionalEmptyRes=kind==='res'&&curso==='OM5'&&!registro.id&&registro.stage===0&&!populated&&!expanded;
 const maxShown=optionalEmptyRes?0:Math.min(g.rows.length,Math.max(1,populated,expanded,reviewExpanded));
 const rows=g.rows.map(r=>{
  // REV67: numerar el campo, sin repetir un título encima de cada documento.
  // Se conserva el botón de eliminación para documentos ya registrados.
  const numberLabel=(kind==='obsExp'||kind==='obsInsp')
   ?'N.º de memorando GC '+r.i
   :'Número de '+g.label.toLowerCase()+' '+r.i;
  const noteCell=r.note?`<label class="hd-ampl-doc-cell hd-ampl-note"><span>Observación ${r.i}</span>${fieldInput(r.note,r.obs,editable)}</label>`:'';
  const dateCell=r.date?`<label class="hd-ampl-doc-cell hd-ampl-date"><span>Fecha</span>${fieldInput(r.date,r.f,editable)}</label>`:'';
  const remove=registro.id&&editable&&!registro.postSaveNew&&!(curso==='OM5'||curso==='UIA')&&r.v&&['sol','res'].includes(kind)?`<button type="button" class="hd-ampl-remove" onclick="Ampliaciones.deleteDocField('${safe(r.num)}')">Eliminar documento y adjuntos</button>`:'';
  return `<div class="hd-ampl-doc" data-doc="${safe(kind)}" data-num="${r.i}" ${r.i>maxShown?'hidden':''}>
   ${noteCell}
   <label class="hd-ampl-doc-cell"><span>${safe(numberLabel)}</span>${compactNumberInput(r.num,r.v,editable)}</label>
   ${dateCell}
   ${inlineUpload(r.num,editable)}
   ${remove?'<div class="hd-ampl-doc-heading hd-ampl-doc-remove-only">'+remove+'</div>':''}
  </div>`;
 }).join('');
 const visibleCount=Math.min(maxShown,g.rows.length);
 const emptyHint=optionalEmptyRes?'<p class="hd-om5-optional-note" id="amplResEmptyHint">No es necesario registrar resoluciones. Utiliza «Agregar resolución» solo cuando corresponda.</p>':'';
 container.innerHTML=emptyHint+rows+(editable?`<div class="hd-ampl-doc-footer"><button type="button" class="hd-ampl-add" onclick="Ampliaciones.addDoc('${safe(kind)}')" ${visibleCount>=g.max?'disabled':''}>+ Agregar ${safe(g.label.toLowerCase())}</button></div>`:'');
 if(editable)container.querySelectorAll('.hd-ampl-inline-attachment').forEach(syncInlinePreview);
}
function addDoc(kind){
 if(registro?.reviewMode&&(saving||!registro.editable||kind!=='obsExp'||!registro.reviewMode.valid()))return;
 let rows=[...document.querySelectorAll('[data-doc="'+kind+'"]')],next=rows.find(e=>e.hidden);
 if(!next){update('Se alcanzó el máximo permitido para este tipo.');return;}
 next.hidden=false;
 if(registro?.reviewMode)registro.expandedDocs[kind]=Number(next.dataset.num);
 if(curso==='OM5'&&!registro.id&&registro.stage===0){
  registro.expandedDocs=registro.expandedDocs||{};
  registro.expandedDocs[kind]=Math.max(Number(registro.expandedDocs[kind]||0),Number(next.dataset.num)||0);
 }
 if(kind==='res'){$('amplResEmptyHint')?.remove();}
 const btn=next.parentElement.querySelector('.hd-ampl-add');if(btn)btn.disabled=!rows.some(e=>e.hidden);
 next.querySelector('input[data-k],textarea[data-k]')?.focus();
}
async function deleteDocField(campo){if(registro?.mod==='UIA'||curso==='UIA'||registro?.mod==='OM5'||curso==='OM5'||registro?.reviewMode||montaje209()||!registro?.id||!registro.editable)return;if(!await hdConfirm172_('¿Eliminar '+campo+' y enviar a la papelera TODOS sus adjuntos?'))return;try{let r=await api('amplDeleteDocument',{modulo:curso,expedienteId:registro.id,campo,confirmar:'ELIMINAR_DOCUMENTO'});let rid=registro.id,activeStage=registro.stage,reviewMode=registro.reviewMode;await refresh(curso,false);open(rid,activeStage,true,null,null,null,null,false,reviewMode);formAlert('Documento eliminado correctamente; '+r.adjuntos+' adjunto(s) enviados a papelera.','info');aviso171('Documento eliminado satisfactoriamente.','success',r.adjuntos+' adjunto(s) enviados a papelera.');}catch(e){formAlert('No se pudo eliminar el documento: '+e.message,'error');aviso171('No se pudo confirmar la eliminación del documento.',e.respuestaServidor?'error':'uncertain',e.message)}}
async function close(){
 if(saving){formAlert('El guardado todavía está en curso. No cierres el formulario.','info');return;}
 if((registro?.mod==='OM5'||registro?.mod==='UIA')&&registro.editable&&(!registro.id||registro.postSaveNew)){
  captureStage();
  const question=registro.id
   ?'Una parte del expediente ya se ha grabado. Los datos registrados permanecerán en la base, pero pueden quedar archivos pendientes. ¿Desea salir sin completar el registro?'
   :'El expediente no ha sido grabado. ¿Desea salir sin guardar la información?';
  if(!await hdConfirm172_(question))return;
 }else if((registro?.editable||registro?.reviewMode)&&!registro.postSaveLocked){
  captureStage();
  if(hasUnsavedChanges_()&&!await hdConfirm172_('Hay cambios sin guardar. ¿Cerrar y descartarlos?'))return;
 }
 $('amplModal').hidden=true;registro=null;
}
function collect(){let result={};$('amplFormBody').querySelectorAll('[data-k]').forEach(e=>{if(e.closest('[data-doc]')?.hidden)return;const fieldName=e.getAttribute('data-k');if(om5MetradoSoloLectura_(fieldName))return;if(registro?.mod==='UIA'&&key(fieldName)==='tipo')return;result[fieldName]=e.value.trim();});return result;}
/* REV41: guardar conserva abierto el editor y actualiza su versión antes de otro guardado. */
// Actualizar solo la ficha confirmada. Una apertura directa de Nuevo no equivale
// a haber consultado la lista completa de expedientes.
async function sincronizarGuardadoFicha(mod,r,adjuntos,incidencias){
 const actual=STORE[mod],rid=String(r.expedienteId);
 let row=r['ficha'+mod],files=null;
 if(!row||incidencias){
  const fresh=await api('amplGet',{modulo:mod,expedienteId:rid});
  row=fresh?.registros?.[0];files=fresh?.adjuntos;
  if(!Array.isArray(files))throw Error('No se pudieron verificar los adjuntos.');
  // Una consulta inmediata puede no incluir todavía una carga que Drive confirmó.
  if(mod==='UIA'&&adjuntos.length){
   const ids=new Set(files.map(a=>String(a.id)));
   files=files.concat(adjuntos.filter(a=>!ids.has(String(a.id))));
  }
 }
 if(!actual||actual!==STORE[mod]||!row||String(row.__HD_ID)!==rid||Number(row.__HD_VERSION)!==Number(r.version))
  throw Error('Actualiza la consulta para verificar la versión vigente.');
 const index=actual.registros.findIndex(v=>String(v.__HD_ID)===rid);
 const lista=actual.registros.length>0||actual.consultaLigera!==undefined;
 if(index>=0&&Number(actual.registros[index].__HD_VERSION)>Number(r.version))throw Error('Existe una versión más reciente.');
 if(lista){
  if(mod==='OM5'&&index>=0)conservarGT_(row,actual.registros[index]);
  if(index<0)actual.registros.push(row);else actual.registros[index]=row;
  const prev=actual.adjuntos||[];
  actual.adjuntos=files?prev.filter(v=>String(v.expedienteId)!==rid).concat(files):prev.concat(adjuntos);
  NAV[mod].selected=rid;
 }
 FICHA_CACHE[mod].delete(rid);
 invalidateAttachmentIndex(mod);
 if(activeAmplModule()===mod){
  if(lista)render(mod);
  else update('Presiona Consultar para cargar los expedientes '+mod+'.');
 }
}
async function save(){
 if(saving)return;
 if(!registro?.editable||registro.postSaveLocked||(montaje209()&&registro.stage!==3))return; // Consulta y alta UIA finalizada: nunca permitir segundo guardado.
 const review=registro.reviewMode;
 const send=review?review.request:api;
 const rapido=(registro.mod==='OM5'||registro.mod==='UIA')&&!review&&!montaje209();
 const archivosConfirmados=[];
 const estiloOriginal=rapido?$('amplSave')?.getAttribute('style'):null;
 const button=$('amplSave');
 let savedOnServer=false,serverResult=null;
 try{
  $('amplFormBody').querySelectorAll('.hd-ampl-invalid').forEach(el=>{el.classList.remove('hd-ampl-invalid');el.removeAttribute('aria-invalid');});
  if(!fechasCompletasOM5_())return;
  captureStage();
  const payload={...Object.assign({},...Object.values(registro.drafts))},mod=registro.mod,isNew=!registro.id;
  if(montaje209()){for(const k of Object.keys(payload))if(!montajeCampo209(k))delete payload[k];registro.pendingFiles={};}
  const om5NewFlow=mod==='OM5'&&(isNew||!!registro.postSaveNew);
  // REV111: UIA aplica la misma secuencia de alta segura, sin afectar OM5 ni ediciones.
  const uiaNewFlow=mod==='UIA'&&(isNew||!!registro.postSaveNew);
  const newEntryFlow=om5NewFlow||uiaNewFlow;
  // REV113: solo EDITAR expediente existente OM5; los nuevos ya tienen su propio flujo.
  const om5EditFlow=mod==='OM5'&&!newEntryFlow&&!isNew;
  const uiaEditFlow=mod==='UIA'&&!newEntryFlow&&!isNew;
  const om5CompleteFlow=newEntryFlow||om5EditFlow||uiaEditFlow;
  const validation=validateBeforeSave(payload,mod,isNew);
  if(validation){formAlert(validation.message,'error',validation.field);aviso171(validation.message,'error');return;}
  const currentStage=registro.stage;
  const fileGroups=Object.entries(registro.pendingFiles).flatMap(([stage,arr])=>(arr||[]).map(item=>({...item,stage:Number(stage)})));
  if(review&&(!review.valid()||mod!=='OM5'||isNew||registro.stage!==1||
     Object.keys(payload).some(k=>!review.isField(k))||
     fileGroups.some(x=>x.stage!==1||(!review.isMemo(x.campo)&&!window.HDPlanosOM5?.isPlan(x.campo)))))
   throw Error('Solo puedes guardar los datos de Revisión de expediente.');
  // REV94: registrar adjuntos anteriores ANTES de subir los nuevos, solo en Editar OM5.
  const replaceIds=new Map();
  if(!isNew)for(const {campo} of fileGroups){
   const visible=attachmentsFor(campo);
   if(mod==='OM5'||mod==='UIA'){
    // Si ya se retiró un archivo de este campo, conservar los demás.
    const removed=attachmentIndexFor(mod,registro.id).byField.get(key(campo))?.some(x=>registro.retired.has(String(x.id)));
    if(!removed&&visible.length)replaceIds.set(key(campo),[String(visible[0].id)]);
   }else if(!registro.postSaveNew)replaceIds.set(key(campo),visible.map(x=>String(x.id)));
  }
  // Rechazar adjuntos inválidos antes de crear el expediente.
  for(const {file} of fileGroups){
   if(om5CompleteFlow&&(!file||!file.size))throw Error('Archivo vacío o no seleccionado.');
   if(file.size>10*1024*1024)throw Error('Archivo mayor de 10 MB: '+file.name);
   if(om5CompleteFlow&&!/\.(pdf|jpg|jpeg|jfif|png|webp|gif)$/i.test(file.name||''))
    throw Error('Formato de archivo no permitido: '+(file.name||'Sin nombre')+'.');
  }
  saving=true;if(button){
   button.disabled=true;
   if(rapido){
    button.setAttribute('aria-busy','true');
    if(mod==='UIA')button.style.setProperty('cursor','wait','important');
    button.style.setProperty('background','#1555a8','important');
    button.style.setProperty('color','#fff','important');
    button.style.setProperty('opacity','1','important');
    button.innerHTML='<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Procesando...';
   }else button.textContent='Guardando…';
  }
  update('Guardando expediente. Permanece en este formulario.');
  const r=await send('amplSave',{modulo:mod,...(rapido?{['guardado'+mod]:'ficha'}:{}),expedienteId:registro.id,version:registro.version,datos:JSON.stringify(payload),...(mod==='OM5'?{om5AdjuntosEtapasPosteriores:fileGroups.some(a=>!window.HDPlanosOM5?.isPlan(a.campo)&&(a.stage>0||!om5RegistroCampo_(a.campo)))?'SI':'NO'}:{})});
  if(mod==='OM5'&&r?.estadosOM5Automaticos){for(const [k,v] of Object.entries(r.estadosOM5Automaticos)){const actual=head(sheet(mod).headers,k);if(actual&&OM5_ESTADOS_INICIALES_.includes(key(actual)))payload[actual]=v;}}
  else if(mod==='OM5'&&r?.estadoExpedienteAutomatico){const k=head(sheet(mod).headers,'EstadoExpVentas');if(k)payload[k]=r.estadoExpedienteAutomatico;}
  if(!r||!r.expedienteId)throw Error('El servidor no confirmó el ID del expediente. Consulta la lista antes de reintentar.');
  savedOnServer=true;serverResult=r;
  if(newEntryFlow)registro.postSaveNew=true; // Conservar la procedencia de un registro nuevo si hay guardado parcial.
  // Actualizar el token de control de concurrencia antes de otra edición.
  registro.id=r.expedienteId;registro.version=r.version;
  const failed=[],replaceWarnings=[],unlink=new Set(registro.retired);
  const replacedFields=new Set();
  // Preparar como máximo un archivo por adelantado, manteniendo el orden de las escrituras.
  const preparar=i=>fileToBase64(fileGroups[i].file).then(base64=>({base64}),error=>({error}));
  let siguiente=rapido&&fileGroups.length?preparar(0):null;
  for(let i=0;i<fileGroups.length;i++){
   const {campo,file,stage}=fileGroups[i];update('Guardado confirmado. Subiendo archivo '+(i+1)+' de '+fileGroups.length+': '+file.name);
   try{
    const lectura=siguiente;
    siguiente=rapido&&i+1<fileGroups.length?preparar(i+1):null;
    const data=lectura?await lectura:{base64:await fileToBase64(file)};
    if(data.error)throw data.error;
    const uploadedResult=await send('amplUpload',{modulo:mod,expedienteId:r.expedienteId,campo,nombre:file.name,base64:data.base64});
    if((rapido||mod==='UIA')&&uploadedResult?.id)archivosConfirmados.push({id:uploadedResult.id,expedienteId:r.expedienteId,campo,nombre:uploadedResult.nombre||file.name,mime:file.type});
    if((mod==='OM5'||mod==='UIA')&&!uploadedResult?.id)throw Error('No se confirmó el archivo nuevo.');
    if(review){
     if(!uploadedResult?.id)throw Error('No se confirmó el adjunto de revisión.');
     review.data.adjuntos=review.data.adjuntos.concat({id:uploadedResult.id,expedienteId:review.id,campo,nombre:uploadedResult.nombre||file.name});
    }
    // Retirar el adjunto anterior SOLO tras confirmación de la subida.
    if(!replacedFields.has(key(campo))){
     replacedFields.add(key(campo));
     for(const oldId of (replaceIds.get(key(campo))||[])){
      unlink.add(oldId);
     }
    }
   }catch(e){failed.push({campo,file,stage,error:e.message});}
  }
  if((mod==='OM5'||mod==='UIA')&&unlink.size){
   if(failed.length){
    registro.retired=unlink;
    replaceWarnings.push('Falló una carga. Los retiros siguen pendientes en este formulario. Los vínculos anteriores continúan activos hasta guardar correctamente.');
   }else try{
    const ack=await send(mod==='UIA'?'amplUnlinkUIA':'amplUnlinkOM5',{modulo:mod,expedienteId:r.expedienteId,version:r.version,adjuntos:JSON.stringify([...unlink])});
    if(ack?.desvinculados!==unlink.size)throw Error('No se confirmó el cambio.');
    const data=formSheet267(mod);
    data.adjuntos=data.adjuntos.filter(x=>!unlink.has(String(x.id)));
    FICHA_CACHE[mod].clear();
    invalidateAttachmentIndex(mod);
    registro.retired.clear();
   }catch(err){replaceWarnings.push('Verifica los vínculos antes de reintentar. '+err.message);}
  }
  // Solo los adjuntos fallidos podrán reintentarse; no reenviar los confirmados.
  const unresolvedFiles={};
  if(om5CompleteFlow)for(const entry of failed)(unresolvedFiles[entry.stage]||(unresolvedFiles[entry.stage]=[])).push({campo:entry.campo,file:entry.file});
  if(om5CompleteFlow)registro.pendingFiles=unresolvedFiles;
  const note=mod==='UIA'?'Grabación satisfactoria':'Expediente guardado correctamente.'+(fileGroups.length?' '+(fileGroups.length-failed.length)+' archivo(s) adjuntados.':'');
  // Leer datos frescos sin cerrar la ventana; la versión y los adjuntos quedan actualizados.
  let refreshed=false;
  const incidencias=!!(failed.length||replaceWarnings.length||r.advertencias?.length);
  try{
   // Si un alta directa queda incompleta sin lista local, recuperar el contexto
   // completo para poder reintentar sin publicar una lista parcial.
   if(rapido&&(!incidencias||STORE[mod]?.registros?.length||STORE[mod]?.consultaLigera!==undefined)){
    await sincronizarGuardadoFicha(mod,r,archivosConfirmados,incidencias);
    refreshed=true;
   }else if(review){
    const fresh=await review.read();
    if(Number(fresh.registros[0].__HD_VERSION)<Number(r.version))throw Error('No se pudo verificar la versión grabada.');
    review.data=normalizeReadData_('OM5',fresh);
    syncReview267(review);
    const state=get(review.data.registros[0],review.data.headers,'EstadoExpVentas');
    review.report(state);
    refreshed=true;
   }else{
    const fresh=await api('amplRead',{modulo:mod,...(mod==='OM5'?{incluirGT:'1'}:{})});
    if(!fresh||!Array.isArray(fresh.registros))throw Error('No se pudo actualizar la lista.');
    STORE[mod]=normalizeReadData_(mod,{...fresh,_metaLoaded:true});
    FICHA_CACHE[mod].clear();
    invalidateAttachmentIndex(mod);
    // UIA: si la lectura inmediata no refleja todavía un archivo confirmado,
    // conservar su referencia real devuelta por amplUpload para habilitar Vista previa.
    if(mod==='UIA'&&archivosConfirmados.length){
     const current=Array.isArray(STORE[mod].adjuntos)?STORE[mod].adjuntos:[];
     const ids=new Set(current.map(a=>String(a.id)));
     for(const a of archivosConfirmados)if(!ids.has(String(a.id))){current.push(a);ids.add(String(a.id));}
     STORE[mod].adjuntos=current;
     invalidateAttachmentIndex(mod);
    }
    refreshed=true;
    NAV[mod].selected=r.expedienteId;
    if(activeAmplModule()===mod){curso=mod;render(mod);}
   }
  }catch(e){
   // El guardado ya está confirmado: nunca reenviarlo automáticamente.
   update(note+' No se pudo refrescar la lista: '+e.message);
  }
  if(refreshed){
   curso=mod;
   // En OM5 y UIA sin incidencias el formulario se cierra a continuación.
   if(!rapido||incidencias)open(r.expedienteId,currentStage,true,null,om5CompleteFlow?unresolvedFiles:null,null,null,isNew||registro.postSaveNew,registro.reviewMode,failed.length?registro.retired:new Set());
  }else{
   // Mantener el editor activo y su versión; descartar los cambios ya guardados.
   if(review){
    Object.assign(review.data.registros[0],payload,{__HD_VERSION:r.version});
    review.report(get(review.data.registros[0],review.data.headers,'EstadoExpVentas'));
    syncReview267(review);
    // Si falló la relectura, descartar los selectores ya subidos y conservar solo los pendientes.
    if(review.valid())open(review.id,1,true,null,unresolvedFiles,null,null,false,review);
   }
   registro.row={...registro.row,...payload};registro.originalRow={...registro.row};registro.drafts={};
   registro.pendingFiles=om5CompleteFlow?unresolvedFiles:{};
   if(!review&&unlink.size){registro.postSaveLocked=true;registro.retired.clear();replaceWarnings.push('Cierra el formulario y vuelve a consultar para verificar los adjuntos.');}
  }
  // REV113: Editar OM5 confirma y cierra únicamente cuando el servidor ha guardado
  // los datos, todos los adjuntos se procesaron y la nueva lectura se confirmó.
  // Con errores, advertencias o carga parcial conserva abierta la misma ficha.
  if(om5CompleteFlow&&refreshed&&!failed.length&&!replaceWarnings.length&&!(r.advertencias||[]).length){
   aviso171((isNew?'Expediente '+mod+' registrado':'Expediente '+mod+' actualizado')+' satisfactoriamente.','success',fileGroups.length?fileGroups.length+' archivo(s) adjuntado(s).':'');
   const modal=$('amplModal');
   if(modal)modal.hidden=true;
   registro=null;
   return;
  }
  if(failed.length||replaceWarnings.length){
   const detail=failed.map(x=>x.file.name+': '+x.error).concat(replaceWarnings).join('\n');
   formAlert((uiaEditFlow?'Se guardaron los cambios, pero quedan adjuntos pendientes.':mod==='UIA'?'Expediente registrado, pero faltan archivos por adjuntar.':om5EditFlow?'Se guardaron los cambios, pero quedan adjuntos pendientes.':note)+' Revisa los archivos indicados antes de volver a guardar; no repitas una subida confirmada:\n'+detail,'error');
  }else{
   formAlert(review?note+' Verifica la revisión antes de volver a guardar.':uiaEditFlow?'No se pudo confirmar la actualización completa. Comprueba las advertencias antes de salir.':mod==='UIA'?'Grabación satisfactoria':note+' Puedes continuar editando cualquier etapa o pulsar Cerrar.','info');
  }
  if(r.advertencias?.length)formAlert(note+'\nAdvertencias: '+r.advertencias.join(' | '),'info');
  if(failed.length||replaceWarnings.length||r.advertencias?.length||!refreshed){aviso171('El expediente fue guardado, pero el proceso no se completó totalmente.','warning',[...failed.map(x=>x.file.name+': '+x.error),...replaceWarnings,...(r.advertencias||[]),...(!refreshed?['No se pudo actualizar la lista. Verifica antes de repetir.']:[])].join('\n'));}
  else aviso171((isNew?'Expediente '+mod+' registrado':'Expediente '+mod+' actualizado')+' satisfactoriamente.','success');
  // UIA y OM5 cierran el alta únicamente después de confirmar todos los adjuntos.
  // La edición ordinaria de UIA conserva el comportamiento anterior.
 }catch(e){
  const msg=(e&&e.message)||String(e);
  formAlert((savedOnServer?'El expediente se guardó, pero ocurrió un problema adicional; no repitas el guardado sin verificarlo. ':'No se pudo guardar. ')+msg,'error');aviso171(savedOnServer?'Expediente guardado con incidencias.':'No se pudo confirmar el guardado.',savedOnServer?'warning':e.respuestaServidor?'error':'uncertain',msg); 
 }finally{saving=false;if(button){if(rapido&&button.hasAttribute('aria-busy')){
   button.removeAttribute('aria-busy');
   if(estiloOriginal==null)button.removeAttribute('style');else button.setAttribute('style',estiloOriginal);
  }
  button.disabled=!!registro?.postSaveLocked;button.textContent='Guardar';}}
}
/* REV108: solo NUEVO expediente UIA guardado satisfactoriamente.
   Congela los mismos controles ya renderizados: no convierte a Consulta/Editar,
   no reconstruye el DOM ni deshabilita los ojos de vista previa. */
function lockSavedNewUIA(){
 if(!registro||registro.mod!=='UIA'||!registro.postSaveNew)return;
 registro.postSaveLocked=true;
 const modal=$('amplModal'),body=$('amplFormBody');
 if(!modal||!body)return;
 modal.classList.add('hd-uia-saved-locked');
 body.querySelectorAll('input,select,textarea').forEach(el=>{el.disabled=true;});
 body.querySelectorAll('button').forEach(el=>{
  // Los botones de vista previa son los únicos interactivos en el formulario.
  const preview=el.classList.contains('hd-ampl-view-selected')||
    el.classList.contains('hd-ampl-edit-extra-eye')||
    !!el.closest('.hd-ampl-file-actions')&&/ver|descargar/i.test(el.textContent||el.getAttribute('title')||'');
  if(!preview)el.disabled=true;
 });
 const footer=modal.querySelector('.hd-ampl-panel > .hd-ampl-controls:last-child');
 const saveBtn=$('amplSave');
 if(saveBtn){saveBtn.hidden=true;saveBtn.style.setProperty('display','none','important');saveBtn.disabled=true;}
 const exit=footer?.querySelector('.hd-ampl-cancel');
 if(exit){exit.innerHTML='<i class="fa-solid fa-xmark" aria-hidden="true"></i> Salir';exit.setAttribute('aria-label','Salir del expediente registrado');}
}

/* Los adjuntos mostrados en las fichas de cada etapa NO se vuelven a listar abajo.
   Se conserva acceso a adjuntos de otros campos y la carga adicional en edición. */
const OM5_MEMO_RESPUESTA_FIELDS_=['MemoRespuestaGC','MemoRespGC','MemoInspeccionRespuestaGC','MemoRespuestaInspeccionGC'];
function inlineAttachmentFields(mod){
 const hs=formSheet267(mod).headers;
 const names=new Set();
 const add=(prefix,count)=>{for(let i=1;i<=count;i++){const h=field(hs,prefix,i);if(h)names.add(key(h));}};
 add('NroSolicitud',MODS[mod].sol);
 if(mod==='OM5'){
  for(const [field] of window.HDPlanosOM5?.catalog||[])names.add(key(field));
  add('NroResolución',2);
  add('MemoObsGC',3);
  add('MemoObsInspGC',3);
  names.add('memoenviogtmasivo');
  const individual=head(hs,'MemoEnvioIndividualGT');if(individual)names.add(key(individual));
  for(const h of fieldsByStage('OM5',2))if(OM5_MEMO_RESPUESTA_FIELDS_.some(n=>key(n)===key(h)))names.add(key(h));
 }else add('MemorandoGC',5);
 return names;
}
function renderAttachments(){
 const box=$('amplExistingAttachments'),divider=$('amplAttachmentsDivider');
 if(!box||!registro)return;
 const attachments=registro.id?attachmentIndexFor(registro.mod,registro.id).all:[];
 const inline=inlineAttachmentFields(registro.mod);
 const other=attachments.filter(x=>!registro.retired.has(String(x.id))&&!inline.has(key(x.campo)));
 const otherHtml=other.length?'<h4>Otros archivos vinculados al expediente</h4>'+other.map(x=>
  '<div class="hd-ampl-attach"><span title="'+safe(x.nombre)+'">'+safe(x.nombre)+' ('+safe(x.campo)+')</span><button type="button" onclick="Ampliaciones.previewSaved(\''+safe(x.id)+'\')">Vista previa</button><button type="button" onclick="Ampliaciones.download(\''+safe(x.id)+'\')">Descargar</button>'+
  (registro.editable&&!registro.reviewMode&&!montaje209()?'<button type="button" onclick="Ampliaciones.removeFile(\''+safe(x.id)+'\')">'+(registro.mod==='OM5'?'<i class="fa-solid fa-trash-can" aria-hidden="true"></i> ':'')+'Eliminar</button>':'')+'</div>' 
 ).join(''):'';
 // No mostrar una segunda lista de Solicitudes, Resoluciones o Memorandos:
 // su consulta, descarga y eliminación ya están disponibles junto al campo.
 // Adjuntar documentos se realiza desde el campo correspondiente.
 // El listado inferior solo se utiliza para archivos heredados u otros campos.
 box.innerHTML=otherHtml;
 const show=Boolean(otherHtml);
 box.hidden=!show;
 if(divider)divider.hidden=!show;
}

async function upload(){if(registro?.mod==='UIA'||curso==='UIA'||registro?.reviewMode||montaje209()||!registro?.id||!registro?.editable)return;let input=$('amplUploadInput'),campo=$('amplAttachmentField').value;if(!input?.files?.length)return;try{for(let file of input.files){if(file.size>10*1024*1024)throw Error('Archivo mayor de 10 MB: '+file.name);let b64=await fileToBase64(file);await api('amplUpload',{modulo:curso,expedienteId:registro.id,campo,nombre:file.name,base64:b64});}await refresh(curso,false);FICHA_CACHE[curso].clear();registro.row=sheet(curso).registros.find(r=>id(r)===registro.id);renderAttachments();formAlert('Archivos subidos correctamente.','info');aviso171('Archivos adjuntados satisfactoriamente.','success');}catch(e){formAlert('Error al subir archivo: '+e.message,'error');aviso171('No se pudo confirmar la carga completa.','uncertain',e.message+' Verifica los adjuntos antes de repetir.')}}
function fileToBase64(file){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('No se pudo leer archivo'));r.readAsDataURL(file)});}
async function download(aid){try{let parts=[],r;for(let i=0;;i++){r=await api('amplPreview',{adjuntoId:aid,parte:i});let bin=atob(r.base64),ar=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)ar[j]=bin.charCodeAt(j);parts.push(ar);if(i+1>=r.total)break;}let blob=new Blob(parts,{type:r.mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=r.nombre;a.target='_blank';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){update(hdAmplArchivoPerdido_(e)?'Archivo perdido':'No se pudo recuperar el adjunto: '+e.message)}}
// REV267. Actualizar solo el expediente ya consultado, nunca publicar una lista parcial.
function syncReview267(review){
 const data=review.data,current=STORE.OM5;
 FICHA_CACHE.OM5.clear();
 invalidateAttachmentIndex('OM5');
 if(!current||!review.valid())return;
 const index=current.registros.findIndex(r=>String(id(r))===review.id);
 if(index<0||Number(current.registros[index].__HD_VERSION)>Number(data.registros[0].__HD_VERSION))return;
 current.registros[index]=conservarGT_({...data.registros[0]},current.registros[index]);
 if(!current.consultaLigera)current.adjuntos=(current.adjuntos||[]).filter(a=>String(a.expedienteId)!==review.id).concat(data.adjuntos);
}
async function removeFile(aid){
 if(!registro?.editable||registro.mod!==curso||saving||registro.postSaveLocked||registro.reviewMode||montaje209())return;
 if(!attachmentIndexFor(registro.mod,registro.id).all.some(a=>String(a.id)===String(aid)))return;
 registro.retired.add(String(aid));
 renderAttachments();
}
async function removeExp(){if(registro?.reviewMode||!window.HDMenu214?.manage((activeAmplModule()||curso).toLowerCase()))return update('Sin permiso para eliminar expedientes.');let mod=activeAmplModule()||curso,row=sheet(mod).registros.find(r=>id(r)===NAV[mod].selected);if(!row)return update('Selecciona un expediente.');if(!await hdConfirm172_('¿Eliminar expediente '+(get(row,sheet(mod).headers,mod==='OM5'?'NombreSector':'Nombre')||'seleccionado')+' y enviar sus archivos a papelera?'))return;try{await api('amplDelete',{modulo:mod,expedienteId:id(row),confirmar:'ELIMINAR'});NAV[mod].selected='';await refresh(mod,false);update('Expediente eliminado correctamente.');aviso171('Expediente '+mod+' eliminado satisfactoriamente.','success');}catch(e){const msg=mod==='OM5'&&/^No se puede eliminar:/i.test(e.message)?e.message.replace(/^No se puede eliminar:/i,'No se puede eliminar el expediente:').replace(/: el expediente tiene/i,': tiene'):'No se pudo eliminar el expediente: '+e.message;update(msg);aviso171(msg,/^No se puede eliminar:/i.test(e.message)||e.respuestaServidor?'error':'uncertain')}}

// REV13: Vista previa local y de Drive sin modificar ni subir archivos.
let previewObjectUrl=null, previewGeneration=0, previewPdf=null, previewPage=1;
function previewModal(){return $('hdAmplPreviewModal');}
function closePreview(){previewGeneration++;if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null;}previewPdf=null;let modal=previewModal();if(modal){modal.hidden=true;$('hdAmplPreviewBody').replaceChildren();}}
function localPreview(file){if(!file)return;previewBlob(file,file.name,file.type);}
// Los adjuntos ya consultados se reutilizan dentro de la sesión (máximo 18 MB).
const previewCache=new Map();let previewCacheBytes=0;
function cacheAttachment(id,blob,name,mime){
 if(blob.size>10*1024*1024)return;
 while(previewCacheBytes+blob.size>18*1024*1024 && previewCache.size){const oldest=previewCache.keys().next().value;previewCacheBytes-=previewCache.get(oldest).blob.size;previewCache.delete(oldest);}
 previewCache.set(id,{blob,name,mime});previewCacheBytes+=blob.size;
}
// REV120: un registro con adjunto inexistente no equivale a 'Sin archivo'.
function hdAmplArchivoPerdido_(error){
 const m=String(error?.message||error||'');
 return /archivo (?:en la papelera|no disponible|no registrado|eliminado|ya no est[aá] disponible)|no se encontr[oó] (?:el )?(?:archivo|adjunto)|file not found|file does not exist|no item with (?:the )?given id|file was not found|requested entity was not found|cannot find file/i.test(m);
}
async function previewSaved(aid,leerGT=null){
 const t=++previewGeneration;
 const cached=!leerGT&&previewCache.get(aid);
 if(cached){await previewBlob(cached.blob,cached.name,cached.mime,t);return;}
 openPreview('Cargando vista previa…');
 try{
  const first=leerGT?await leerGT(0):await api('amplPreview',{adjuntoId:aid,parte:0});
  if(t!==previewGeneration)return;
  if(!first?.base64)throw Error('Respuesta incompleta del archivo.');
  const total=Number(first.total||1);if(!Number.isInteger(total)||total<1||total>100)throw Error('Número de fragmentos inválido.');
  const parts=new Array(total);let info=first,done=0;
  function collect(p,i){
   if(!p?.base64||Number(p.parte)!==i)throw Error('Fragmento incompleto: '+i);
   const b=atob(p.base64),a=new Uint8Array(b.length);for(let j=0;j<b.length;j++)a[j]=b.charCodeAt(j);parts[i]=a;done++;
   const status=$('hdAmplPreviewBody');if(status&&t===previewGeneration)status.textContent='Descargando archivo: '+Math.round(done*100/total)+' %';
  }
  collect(first,0);let next=1;
  // Descarga de tres fragmentos a la vez: reduce las esperas sin saturar Drive.
  await Promise.all(Array.from({length:Math.min(3,total-1)},async()=>{
   while(next<total){const i=next++;const p=leerGT?await leerGT(i,first.tag):await api('amplPreview',{adjuntoId:aid,parte:i});if(t!==previewGeneration)return;collect(p,i);}
  }));
  if(t!==previewGeneration)return;
  const blob=new Blob(parts,{type:info.mime||'application/octet-stream'}),name=info.nombre||'Archivo',mime=info.mime||'';
  if(!leerGT)cacheAttachment(aid,blob,name,mime);
  await previewBlob(blob,name,mime,t);
 }catch(e){if(t===previewGeneration)$('hdAmplPreviewBody').textContent=hdAmplArchivoPerdido_(e)?'Archivo perdido':'No se pudo visualizar: '+(e.message||e);}
}
function openPreview(name){const m=previewModal();if(!m)return;m.hidden=false;$('hdAmplPreviewTitle').textContent=name;$('hdAmplPreviewBody').textContent='Preparando vista previa…';$('hdAmplPreviewDownload').hidden=true;}
async function previewBlob(blob,name,mime,generation){
 if(generation===undefined)generation=++previewGeneration;
 else if(generation!==previewGeneration)return;
 openPreview(name);
 if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null;}
 const url=URL.createObjectURL(blob);previewObjectUrl=url;
 const body=$('hdAmplPreviewBody');body.replaceChildren();
 const dl=$('hdAmplPreviewDownload');dl.hidden=false;dl.href=url;dl.download=name;
 const typ=(mime||blob.type||'').toLowerCase(),ext=String(name).split('.').pop().toLowerCase();
 if(typ.startsWith('image/')||['jpg','jpeg','jfif','png','gif','webp','bmp'].includes(ext)){
  const img=document.createElement('img');img.alt='Vista previa: '+name;img.decoding='async';img.src=url;img.className='hd-ampl-preview-image';body.appendChild(img);return;
 }
 if(typ.includes('pdf')||ext==='pdf'){
  if(!window.pdfjsLib){body.textContent='No se cargó el visor PDF. Usa Descargar.';return;}
  try{
   const data=new Uint8Array(await blob.arrayBuffer());if(generation!==previewGeneration)return;
   previewPdf=await pdfjsLib.getDocument({data}).promise;previewPage=1;
   const controls=document.createElement('div');controls.className='hd-ampl-pdf-controls';
   controls.innerHTML='<button type="button" id="hdAmplPrevPage">Anterior</button><span id="hdAmplPdfCount"></span><button type="button" id="hdAmplNextPage">Siguiente</button>';
   const holder=document.createElement('div');holder.id='hdAmplPdfCanvasHolder';holder.className='hd-ampl-pdf-page';
   body.append(controls,holder);
   controls.querySelector('#hdAmplPrevPage').onclick=()=>drawPreviewPdfPage(previewPage-1,generation);
   controls.querySelector('#hdAmplNextPage').onclick=()=>drawPreviewPdfPage(previewPage+1,generation);
   await drawPreviewPdfPage(1,generation);
  }catch(e){if(generation===previewGeneration)body.textContent='No se pudo renderizar PDF: '+e.message;}
  return;
 }
 if(ext==='docx' && window.mammoth){
  try{let result=await mammoth.convertToHtml({arrayBuffer:await blob.arrayBuffer()});if(generation!==previewGeneration)return;
   const content=document.createElement('div');content.className='hd-ampl-word-preview';
   // No introducir HTML de archivos como código ejecutable.
   content.innerHTML=window.DOMPurify?DOMPurify.sanitize(result.value):safe(result.value);body.appendChild(content);
  }catch(e){body.textContent='No se pudo mostrar el documento Word: '+e.message;}return;
 }
 body.textContent='Este formato no tiene visualización integrada. Usa Descargar para abrirlo con una aplicación compatible.';
}
async function drawPreviewPdfPage(n,generation){
 if(!previewPdf||n<1||n>previewPdf.numPages||generation!==previewGeneration)return;
 previewPage=n;const count=$('hdAmplPdfCount');if(count)count.textContent='Página '+n+' / '+previewPdf.numPages;
 const prev=$('hdAmplPrevPage'),next=$('hdAmplNextPage');if(prev)prev.disabled=n===1;if(next)next.disabled=n===previewPdf.numPages;
 const holder=$('hdAmplPdfCanvasHolder');if(!holder)return;holder.textContent='Cargando página…';
 const page=await previewPdf.getPage(n);if(generation!==previewGeneration||previewPage!==n)return;
 const targetWidth=Math.max(270,Math.min(830,holder.clientWidth||650));const raw=page.getViewport({scale:1});const scale=Math.min(2,targetWidth/raw.width);
 const vp=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.width=Math.floor(vp.width);canvas.height=Math.floor(vp.height);
 await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
 if(generation!==previewGeneration||previewPage!==n)return;holder.replaceChildren(canvas);
}
/* REV71: vista previa visible del archivo elegido ANTES de guardar.
   Funciona en cualquier etapa; también recupera selecciones pendientes al volver
   a una etapa, sin confundirlas con los adjuntos ya guardados. */
function selectedFileFor(fieldName,container){
 const inputs=[...(container?.querySelectorAll('input[data-ampl-upload]')||[])];
 for(const input of inputs){if(input.files?.length)return input.files[0];}
 const pending=(registro?.pendingFiles?.[registro.stage]||[]).find(x=>key(x.campo)===key(fieldName));
 return pending?.file||null;
}
function syncInlinePreview(container){
 if(!container)return;
 const button=container.querySelector('.hd-ampl-view-selected');if(!button)return;
 const fieldName=button.getAttribute('data-hd-view-field');
 const file=selectedFileFor(fieldName,container);
 let savedId=button.getAttribute('data-hd-saved-id');
 const trash=container.querySelector('[data-om5-trash]');
 if(trash){
  const saved=attachmentsFor(fieldName)[0];
  trash.disabled=!file&&!saved;
  trash.style.opacity=trash.disabled?'0.45':'1';
  trash.title=file?'Quitar selección: '+file.name:saved?'Quitar al guardar: '+saved.nombre:'Sin archivo';
  trash.setAttribute('aria-label',trash.title);
  if(saved)button.setAttribute('data-hd-saved-id',savedId=saved.id);
 }
 button.disabled=!file&&!savedId;
 if(!button.querySelector('i'))button.textContent='👁';
 button.setAttribute('aria-label',file?'Ver archivo seleccionado: '+file.name:savedId?'Ver archivo guardado':'Ver archivo seleccionado');
 button.title=file?'Ver archivo seleccionado: '+file.name:savedId?'Ver archivo guardado':'Selecciona un PDF o imagen para visualizarlo';
 const name=container.querySelector('.hd-ampl-local-name');
 if(registro?.mod==='OM5'&&window.HDPlanosOM5?.isPlan(fieldName)){
  window.HDPlanosOM5.sync(container,file,attachmentsFor(fieldName)[0]);
 }
 if(name){const existing=name.getAttribute('data-hd-existing-name')||name.textContent; if(!name.hasAttribute('data-hd-existing-name'))name.setAttribute('data-hd-existing-name',existing);name.textContent=file?file.name:existing;name.title=name.textContent;}
}
function renderPendingFilePreviews(input){
 const parent=input.closest('.hd-ampl-inline-attachment');
 if(parent){
  if(parent.hasAttribute('data-om5-files')&&input.files.length){
   for(const other of parent.querySelectorAll('[data-ampl-upload]'))if(other!==input)other.value='';
  }
  syncInlinePreview(parent);return;
 }
 const target=input.id==='amplUploadInput'?$('amplExtraPreviews'):null;
 if(!target)return;
 target.replaceChildren();
 for(const file of [...(input.files||[])]){
  const button=document.createElement('button');button.type='button';button.className='hd-ampl-file-preview-btn';
  button.textContent='👁';
  button.setAttribute('aria-label','Ver archivo seleccionado: '+file.name);
  button.title='Ver archivo seleccionado: '+file.name;
  button.onclick=()=>localPreview(file);target.appendChild(button);
 }
}
// Los controles compartidos OM5/UIA solo modifican el borrador local.
document.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-om5-trash],[data-om5-eye]');
 const box=btn?.closest('[data-om5-files]');
 if(!box||btn.disabled||saving||registro?.postSaveLocked||!registro?.editable||registro.mod!==curso||montaje209())return;
 if(btn.dataset.om5Eye)return previewSaved(btn.dataset.om5Eye);
 const current=registro,field=box.querySelector('[data-hd-view-field]').dataset.hdViewField;
 const extra=btn.dataset.om5Trash;
 if(!extra&&selectedFileFor(field,box)){
  for(const input of box.querySelectorAll('[data-ampl-upload]'))input.value='';
  const pending=current.pendingFiles;
  pending[current.stage]=(pending[current.stage]||[]).filter(x=>key(x.campo)!==key(field));
  syncInlinePreview(box);
  return;
 }
 const files=attachmentsFor(field);
 const target=extra?files.find(x=>String(x.id)===extra):files[0];
 if(!target||!box.isConnected)return;
 const review=current.reviewMode;
 if(review&&(!review.valid()||current.stage!==1||(!review.isMemo(field)&&!window.HDPlanosOM5?.isPlan(field))))return;
 current.retired.add(String(target.id));
 // Conservar la selección de la primera posición al retirar un adjunto adicional.
 if(extra){btn.previousElementSibling.remove();btn.remove();return;}
 box.insertAdjacentHTML('afterend',inlineUpload(field,true));
 syncInlinePreview(box.nextElementSibling);
 box.remove();
});
function refreshInlinePreviews(){
 $('amplFormBody')?.querySelectorAll('.hd-ampl-inline-attachment').forEach(syncInlinePreview);
}
document.addEventListener('change',e=>{
 if(e.target.matches('input[data-ampl-upload],#amplUploadInput'))renderPendingFilePreviews(e.target);
});
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-hd-view-field]');if(!button)return;
 const file=selectedFileFor(button.getAttribute('data-hd-view-field'),button.closest('.hd-ampl-inline-attachment'));
 if(file)localPreview(file);
 else {const savedId=button.getAttribute('data-hd-saved-id');if(savedId)previewSaved(savedId);}
});
// REV16: OCR conservador. Sin franjas con whitelist: causaban cifras inventadas.
function ocrMessage(message){const e=$('amplOCRStatus');if(e)e.textContent=message;}
let tesseractLoading=null;
function tesseractReady(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 if(tesseractLoading)return tesseractLoading;
 tesseractLoading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('No se inició el OCR.'));
  script.onerror=()=>reject(Error('No se pudo descargar el motor OCR. Revisa la conexión.'));
  document.head.appendChild(script);
 }).catch(e=>{tesseractLoading=null;throw e;});return tesseractLoading;
}
// Reconocer solo números auténticos. No convertir palabras mal leídas en números.
function numericTokens(source){
 const out=[];const raw=String(source||'');
 for(const m of raw.matchAll(/(?:^|[^A-Za-z0-9])([0-9]{5,12})(?=$|[^A-Za-z0-9])/g)){
  const value=m[1];const freq=[...'0123456789'].map(d=>value.split(d).length-1);
  if(Math.max(...freq)/value.length>.72)continue;
  out.push({value,converted:false});
 }
 return out;
}
function candidates(text,confidence=90){
 const out=[];for(const line of String(text||'').replace(/\r/g,'').split('\n')){
  const sol=/solicitud|\bsol\.?\b/i.test(line),res=/resoluci[oó]n|\bres\.?\b/i.test(line);
  for(const n of numericTokens(line))out.push({type:sol&&!res?'sol':res&&!sol?'res':'numero',value:n.value,confidence:Number(confidence)||0,priority:sol||res?3:1,uncertain:Number(confidence)<80});
  let m=line.match(/(?:solicitante|interesado|administrado|raz[oó]n social)\s*[:\-]\s*(.{4,80})/i);
  if(m)out.push({type:'nombre',value:m[1].trim(),confidence:Number(confidence)||0,priority:2,uncertain:true});
  m=line.match(/(?:sector|localidad|caser[ií]o|centro poblado|direcci[oó]n)\s*[:\-]\s*(.{4,80})/i);
  if(m)out.push({type:'sector',value:m[1].trim(),confidence:Number(confidence)||0,priority:2,uncertain:true});
 }
 return out;
}
function mergeCandidates(items){
 const m=new Map();for(const c of items){const k=c.type+':'+(['numero','sol','res'].includes(c.type)?canonical(c.value):key(c.value));if(!k||k.endsWith(':'))continue;
  const prev=m.get(k);if(!prev)m.set(k,{...c,checks:1});else{prev.checks++;prev.confidence=Math.max(prev.confidence||0,c.confidence||0);prev.uncertain=prev.uncertain&&c.uncertain;prev.priority=Math.max(prev.priority||0,c.priority||0);}}
 const arr=[...m.values()].sort((a,b)=>(b.priority||0)-(a.priority||0)||(b.checks||0)-(a.checks||0)||(b.confidence||0)-(a.confidence||0));
 const explicit=new Set(arr.filter(c=>c.type==='sol'||c.type==='res').map(c=>canonical(c.value)));
 let num=0;return arr.filter(c=>{if(c.type==='numero'&&explicit.has(canonical(c.value)))return false;if(['numero','sol','res'].includes(c.type))return ++num<=5;return true;}).slice(0,9)
 .map(c=>({...c,uncertain:c.uncertain||(c.confidence||0)<82||(c.checks<2&&c.priority<3)}));
}
// Selección opcional de una zona: evita que líneas, bordes y cifras ajenas distraigan al OCR.
let ocrImage=null,ocrImageUrl=null,ocrCrop=null,ocrDrag=null;
function resetCrop(){ocrCrop=null;drawCrop();}
function releaseOCRImage(){if(ocrImageUrl){URL.revokeObjectURL(ocrImageUrl);ocrImageUrl=null;}ocrImage=null;ocrCrop=null;}
function drawCrop(){
 const canvas=$('amplOCRCropCanvas');if(!canvas||!ocrImage)return;
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(ocrImage,0,0,canvas.width,canvas.height);
 if(ocrCrop){const x=ocrCrop.x*canvas.width,y=ocrCrop.y*canvas.height,w=ocrCrop.w*canvas.width,h=ocrCrop.h*canvas.height;
  ctx.fillStyle='rgba(12,95,224,.10)';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#0962e2';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);}
}
async function showOCRImage(){
 const f=$('amplOCRFile')?.files?.[0],panel=$('amplOCRCropPanel'),canvas=$('amplOCRCropCanvas');
 releaseOCRImage();if(!panel||!canvas)return;panel.hidden=true;
 if(!f||(!f.type.startsWith('image/')&&!/\.(jpg|jpeg|jfif|png|webp|gif|bmp)$/i.test(f.name)))return;
 try{
  ocrImageUrl=URL.createObjectURL(f);const img=new Image();img.decoding='async';img.src=ocrImageUrl;await img.decode();ocrImage=img;
  const max=900,scale=Math.min(1,max/img.naturalWidth,1200/img.naturalHeight);
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  drawCrop();panel.hidden=false;
 }catch(e){ocrMessage('No se pudo mostrar la imagen: '+e.message);}
}
function cropPoint(event){const cv=$('amplOCRCropCanvas'),r=cv.getBoundingClientRect();return {x:Math.min(1,Math.max(0,(event.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(event.clientY-r.top)/r.height))};}
function cropStart(e){if(!ocrImage)return;const cv=$('amplOCRCropCanvas');cv.setPointerCapture?.(e.pointerId);ocrDrag=cropPoint(e);ocrCrop=null;e.preventDefault();}
function cropEnd(e){if(!ocrDrag)return;const p=cropPoint(e);const x=Math.min(p.x,ocrDrag.x),y=Math.min(p.y,ocrDrag.y),w=Math.abs(p.x-ocrDrag.x),h=Math.abs(p.y-ocrDrag.y);ocrDrag=null;ocrCrop=w>.025&&h>.025?{x,y,w,h}:null;drawCrop();e.preventDefault();}
async function preparedOCRImage(){
 if(!ocrImage)return $('amplOCRFile').files[0];
 const img=ocrImage,box=ocrCrop||{x:0,y:0,w:1,h:1},sx=Math.round(box.x*img.naturalWidth),sy=Math.round(box.y*img.naturalHeight),sw=Math.max(1,Math.round(box.w*img.naturalWidth)),sh=Math.max(1,Math.round(box.h*img.naturalHeight));
 const maxSide=2500;const scale=Math.min(2, maxSide/Math.max(sw,sh));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));
 c.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
function ocrAddManual(){const value=$('amplOCRManualText')?.value.trim();if(!value)return ocrMessage('Escribe un número, nombre o lugar.');
 const type=$('amplOCRManualType')?.value||'numero';ocrCandidates.unshift({type,value,uncertain:false,confidence:100,checks:3,priority:4});renderCandidates();$('amplOCRManualText').value='';ocrMessage('Dato añadido; selecciónalo y pulsa Buscar.');}
async function recognize(){
 const f=$('amplOCRFile')?.files?.[0];if(!f)return ocrMessage('Selecciona una fotografía o PDF.');
 if(!navigator.onLine)return ocrMessage('Se requiere conexión para descargar el motor OCR.');
 ocrFile=f;ocrCanceled=false;ocrCandidates=[];$('amplOCRResults').textContent='';let run=$('amplOCRRun');run.disabled=true;
 try{
  const T=await tesseractReady();const worker=await T.createWorker('spa',1,{logger:m=>{if(m.status==='recognizing text')ocrMessage('Leyendo: '+Math.round((m.progress||0)*100)+'%');}});recognizer=worker;
  await worker.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});
  if(f.type==='application/pdf'||f.name.toLowerCase().endsWith('.pdf')){
   if(!window.pdfjsLib)throw Error('No está disponible el lector PDF.');
   const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
   try{for(let n=1;n<=pdf.numPages&&!ocrCanceled;n++){
    const p=await pdf.getPage(n);let txt='';try{txt=(await p.getTextContent()).items.map(x=>x.str||'').join('\n');}catch(_){}
    if(numericTokens(txt).length)ocrCandidates.push(...candidates(txt,99));
    else{const vp=p.getViewport({scale:1.6}),cn=document.createElement('canvas');cn.width=vp.width;cn.height=vp.height;
     await p.render({canvasContext:cn.getContext('2d'),viewport:vp}).promise;const r=await worker.recognize(cn);
     ocrCandidates.push(...candidates(r.data.text,r.data.confidence||0));cn.width=cn.height=0;}
    ocrMessage('Página '+n+' de '+pdf.numPages);}}
   finally{pdf.destroy?.();}
  }else{
   if(!ocrImage)await showOCRImage();
   const cn=await preparedOCRImage();ocrMessage('Reconociendo '+(ocrCrop?'zona seleccionada':'imagen completa')+'…');
   const r=await worker.recognize(cn);ocrCandidates.push(...candidates(r.data.text,r.data.confidence||0));
   // Segunda lectura solo si no hay candidatos numéricos, evitando inventar alternativas.
   if(!ocrCanceled&&!ocrCandidates.some(c=>['numero','sol','res'].includes(c.type))){
    await worker.setParameters({tessedit_pageseg_mode:'6'});const again=await worker.recognize(cn);
    ocrCandidates.push(...candidates(again.data.text,again.data.confidence||0));
   }
   if(cn instanceof HTMLCanvasElement){cn.width=cn.height=0;}
  }
  ocrCandidates=mergeCandidates(ocrCandidates);renderCandidates();
  if(ocrCanceled)ocrMessage('Lectura cancelada.');
  else if(!ocrCandidates.length)ocrMessage('No se reconoció ningún número fiable. En la fotografía, marca solo el número y vuelve a pulsar Reconocer; también puedes introducirlo manualmente.');
  else ocrMessage('Verifica las cifras antes de buscar. Para mejorar la lectura, selecciona con el dedo un rectángulo alrededor del número y pulsa Reconocer otra vez.');
 }catch(e){ocrMessage('Error del OCR: '+(e.message||e));}
 finally{if(recognizer){await recognizer.terminate().catch(()=>{});recognizer=null;}ocrFile=null;run.disabled=false;}
}
function ocrCancel(){ocrCanceled=true;ocrMessage('Cancelando…');}
function renderCandidates(){
 const list=$('amplCandidates');list.innerHTML=ocrCandidates.map((c,i)=>`<div class="hd-ampl-candidate"><label><input type="checkbox" data-ocr="${i}" ${c.uncertain?'':'checked'}><select data-type="${i}"><option value="numero" ${c.type==='numero'?'selected':''}>Número (solicitud o resolución)</option><option value="sol" ${c.type==='sol'?'selected':''}>Solicitud</option><option value="res" ${c.type==='res'?'selected':''}>Resolución</option><option value="nombre" ${c.type==='nombre'?'selected':''}>Solicitante</option><option value="sector" ${c.type==='sector'?'selected':''}>Pueblo/sector</option></select></label><input inputmode="numeric" data-value="${i}" value="${safe(c.value)}"><small>${c.uncertain?'Lectura no confirmada. Comprueba el número antes de seleccionarlo.':'Comprueba el número en la imagen.'}</small></div>`).join('');
}
function selectedCandidates(){return ocrCandidates.map((c,i)=>{let checkbox=document.querySelector(`[data-ocr="${i}"]`);return checkbox?.checked?{type:document.querySelector(`[data-type="${i}"]`).value,value:document.querySelector(`[data-value="${i}"]`).value.trim()}:null;}).filter(c=>c&&c.value);}
// Al elegir/tomar fotografía se muestra instantáneamente; no se espera a descargar Tesseract.
document.addEventListener('change',e=>{if(e.target.id==='amplOCRFile')showOCRImage();});
document.addEventListener('pointerdown',e=>{if(e.target.id==='amplOCRCropCanvas')cropStart(e);});
document.addEventListener('pointerup',e=>{if(e.target.id==='amplOCRCropCanvas')cropEnd(e);});
function sim(a,b){a=key(a);b=key(b);if(!a||!b)return 0;if(a===b)return 1;if(a.includes(b)||b.includes(a))return .86;let dist=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let prev=dist[0];dist[0]=i;for(let j=1;j<=b.length;j++){let tmp=dist[j];dist[j]=Math.min(dist[j]+1,dist[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=tmp;}}return 1-dist[b.length]/Math.max(a.length,b.length);}
function matchDetail(row,mod,c){
 const h=sheet(mod).headers;
 if(['numero','sol','res'].includes(c.type)){
  const needle=canonical(c.value);if(!needle)return {score:0,where:''};
  const pools=[];
  if(c.type==='numero'||c.type==='sol')pools.push(['NroSolicitud',MODS[mod].sol,'Solicitud']);
  if((c.type==='numero'||c.type==='res')&&mod==='OM5')pools.push(['NroResolución',2,'Resolución']);
  for(const [prefix,limit,label] of pools)for(let i=1;i<=limit;i++){
   const col=field(h,prefix,i);if(col&&values(row[col]).includes(needle))return {score:1,where:label+' '+i};
  }
  return {score:0,where:''};
 }
 const s=c.type==='sector'?[get(row,h,'NombreSector','Direccion'),get(row,h,'Departamento'),get(row,h,'Provincia'),get(row,h,'Distrito')].join(' '):get(row,h,'Solicitante','Nombre');
 return {score:Math.max(sim(s,c.value),...s.split(/[,;]+/).map(v=>sim(v,c.value))),where:c.type==='sector'?'Sector / localidad':'Nombre'};
}
function match(row,mod,c){return matchDetail(row,mod,c).score;}
async function searchOCR(){let candidates=selectedCandidates();if(!candidates.length)return ocrMessage('Selecciona al menos un dato.');try{await Promise.all(['OM5','UIA'].filter(m=>!STORE[m]).map(async m=>{let d=await api('amplRead',{modulo:m,...(m==='OM5'?{incluirGT:'1'}:{})});if(!d||!Array.isArray(d.registros))throw Error('No se pudieron consultar los registros de '+m);STORE[m]=normalizeReadData_(m,{...d,_metaLoaded:true});FICHA_CACHE[m].clear();}));let container=$('amplOCRResults');let html='';for(let mod of ['OM5','UIA']){let items=sheet(mod).registros.map(r=>{let matched=candidates.map(c=>({c,...matchDetail(r,mod,c)})).filter(x=>x.score>=.70);return {r,matched,score:Math.max(0,...matched.map(x=>x.score))};}).filter(x=>x.matched.length).sort((a,b)=>b.score-a.score);html+=`<h3>${mod} (${items.length})</h3>`+(items.length?'':'<p>No se encontraron coincidencias.</p>')+items.map(x=>`<div class="hd-ampl-result"><b>Ítem ${safe(get(x.r,sheet(mod).headers,'Item','Ítem'))}</b><p>${safe(get(x.r,sheet(mod).headers,'Solicitante','Nombre'))}</p><small>${x.matched.map(z=>safe(z.c.value)+' — '+safe(z.where)+' ('+(z.score===1?'exacta':'aproximada')+')').join(', ')}</small><div><button onclick="Ampliaciones.ocrOpen('${mod}','${safe(id(x.r))}')">Abrir ficha</button><button onclick="Ampliaciones.ocrLocate('${mod}','${safe(id(x.r))}')">Localizar en lista</button></div></div>`).join('');}container.innerHTML=html;ocrMessage('Búsqueda realizada en OM5 y UIA.');}catch(e){ocrMessage('Error: '+e.message)}}
function ocrOpen(mod,rid){curso=mod;window.switchTab(mod.toLowerCase());NAV[mod].selected=rid;openList212(rid,0,false);}
function ocrLocate(mod,rid){window.switchTab(mod.toLowerCase());curso=mod;NAV[mod].filter='';NAV[mod].page=Math.floor(sheet(mod).registros.findIndex(r=>id(r)===rid)/30);NAV[mod].selected=rid;render(mod);}
// Corrección de arranque: no referenciar funciones inexistentes.
// Mantener intactas las funciones disponibles de OM5, UIA, guardado y adjuntos.
function openFromSearch(mod,rid,data){
  return openFromContext(mod,rid,data);
}
function openFromReview(mod,rid,review){
  if(mod!=='OM5'||!window.HDMenu214?.canTab('revision-om5')||!review?.valid?.()||
     review.id!==String(rid)||review.data?.revisionOM5!=='REV267')throw Error('Sin permiso de revisión OM5.');
  curso=mod;
  return open(String(rid),1,true,null,null,null,null,false,review);
}
function openFromContext(mod,rid,data){
  if(mod!=='OM5'&&mod!=='UIA')throw Error('Módulo no válido para búsqueda inteligente.');
  if(!rolesReady())throw Error('No tienes acceso a este módulo.');
  const source=STORE[mod]&&Array.isArray(STORE[mod].registros)?STORE[mod]:data;
  if(!source||!Array.isArray(source.registros))throw Error('No hay datos de consulta disponibles para abrir el expediente.');
  if(!STORE[mod]||!Array.isArray(STORE[mod].registros)){
    STORE[mod]=normalizeReadData_(mod,{...source,_metaLoaded:!source.consultaLigera&&!!source.catalogos});
    FICHA_CACHE[mod].clear();
    invalidateAttachmentIndex(mod);
  }
  curso=mod;
  const exists=sheet(mod).registros.some(r=>id(r)===String(rid));
  if(!exists)throw Error('El expediente ya no está disponible en los datos de búsqueda. Vuelve a consultar.');
  const row=sheet(mod).registros.find(r=>id(r)===String(rid));
  if(!row)throw Error('El expediente ya no está disponible en los datos de búsqueda. Vuelve a consultar.');
  return open(String(rid),0,false);
}
// Indicador exclusivo del botón Consultar de Gestión de expedientes OM5.
let om5ConsultandoVisual=false;
document.addEventListener('click',async e=>{
 const b=e.target.closest?.('#amplConsult');
 if(!b||activeAmplModule()!=='OM5')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(om5ConsultandoVisual)return;
 om5ConsultandoVisual=true;
 const originalNodes=Array.from(b.childNodes);
 const style=document.createElement('style');
 style.textContent=`#tab-om5 #amplConsult.hd-om5-consultando{background:#1555a8!important;color:#fff!important;font-size:0!important;cursor:wait!important;white-space:nowrap}#tab-om5 #amplConsult.hd-om5-consultando>*{display:none!important}#tab-om5 #amplConsult.hd-om5-consultando::before{content:''!important;display:inline-block!important;width:12px;height:12px;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;vertical-align:middle;margin-right:6px;animation:hdOm5ConsultarGiro .7s linear infinite}#tab-om5 #amplConsult.hd-om5-consultando::after{content:'Procesando...'!important;font-size:12px!important;vertical-align:middle}@keyframes hdOm5ConsultarGiro{to{transform:rotate(360deg)}}`;
 try{
  document.head.appendChild(style);
  b.classList.add('hd-om5-consultando');
  b.replaceChildren();
  await refresh('OM5');
 }finally{
  b.replaceChildren(...originalNodes);
  b.classList.remove('hd-om5-consultando');style.remove();om5ConsultandoVisual=false;
 }
},true);
// Indicador exclusivo del botón Consultar de Gestión de expedientes UIA.
let uiaConsultandoVisual=false;
document.addEventListener('click',async e=>{
 const b=e.target.closest?.('#amplConsult');
 if(!b||activeAmplModule()!=='UIA')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(uiaConsultandoVisual)return;
 uiaConsultandoVisual=true;
 const originalNodes=Array.from(b.childNodes);
 const style=document.createElement('style');
 style.textContent=`#tab-uia #amplConsult.hd-uia-consultando{background:#1555a8!important;color:#fff!important;font-size:0!important;cursor:wait!important;white-space:nowrap}#tab-uia #amplConsult.hd-uia-consultando>*{display:none!important}#tab-uia #amplConsult.hd-uia-consultando::before{content:''!important;display:inline-block!important;width:12px;height:12px;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;vertical-align:middle;margin-right:6px;animation:hdUiaConsultarGiro .7s linear infinite}#tab-uia #amplConsult.hd-uia-consultando::after{content:'Procesando...'!important;font-size:12px!important;vertical-align:middle}@keyframes hdUiaConsultarGiro{to{transform:rotate(360deg)}}`;
 try{
  document.head.appendChild(style);
  b.classList.add('hd-uia-consultando');
  b.replaceChildren();
  await refresh('UIA');
 }finally{
  b.replaceChildren(...originalNodes);
  b.classList.remove('hd-uia-consultando');style.remove();uiaConsultandoVisual=false;
 }
},true);
window.Ampliaciones={
  getData:mod=>STORE[mod],
  openFromSearch,openFromReview,
  enter,refresh,select,page,search,open,openList212,openNewForModule,close,save,switchStage,
  addDoc,deleteDocField,upload,download,previewSaved,localPreview,closePreview,removeFile,removeExp,
  recognize,ocrCancel,searchOCR,ocrOpen,ocrLocate,ocrAddManual,showOCRImage,resetCrop,
  // Estas tres funciones no existen en REV12. No bloquear el arranque.
  excel:()=>{if(typeof window.hdReporteExcel!=='function')return update('El reporte no está disponible.');document.getElementById('hdRepModulo').value=activeAmplModule()||curso;window.hdReporteExcel();},
  summary:()=>{document.getElementById('hdRepModulo').value=activeAmplModule()||curso;window.switchTab('reportes');},
  share:()=>update('El envío por WhatsApp de ampliaciones no está disponible en esta revisión.'),
  reset:()=>{if(registro?.reviewMode){registro=null;$('amplModal').hidden=true;invalidateAttachmentIndex('OM5');}window.HDRevisionOM5?.leave();STORE.OM5=null;STORE.UIA=null;FICHA_CACHE.OM5.clear();FICHA_CACHE.UIA.clear();FICHA_PENDING.clear();ocrCandidates=[];ocrFile=null;ocrCanceled=true;}
};
})();
