/* HIDRANDINA REV150 — Inspecciones OM5. Sin cambios a la lógica de los módulos existentes. */
(function(){'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),canon=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''),txt=v=>String(v??''),fmt=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.split('-').reverse().join('/'):txt(v)||'—';
const roles=['Administrador','Administrador OM5','Asistente OM5','Operador OM5','Operador Documentos/OM5/UIA','Asistente Documentos/OM5/UIA'];
const user=()=>typeof currentUser!=='undefined'&&currentUser?currentUser:null,allowed=()=>!!window.HDMenu214?.canTab('inspecciones-om5'),admin=()=>!!user()&&['Administrador','Administrador OM5'].includes(user().tipo)&&supervisor(),supervisor=()=>!!window.HDMenu214?.manage('inspecciones-om5'),canDash=()=>!!window.HDMenu214?.canTab('dash-insp-om5'),token=()=>window.hidraSessionToken;
const meters=[['RedesMT','Redes MT (m)'],['PostesMT','Postes MT (und.)'],['SED','SED (und.)'],['PostesBT','Postes BT (und.)'],['RedesBT','Redes BT (m)']];
const stages=['Checklist sin iniciar','Checklist en proceso','Subsanación documental','Metrado de redes','Registro de ficha de inspección','Presentación de inspección','Revisión del supervisor','Subsanación de observaciones','Finalizada','Anulado'];
const states=['Asignado','En proceso','Subsanación documental','Por revisar','Observado','Conforme','Anulado'];
const kinds=[['all','Asignados'],['done','Atendidos'],['pending','Pendientes'],['late','Vencidos'],['review','Por revisar'],['within','Dentro del plazo'],['near','Próximos a vencer'],['today','Vencen hoy'],['timely','Atendidos a tiempo'],['delayed','Atendidos con atraso']];
let data=null,view='mine',activePage='ops',generation=0,busy=false,loading=false,dirty=false,draft=null,detailId='',derivePick=new Set(),supPick=new Set(),previewUrl='',previewGeneration=0,ownerToken='',status='',statusError=false;
// REV241: persistencia local de fotografías pendientes del checklist móvil.
const PHOTO_DRAFT_DB='hdi-om5-photo-drafts',PHOTO_DRAFT_STORE='pending';
function photoDraftKey(recordId){const u=user()||{};return String(u.usuario||u.correo||u.email||'session')+'|'+String(recordId);}
function photoDraftDb(){return new Promise((resolve,reject)=>{const q=indexedDB.open(PHOTO_DRAFT_DB,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(PHOTO_DRAFT_STORE))q.result.createObjectStore(PHOTO_DRAFT_STORE,{keyPath:'id'});};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});}
async function persistPhotoDraft(recordId,version,uploads){const db=await photoDraftDb();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_DRAFT_STORE,'readwrite');tx.objectStore(PHOTO_DRAFT_STORE).put({id:photoDraftKey(recordId),recordId:String(recordId),version:Number(version),uploads:(uploads||[]).map(x=>({id:x.id,requisito:x.requisito,nombre:x.nombre,mime:x.mime,base64:x.base64,fecha:x.fecha})),updatedAt:Date.now()});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
async function readPhotoDraft(recordId){const db=await photoDraftDb();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_DRAFT_STORE,'readonly'),q=tx.objectStore(PHOTO_DRAFT_STORE).get(photoDraftKey(recordId));q.onsuccess=()=>{db.close();resolve(q.result||null);};q.onerror=()=>{db.close();reject(q.error);};});}
async function clearPhotoDraft(recordId){if(!recordId)return;const db=await photoDraftDb();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_DRAFT_STORE,'readwrite');tx.objectStore(PHOTO_DRAFT_STORE).delete(photoDraftKey(recordId));tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
const photoRestorePending=new Set();
async function restorePhotoDraft(record){
 const id=String(record?.id||''),actual=draft;
 if(!id||!canEdit(record)||actual?.record!==record||actual.uploads.length||actual.revisado259||photoRestorePending.has(id))return;
 actual.revisado259=true;
 photoRestorePending.add(id);
 actualizarEntrega259();
 try{
   const saved=await readPhotoDraft(id);
   if(saved?.uploads?.length&&draft===actual&&!actual.uploads.length&&canEdit(record)){
     actual.uploads=saved.uploads;dirty=true;render();
     message('Fotografías pendientes recuperadas. Guarda los avances para registrarlas.');
   }
 }catch(e){actual.falloLocal259=true;if(draft===actual)message('No se pudieron recuperar las fotografías pendientes de este dispositivo.',true);}
 finally{
   photoRestorePending.delete(id);
   if(draft===actual)actualizarEntrega259();
   else if(draft?.record.id===id)restorePhotoDraft(draft.record).catch(()=>{});
 }
}
// REV226: caché independiente; cambiar de proceso nunca consulta al servidor.
let processCache={derive:null,mine:null,super:null};
// Cada botón controla su propia consulta; una lectura pendiente no bloquea la navegación.
const processLoading=new Set();
let filters={derive:{q:'',field:'*',unit:'',mode:'',from:'',to:'',page:0},mine:{q:'',kind:'pending',stage:'',from:'',to:'',page:0},super:{q:'',person:'',state:'',stage:'',from:'',to:'',page:0},dash:dashDefaults()};
function setBusy(v){busy=v;for(const id of ['hdiOpsBody','hdiDashBody'])if($(id))$(id).inert=v;}
function reset(){dashRequest=dashResult=dashOptions=null;$('hdiDashBody')?.removeAttribute('aria-busy');plazosOM5.limpiar();$('hd254Calculo')?.remove();processLoading.clear();window.HDInformeOM5?.clear();closeOperationNotice();closeConsult();generation++;previewGeneration++;setBusy(false);data=null;processCache={derive:null,mine:null,super:null};ownerToken='';dirty=false;draft=null;detailId='';derivePick.clear();supPick.clear();status='';statusError=false;view='mine';activePage='ops';form={derivePerson:'',due:'',instructions:'',reason:'',newPerson:'',newDue:''};filters={derive:{q:'',field:'*',unit:'',mode:'',from:'',to:'',page:0},mine:{q:'',kind:'pending',stage:'',from:'',to:'',page:0},super:{q:'',person:'',state:'',stage:'',from:'',to:'',page:0},dash:dashDefaults()};closePreview();for(const id of ['hdiOpsBody','hdiDashBody'])if($(id))$(id).replaceChildren();for(const id of ['hdiOpsStatus','hdiDashStatus'])if($(id))$(id).textContent='';}
function syncPermissions(){for(const [id,ok] of [['tab-btn-inspecciones-om5',allowed()],['tab-btn-dash-insp-om5',canDash()]]){const el=$(id);if(el){el.hidden=!ok;el.style.display=ok?'':'none';}}if(ownerToken&&ownerToken!==token())reset();}
function root(){return activePage==='dash'?$('hdiDashBody'):$('hdiOpsBody');}
function message(s,error=false){status=txt(s);statusError=error;for(const id of ['hdiOpsStatus','hdiDashStatus']){const el=$(id);if(el){el.textContent=!error&&status.startsWith('Datos actualizados · ')?'':status;el.dataset.error=error?'1':'0';}}}
const hayCambios275=()=>dirty||!!draft?.plan275;
async function guard(){if(busy&&!loading)return false;if(hayCambios275()&&!await hdConfirm172_('Hay cambios de inspección sin guardar. ¿Deseas descartarlos?'))return false;if(draft?.record?.id)clearPhotoDraft(draft.record.id).catch(()=>{});dirty=false;draft=null;return true;}
function prop(o,k){const key=Object.keys(o||{}).find(x=>canon(x)===canon(k));return key?o[key]:'';}
function item(r){return prop(r.expediente,'Item');}function sector(r){return prop(r.expediente,'NombreSector');}function unit(r){return txt(prop(r.expediente,'UUEE')).trim();}function mode(r){return txt(prop(r.expediente,'Modalidad')).trim();}
function label(r){const i=currentList().findIndex(x=>x.id===r.id);return (i>=0?'Ítem '+(i+1)+' — ':'Sector: ')+txt(sector(r));}
function stage(r){
 if(r.estado==='En proceso'&&r.actividad==='Presentación de inspección'&&r.plazosOM5?.filas.length&&data?.hoy&&
    !Ordenes.actual(r,data.hoy).visita)return 'Registro de ficha de inspección';
 return r.actividad||'';
}function countCheck(r,s='Conforme'){return (r.checklist||[]).filter(c=>c.resultado===s).length;}
function dayDiff(a,b){const x=Date.parse(a+'T00:00:00Z'),y=Date.parse(b+'T00:00:00Z');return Number.isFinite(x)&&Number.isFinite(y)?Math.round((x-y)/86400000):0;}
function reopenedPending187(r){if(r.estado!=='Por revisar')return false;const events=r.historial||[];for(let i=events.length-1;i>=0;i--){const a=events[i].accion;if(a==='REVERTIR_CONFORMIDAD')return true;if(['PRESENTAR','APROBAR','OBSERVAR'].includes(a))return false;}return false;}
function timing(r,todayOverride){const today=todayOverride||data?.hoy||'',presented=['Por revisar','Conforme'].includes(r.estado)&&r.presentacion&&!reopenedPending187(r),cut=r.estado==='Anulado'?(txt(r.ultimaOperacion).match(/^\d{4}-\d{2}-\d{2}/)?.[0]||today):presented?r.presentacion:today,delta=dayDiff(r.limite,cut),elapsed=Math.max(0,dayDiff(cut,r.inicio)),remaining=presented||r.estado==='Anulado'?0:Math.max(0,delta),excess=Math.max(0,-delta),condition=r.estado==='Anulado'?'Anulado':presented?(excess?'Presentado fuera del plazo':'Presentado dentro del plazo'):delta<0?'Vencido':delta===0?'Vence hoy':delta<=2?'Próximo a vencer':'Dentro del plazo';return {elapsed,remaining,excess,condition,plazo:Math.max(0,dayDiff(r.limite,r.inicio)),supervision:presented?Math.max(0,dayDiff(r.conformidad||today,r.presentacion)):0,delta,presented:!!presented};}
function hasKind(r,k,t=timing(r)){const done=r.estado==='Conforme',work=!done&&(r.estado!=='Por revisar'||reopenedPending187(r));if(r.estado==='Anulado')return false;return k==='all'||k==='done'&&done||k==='pending'&&!done||k==='late'&&work&&t.excess>0||k==='review'&&r.estado==='Por revisar'||k==='within'&&work&&t.delta>2||k==='near'&&work&&t.delta>0&&t.delta<=2||k==='today'&&work&&t.delta===0||k==='timely'&&done&&t.excess===0||k==='delayed'&&done&&t.excess>0;}
function search(r,q,field='*'){if(!q)return true;let v=field==='*'?Object.values(r.expediente||{}).join(' ')+' '+txt(r.nombre)+' '+txt(r.responsable)+' '+txt(r.actividad):prop(r.expediente,field);return txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());}
const opt=(v,l,s)=>`<option value="${esc(v)}"${String(v)===String(s)?' selected':''}>${esc(l)}</option>`;
const approvedVisualOM5=(b)=>!!b?.closest('#hdiOpsBody')&&(['refresh-process','detail','derive','save','submit','super','preview','photo-local','export'].includes(b.dataset.hdiAct)||(view==='super'&&['filter','export'].includes(b.dataset.hdiAct)));
const button=(a,t,cls='',attrs='')=>`<button type="button" data-hdi-act="${esc(a)}" class="hdi-btn ${cls}" ${attrs}>${t}</button>`;
const inp=(id,v,placeholder='',type='text',attrs='')=>`<input id="${id}" type="${type}" value="${esc(v)}" placeholder="${esc(placeholder)}" ${attrs}>`;
const sel=(id,options,v)=>`<select id="${id}">${options.map(o=>opt(o[0],o[1],v)).join('')}</select>`;
const fld=(l,html)=>`<label class="hdi-field"><span>${esc(l)}</span>${html}</label>`;
const panel=(title,body)=>`<div class="hdi-panel"><h3>${esc(title)}</h3>${body}</div>`;
const badge=(s,red=false)=>`<span class="hdi-tag ${red?'hdi-red':''}">${esc(s)}</span>`;
function personOptions(all=true){const people=new Map((data?.personal||[]).map(p=>[p.usuario,p.nombre]));for(const r of data?.asignaciones||[])if(!people.has(r.responsable))people.set(r.responsable,r.nombre);return [...(all?[['','Todos los responsables']]:[]),...[...people].sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([id,n])=>[id,n+' ('+id+')'])];}
function staffOptions(){return (data?.personal||[]).map(p=>[p.usuario,p.nombre+' ('+p.usuario+')']);}
function page(rs,f){const pages=Math.max(1,Math.ceil(rs.length/25));f.page=Math.min(f.page,pages-1);return {rs:rs.slice(f.page*25,(f.page+1)*25),foot:`<div class="hdi-pagination"><span>${rs.length?f.page*25+1:0}–${Math.min(rs.length,(f.page+1)*25)} de ${rs.length}</span>${button('prev','Anterior','hdi-outline',f.page<=0?'disabled':'')}${button('next','Siguiente','hdi-outline',f.page>=pages-1?'disabled':'')}</div>`};}
function documentList(rs,mode='original',readOnly=false){return (rs||[]).length?`<div class="hdi-files">${rs.map(a=>`<div><span><i class="fa-regular fa-file-lines"></i> ${esc(a.nombre)} <small>${esc(a.campo||a.requisito||'Evidencia general')}</small></span>${button('preview','Ver','hdi-outline',`data-id="${esc(a.id)}" data-mode="${mode}"`)}${!readOnly&&mode==='evidence'&&activePage==='ops'&&view==='mine'&&draft&&canEdit(draft.record)?button('remove-file','Retirar','hdi-danger',`data-id="${esc(a.id)}"`):''}</div>`).join('')}</div>`:'<p class="hdi-muted">Sin archivos adjuntos.</p>';}
/* REV145: consulta de Registro OM5 en ventana independiente de derivación. */
let consultFocus=null,consultOverflow='',consultInert=[];
function planos274(r){return window.HDPlanosOM5?.inspection(r,documentList)||'';}
function otrosDocumentos274(r){return (r.documentos||[]).filter(x=>!window.HDPlanosOM5?.isPlan(x.campo));}
function consultSections(r){
 const exp=r.expediente||{},docs=otrosDocumentos274(r),used=new Set();
 const section=(title,body)=>`<section class="hdi145-section"><h4>${esc(title)}</h4>${body}</section>`;
 const fields=spec=>`<dl class="hdi145-grid">${spec.map(([k,l])=>`<div><dt>${esc(l)}</dt><dd>${esc(txt(prop(exp,k)).trim()||'—')}</dd></div>`).join('')}</dl>`;
 const general=[['Solicitante','Solicitante'],['NombreSector','Nombre del sector'],['Suministro','Suministro'],['TipoSuministro','Tipo de suministro'],['IniciativaObra','N.º de iniciativa de obras'],['ObservacionesObras','Dirección de notificación']];
 const location=[['UUEE','Unidad empresarial (UUEE)'],['Departamento','Departamento'],['Provincia','Provincia'],['Distrito','Distrito'],['Alimentador','Alimentador'],['ClientesCaptar','Clientes a captar'],['Modalidad','Modalidad']];
 function group(title,num,date,max){const entries=[];for(let i=1;i<=max;i++){const n=txt(prop(exp,num+i)).trim(),f=txt(prop(exp,date+i)).trim(),files=docs.filter(a=>[canon(num+i),canon(date+i)].includes(canon(a.campo)));if(!n&&!f&&!files.length)continue;files.forEach(a=>used.add(a));entries.push(row([esc(i),esc(n||'—'),esc(fmt(f)),files.length?documentList(files):'<span class="hdi-muted">Sin archivo</span>']));}return section(title+' ('+entries.length+')',entries.length?table(['N.º','Número','Fecha','Adjuntos'],entries):'<p class="hdi-muted">Sin registros.</p>');}
 const a=group('Solicitudes registradas','NroSolicitud','FechaSolicitud',6),b=group('Resoluciones registradas','NroResolución','FechaResolucion',2),other=docs.filter(x=>!used.has(x));
 const known=new Set([...general,...location].map(x=>canon(x[0]))),extra=(data.camposRegistro||[]).filter(k=>canon(k)!=='item'&&!known.has(canon(k))&&!/^(nrosolicitud|fechasolicitud)[1-6]$|^(nroresolucion|fecharesolucion)[1-2]$/.test(canon(k))).map(k=>[k,k]);
 return section('Datos generales del expediente',fields(general))+planos274(r)+section('Ubicación y datos comerciales',fields(location))+a+b+(extra.length?section('Otros datos de Registro',fields(extra)):'')+section('Estado del expediente',fields([['EstadoExpVentas','Revisión de expediente']]))+(other.length?section('Otros documentos vinculados',documentList(other)):'');
}
function closeConsult(){const box=$('hdi145Consult');if(!box)return;closePreview();box.remove();for(const el of consultInert)el.inert=false;consultInert=[];document.body.style.overflow=consultOverflow;if(consultFocus?.isConnected)consultFocus.focus();consultFocus=null;}
function openConsult(r,options={}){closeConsult();consultFocus=document.activeElement;consultOverflow=document.body.style.overflow;const box=document.createElement('div');box.id='hdi145Consult';box.setAttribute('data-hdi-root','');box.innerHTML=`<div class="hdi145-dialog" role="dialog" aria-modal="true" aria-labelledby="hdi145Title"><header><div><h2 id="hdi145Title">${esc(options.title||'Consulta de expediente OM5')}</h2><span>${esc(options.subtitle||label(r))}</span></div>${button('consult-close','Cerrar ×','hdi-outline')}</header><div class="hdi145-body"><div id="hdi145Error" role="status"></div>${options.body??consultSections(r)}</div></div>`;document.body.appendChild(box);document.body.style.overflow='hidden';consultInert=[...document.body.children].filter(el=>el!==box&&el.id!=='hdiPreview'&&!el.inert&&!['SCRIPT','STYLE','LINK'].includes(el.tagName));consultInert.forEach(el=>el.inert=true);box.querySelector('button').focus();box.addEventListener('click',e=>{if(e.target===box)closeConsult();});}
function consultStyles(){if($('hdi145Styles'))return;const style=document.createElement('style');style.id='hdi145Styles';style.textContent=`#hdi145Consult{position:fixed;inset:0;z-index:149;background:#09254bb0;display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box}#hdi145Consult .hdi145-dialog{width:min(96vw,1100px);max-height:94vh;max-height:94dvh;display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;color:#18365b;box-shadow:0 20px 60px #081a4750}#hdi145Consult header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;background:#123570;color:white;flex:none}#hdi145Consult h2{font-size:21px;font-weight:800;margin:0}#hdi145Consult header span{font-size:13px;color:#d4e3fa}#hdi145Consult .hdi145-body{padding:16px;overflow:auto;min-height:0;display:grid;gap:12px;overscroll-behavior:contain}#hdi145Consult footer{display:flex;justify-content:flex-end;padding:12px 16px;border-top:1px solid #d2e0f3;flex:none}#hdi145Consult .hdi145-section{border:1px solid #d2e0f3;border-radius:10px;overflow:hidden;background:#fff}#hdi145Consult h4{background:#3377bf;color:white;padding:10px 14px;margin:0;font-size:14px;font-weight:750}#hdi145Consult .hdi145-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:12px;margin:0}#hdi145Consult dt{color:#536d8e;font-size:12px;font-weight:650}#hdi145Consult dd{font-size:14px;margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}#hdi145Consult .hdi-table-wrap{margin:10px;max-height:none}#hdi145Consult .hdi-muted{padding:8px 12px}#hdi145Error:empty{display:none}#hdi145Error{color:#b91c1c;font-size:13px}#hdi145Consult .hdi-files{min-width:130px} @media(min-width:701px){#hdi145Consult .hdi145-body{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden}#hdi145Consult .hdi145-body>*{flex:0 0 auto;min-width:0}#hdi145Consult .hdi145-section{min-height:max-content}} @media(max-width:700px){#hdi145Consult{padding:7px}#hdi145Consult .hdi145-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#hdi145Consult h2{font-size:17px}#hdi145Consult .hdi145-body{padding:8px}#hdi145Consult header{padding:12px}#hdi145Consult .hdi-table-wrap{overflow-x:auto}}`;document.head.appendChild(style);}

function registration(r,fields=data?.camposRegistro||[]){return `<details class="hdi-details"><summary>Datos completos del Registro OM5 y documentos</summary><dl>${fields.filter(k=>canon(k)!=='item').map(k=>`<div><dt>${esc(k)}</dt><dd>${esc(txt(r.expediente[k])||'—')}</dd></div>`).join('')}<div><dt>Estado del expediente</dt><dd>${esc(prop(r.expediente,'EstadoExpVentas'))}</dd></div></dl>${documentList(otrosDocumentos274(r))}</details>`;}
function table(headers,rows){return `<div class="hdi-table-wrap"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${headers.length}" class="hdi-empty">No existen expedientes para esta consulta.</td></tr>`}</tbody></table></div>`;}
function tableFit(headers,rows){const kind=headers.includes('Estado / actividad')?' hdi-table-super':headers.includes('Solicitante')?' hdi-table-derive':' hdi-table-inbox';return `<div class="hdi-table-wrap hdi-table-fit${kind}"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.join(''):`<tr><td colspan="${headers.length}" class="hdi-empty">No existen expedientes para esta consulta.</td></tr>`}</tbody></table></div>`;}
function row(cells){return '<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>';}
function listFilter(){return filters[activePage==='dash'?'dash':view];}
/* REV176: filtros y presentación exclusivos del Dashboard. */
function dashDefaults(){return {q:'',person:'',scopePerson:'',kind:'todos',stage:'',detailPerson:'',unit:'',mode:'',from:'',to:'',page:0};}
function dashMetric176(k,n){const icons={all:'fa-clipboard-list',done:'fa-circle-check',pending:'fa-clock',review:'fa-clipboard-check',within:'fa-calendar-check',near:'fa-calendar-day',today:'fa-clock',late:'fa-circle-exclamation',timely:'fa-circle-check',delayed:'fa-calendar-xmark'};return '<div class="hdi-metric" data-kind="'+k+'"><small>'+esc(kinds.find(x=>x[0]===k)?.[1]||k)+'<i class="fa-solid '+icons[k]+'" aria-hidden="true"></i></small><strong class="'+(['late','delayed'].includes(k)?'hdi-red':'')+'">'+n+'</strong></div>';}
function inPeriod(date,f){return (!f.from&&!f.to)||(/^\d{4}-\d{2}-\d{2}$/.test(txt(date))&&(!f.from||date>=f.from)&&(!f.to||date<=f.to));}
function botonExcelBandeja(){
 return button('export','<i class="fa-solid fa-file-excel" aria-hidden="true"></i> Exportar a Excel','hdi-excel-tabla');
}
function periodControls(f,derive=false){return `<div class="hdi-filters hdi170-period">${fld('Fecha de inicio',inp('hdiFrom',f.from,'','date'))}${fld('Fecha de fin',inp('hdiTo',f.to,'','date'))}${button('clear-filter','Limpiar','hdi-outline')}${button('filter','Buscar','hdi-outline')}${botonExcelBandeja()}</div>`;}
const vistaGeneral25=()=>data?.admin||window.HDMenu214?.level('inspecciones-om5')==='C';
function currentList(){if(!data)return [];if(activePage==='dash')return [];if(view==='derive'){return data.disponibles;}if(view==='mine'){const f=filters.mine;return data.asignaciones.filter(r=>inPeriod(r.inicio,f)&&(vistaGeneral25()||r.responsable===data.usuario)&&(f.kind==='cancel'?r.estado==='Anulado':tipo254(r,f.kind))&&(!f.stage||stage(r)===f.stage)&&search(r,f.q));}const f=filters.super;return data.asignaciones.filter(r=>(f.state==='Anulado'||r.estado!=='Anulado')&&inPeriod(r.inicio,f)&&(!f.person||r.responsable===f.person)&&(!f.state||r.estado===f.state)&&(!f.stage||stage(r)===f.stage)&&search(r,f.q));}
function units(rs){return [['','Todas las UUEE'],...[...new Set([...(data?.unidades||[]),...rs.map(unit)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).map(v=>[v,v])];}
function modalities(rs){return [['','Todas las modalidades'],...[...new Set([...(data?.modalidades||[]),...rs.map(mode)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).map(v=>[v,v])];}
function eligibilityDiagnostic(){return '';}
let navPending=null;
function navDisabled(b){return !!navPending||processLoading.size>0||(b.dataset.hdiAct==='refresh-process'&&b.dataset.refreshProcess!==view);}
function syncNavButtons(){document.querySelectorAll('#hdiOpsBody .hdi-tabs [data-hdi-act="view"],#hdiOpsBody .hdi-tabs [data-hdi-act="refresh-process"]').forEach(b=>{b.disabled=navDisabled(b);});}
function navigation(){const processes=[['derive','Derivación'],['mine',vistaGeneral25()?'Inspecciones asignadas':'Mis inspecciones'],['super','Seguimiento y supervisión']].filter(x=>x[0]==='mine'||data.supervisor);return `<div class="hdi-tabs">${processes.map(([k,l])=>{const loading=processLoading.has(k);return `<div class="hdi-process-group">${button('view',esc(l),view===k?'hdi-active':'hdi-outline',`data-view="${k}" ${navPending||processLoading.size?'disabled':''}`)}${button('refresh-process',loading?'<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Procesando...':'<i class="fa-solid fa-rotate" aria-hidden="true"></i> Actualizar','hdi-outline',`aria-label="Actualizar ${esc(l)}" title="Actualizar únicamente ${esc(l)}" data-refresh-process="${k}" ${loading?'disabled aria-busy="true"':navPending||processLoading.size||view!==k?'disabled':''}`)}</div>`;}).join('')}</div>`;}
function renderDerive(){const f=filters.derive,rs=currentList(),p=page(rs,f),people=staffOptions();return panel('01 · Resumen de expedientes',`<div class="hdi-metrics"><div><small>Disponibles</small><strong>${rs.length}</strong></div><div><small>Seleccionados</small><strong>${derivePick.size}</strong></div></div>`)+panel('02 · Expedientes disponibles',`<div class="hdi-barra-excel"><label class="hdi-check"><input type="checkbox" data-hdi-all="derive" ${rs.length&&rs.every(r=>derivePick.has(r.id))?'checked':''}> Seleccionar todos los resultados (${rs.length})</label>${botonExcelBandeja()}</div>${tableFit(['Elegir','Ítem','Consulta','Solicitante','Sector','UUEE','Distrito','Clientes a captar'],p.rs.map((r,i)=>row([`<input type="checkbox" data-hdi-pick="derive" data-id="${esc(r.id)}" ${derivePick.has(r.id)?'checked':''}>`,esc(f.page*25+i+1),button('detail','<i class="fa-regular fa-eye"></i>','hdi-outline',`data-id="${esc(r.id)}"`),esc(prop(r.expediente,'Solicitante')),esc(sector(r)),esc(unit(r)),esc(prop(r.expediente,'Distrito')),esc(prop(r.expediente,'ClientesCaptar'))])))}${p.foot}`)+panel('03 · Datos de derivación',`<div class="hdi-filters hdi168-assignment">${fld('Personal responsable',sel('hdiDerivePerson',[['','Seleccionar…'],...people],form.derivePerson))}${fld('Fecha de derivación',inp('hdiStart',data.hoy,'','date','disabled'))}${fld('Fecha máxima de atención',inp('hdiDue',form.due||data.hoy,'','date',`min="${esc(data.hoy)}"`))}</div>${fld('Instrucciones adicionales',`<textarea id="hdiInstructions" rows="2" maxlength="3000">${esc(form.instructions)}</textarea>`)}<div class="hdi-actions">${button('derive','<i class="fa-solid fa-paper-plane"></i> Derivar '+derivePick.size+' expediente(s)','',derivePick.size&&people.length?'':'disabled')}</div>`);}
let form={derivePerson:'',due:'',instructions:'',reason:'',newPerson:'',newDue:''};
// REV262. El técnico puede terminar y presentar una orden vencida hasta enviarla a revisión.
function canEdit(r){
 if(!['G','T'].includes(window.HDMenu214?.level('inspecciones-om5')))return false;
 return !!(r&&r.plazosOM5&&!r.expedienteEliminado&&(data.admin||r.responsable===data.usuario)&&
   ['Asignado','En proceso','Observado','Subsanación documental'].includes(r.estado)&&
   Ordenes.fechaOk(r.limite));
}
function makeDraft(r){return {record:r,checklist:Object.fromEntries(r.checklist.map(c=>[c.id,{resultado:c.resultado,observacion:c.observacion}])),metrado:{...r.metrado},fechaInspeccion:canEdit(r)?data.hoy:r.fechaInspeccion||'',observacionTecnica:r.observacionTecnica||'',referenciaCampo:r.referenciaCampo||'',geoSector:r.geoSector||null,uploads:[],deletes:[],photoUpdates:{}};}
function draftComplete(){return !!draft&&draft.record.checklist.length>0&&draft.record.checklist.every(c=>draft.checklist[c.id].resultado==='Conforme');}
// Entregar siempre la versión persistida del expediente abierto.
function motivoEntrega259(){
 const r=draft?.record;
 if(!r||!canEdit(r)||detailId!==r.id||activePage!=='ops'||view!=='mine')return 'Solo consulta.';
 if(hayCambios275()||draft.uploads.length||draft.deletes.length||Object.keys(draft.photoUpdates).length)
   return 'Guarda los cambios antes de presentar a supervisión.';
 const orden=Ordenes.actual(r,data.hoy);
 if(!orden.visita)return orden.reduccion?'Guarda una ficha con fotografía de la inspección vigente.':orden.numero?'Guarda una ficha nueva de la ampliación vigente.':'Guarda una ficha de inspección con fotografía.';
 if(!draftComplete()||orden.datos.conformes!==16)return 'Se requieren los 16 requisitos conformes para presentar.';
 if(!orden.listaParaPresentar)return 'Completa y guarda los metrados válidos.';
 if(r.estado==='Observado')return 'Atiende la observación del supervisor y guarda la corrección.';
 return '';
}
function actualizarEntrega259(){
 const b=$('hdiInspectionDetail')?.querySelector('[data-hdi-act="submit"]');
 if(!b||b.hasAttribute('aria-busy'))return;
 const motivo=motivoEntrega259(),aviso=$('hdiMotivoEntrega259');
 b.disabled=!!motivo;
 if(aviso){aviso.textContent=motivo;aviso.hidden=!motivo;}
}
function accionesCampo259(){
 const motivo=motivoEntrega259();
 return '<small class="hdi-muted" id="hdiMotivoEntrega259" role="status"'+(motivo?'':' hidden')+'>'+esc(motivo)+'</small>'+
   button('save','Guardar avance','hdi-outline')+
   button('submit','Presentar a supervisión','','aria-describedby="hdiMotivoEntrega259"'+(motivo?' disabled':''));
}
function draftValid(){return draftComplete()&&meters.every(([k],i)=>{const v=txt(draft.metrado[k]).trim();return /^\d+(\.\d+)?$/.test(v)&&Number(v)<=100000000&&([0,4].includes(i)||Number.isInteger(Number(v)));})&&draft.fechaInspeccion>=draft.record.inicio&&draft.fechaInspeccion<=data.hoy;}
// REV156: color por categoría textual; no altera la evaluación ni el catálogo.
function checklistCategory(value){const t=String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');return /\(\s*cortes? de vias\s*\)/.test(t)?'vias':/\(\s*ubicacion\s+(?:y\s+)?manzaneo\s*\)/.test(t)?'ubicacion':'';}
// REV163: botón de fotografía a la izquierda de C/O/SE; validación de observación para O. Sin cambios al modelo ni guardado.
function compactChecklist(r,edit){
 const results=['Conforme','Observado',''],names=['Conforme','Observado','Sin evaluar'];
 const counts=r.checklist.reduce((a,x)=>{const v=draft.checklist[x.id].resultado;a[v==='Conforme'?0:v==='Observado'?1:2]++;return a;},[0,0,0]);
 const previous=root()?.querySelector('.hdi162-checklist');
 if(draft.groupOpen&&previous&&previous.dataset.record===String(r.id))for(const el of previous.querySelectorAll('details[data-group]'))draft.groupOpen={...(draft.groupOpen||{}),[el.dataset.group]:el.open};
 draft.groupOpen=draft.groupOpen||{};
 const groups=[['vias','Corte de vías'],['ubicacion','Ubicación y manzaneo'],['','Otros requisitos']];
 const css=`<style>.hdi162-checklist{margin:8px 0 16px}.hdi162-checklist .hdi162-stats{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:13px;margin:8px 0}.hdi162-checklist .hdi162-group{border:1px solid #c4d5e9;border-radius:9px;overflow:hidden;margin:10px 0}.hdi162-checklist summary{cursor:pointer;padding:9px 12px;background:#3377bf;color:#fff;font-weight:700}.hdi162-checklist [data-group="ubicacion"] summary{background:#327b52}.hdi162-checklist [data-group=""] summary{background:#526780}.hdi162-checklist summary span{float:right;font-size:12px}.hdi162-checklist .hdi162-row{display:grid;grid-template-columns:minmax(0,1fr) 42px 42px 42px;gap:6px;align-items:center;padding:7px 10px}.hdi162-resultline{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:10px;padding:3px 0}.hdi162-photo-result{display:flex;align-items:center;justify-content:flex-start;gap:6px;min-width:0}.hdi162-photo-result .hdi-button,.hdi162-photo-result>button{display:inline-flex!important;width:auto!important;min-width:0!important;max-width:100%;flex:0 0 auto;white-space:nowrap;min-height:32px;padding:4px 10px}.hdi162-result-options{display:flex;align-items:center;justify-content:flex-end;gap:5px;flex:0 0 auto}.hdi162-result-options .hdi162-option{width:auto;min-width:104px;padding:0 9px}.hdi162-result-options .hdi162-option span{font-size:12px;white-space:nowrap}.hdi162-checklist .hdi162-head{background:#17396f;color:white;font-weight:700;font-size:12px}.hdi162-checklist .hdi-requirement{display:block;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;border-bottom:1px solid #a9bfdc!important}.hdi162-checklist .hdi-requirement[data-checklist-category="ubicacion"]{border-bottom-color:#a8cbb4!important}.hdi162-checklist .hdi162-title{font-weight:550;overflow-wrap:anywhere}.hdi162-checklist .hdi162-option{display:flex;align-items:center;justify-content:center;min-height:30px;border:1px solid #bdcde0;border-radius:5px;background:white;color:#17396f;cursor:pointer;margin:0;padding:0}.hdi162-checklist .hdi162-option input{margin:0;width:16px;height:16px;accent-color:#3468a9}.hdi162-checklist .hdi162-option[data-result="0"] input{accent-color:#25834c}.hdi162-checklist .hdi162-option[data-result="1"] input{accent-color:#c33b3b}.hdi162-checklist .hdi162-option span{display:inline;font-size:12px;font-weight:700;white-space:nowrap}.hdi162-checklist .hdi162-note{padding:0 10px 8px}.hdi162-checklist .hdi162-legend{font-size:12px;color:#536d8e;margin:5px 0}@media(max-width:700px){.hdi162-checklist .hdi162-head{display:none}.hdi162-checklist .hdi162-resultline{grid-template-columns:auto minmax(0,1fr);gap:5px}.hdi162-checklist .hdi162-photo-result{gap:4px}.hdi162-checklist .hdi162-photo-result .hdi-button,.hdi162-checklist .hdi162-photo-result>button{padding:4px 7px;min-height:32px}.hdi162-checklist .hdi162-result-options{gap:3px}.hdi162-checklist .hdi162-result-options .hdi162-option{width:auto;min-width:0;padding:0 5px}.hdi162-checklist .hdi162-row{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:7px}.hdi162-checklist .hdi162-title{grid-column:1/-1}.hdi162-checklist .hdi162-option{gap:4px;min-height:36px;font-size:12px}.hdi162-checklist .hdi162-option span{display:inline;font-size:10px}.hdi162-checklist summary span{float:none;display:block;margin-top:3px}}</style>`;
 return `<div class="hdi162-checklist" data-record="${esc(r.id)}">${css}<div class="hdi162-stats"><span>Requisitos: <b>${r.checklist.length}</b></span><span>Conformes: <b>${counts[0]}</b></span><span>Observados: <b>${counts[1]}</b></span><span>Sin evaluar: <b>${counts[2]}</b></span></div>${groups.map(([key,title])=>{const rows=r.checklist.filter(x=>checklistCategory(x.texto)===key);if(!rows.length)return '';const ok=rows.filter(x=>draft.checklist[x.id].resultado==='Conforme').length;return `<details class="hdi162-group" data-group="${key}" ${draft.groupOpen?.[key]===true?'open':''}><summary>${title}<span>${ok}/${rows.length} conformes</span></summary>${rows.map(x=>{const v=draft.checklist[x.id];return `<div class="hdi-requirement" data-checklist-category="${key}"><div class="hdi162-title">${esc(x.orden)}. ${esc(String(x.texto).replace(/\s*\((?:Corte de vías|Ubicación y manzaneo)\)\s*$/i,''))}</div><div class="hdi162-resultline"><div class="hdi162-photo-result">${photoControls(x,v,edit)}</div><div class="hdi162-result-options">${results.map((result,i)=>`<label class="hdi162-option" data-result="${i}" title="${names[i]}"><input type="radio" name="hdi-c-${esc(x.id)}" data-hdi-check="${esc(x.id)}" value="${esc(result)}" aria-label="${names[i]} — requisito ${esc(x.orden)}" ${v.resultado===result?'checked':''} ${edit?'':'disabled'}><span>${names[i]}</span></label>`).join('')}</div></div><div class="hdi162-note">${photoRowApproved(r,x,v,edit)}</div></div>`}).join('')}</details>`}).join('')}</div>`;
}
function photoControls(x,v,edit){const enabled=edit&&!!v.resultado,mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1;return mobile?`${button('photo-camera','<i class="fa-solid fa-camera"></i>','hdi-outline',`data-id="${esc(x.id)}" ${enabled?'':'disabled'} aria-label="Tomar fotografía"`)}${button('photo-gallery','<i class="fa-regular fa-images"></i>','hdi-outline',`data-id="${esc(x.id)}" ${enabled?'':'disabled'} aria-label="Subir fotografía"`)}`:button('photo-pick','<i class="fa-solid fa-camera"></i> Fotografía','hdi-outline',`data-id="${esc(x.id)}" ${enabled?'':'disabled'}`);}
function photoRowApproved(r,x,v,edit){const files=[...(r.adjuntos||[]).filter(a=>String(a.requisito)===String(x.id)&&!draft.deletes.includes(a.id)),...draft.uploads.filter(a=>a.requisito===String(x.id))];const enabled=edit&&!!v.resultado;return `<div class="hdi-photo-attachments">${edit?`<input hidden type="file" accept="image/*,.jfif" multiple data-photo-gallery="${esc(x.id)}"><input hidden type="file" accept="image/*" capture="environment" data-photo-camera="${esc(x.id)}">`:''}${files.map(a=>{const saved=!!a.id&&!String(a.id).startsWith('local-'),meta=draft.photoUpdates?.[a.id]||{},photoStatus=meta.resultado||a.resultadoFoto||a.resultado||(!saved?v.resultado:''),photoNote=meta.observacion!==undefined?meta.observacion:(a.observacionFoto||a.observacion||'');return `<span class="hdi-photo-item hdi-photo-item-field">${a.base64?`<img class="hdi-photo-thumb" alt="Miniatura de fotografía" src="data:${esc(a.mime)};base64,${esc(a.base64)}">`:`<i class="fa-regular fa-image hdi-photo-saved-icon" aria-hidden="true"></i>`}<span class="hdi-photo-tools"><span class="hdi-photo-label">${a.base64?'Pendiente':'Fotografía'}</span><span class="hdi-photo-status ${photoStatus==='Conforme'?'is-ok':photoStatus==='Observado'?'is-observed':''}">${photoStatus==='Conforme'?'Conforme':photoStatus==='Observado'?'Observado':'Sin clasificación histórica'}</span><span class="hdi-photo-actions">${button(a.base64?'photo-local':'preview','<i class="fa-regular fa-eye"></i>','hdi-outline',`data-id="${esc(a.id)}" data-mode="evidence" aria-label="Ver fotografía"`)}${edit?button('photo-delete','<i class="fa-regular fa-trash-can"></i>','hdi-danger',`data-id="${esc(a.id)}" aria-label="Eliminar fotografía"`):''}</span></span><input class="hdi-photo-observation" data-photo-note="${esc(a.id)}" maxlength="2000" value="${esc(photoNote)}" placeholder="Observación de la fotografía..." ${edit&&enabled?'':'disabled'}></span>`;}).join('')}</div>`;}
function avisoFicha257(r,edit){
  if(!edit||!r.plazosOM5?.filas.length)return '';
  const orden=Ordenes.actual(r,data.hoy);
  if(orden.visita)return '';
  if(orden.reduccion)return '<p class="hdi-info" role="status">La inspección vigente aún requiere una ficha con fotografía.</p>';
  return '<p class="hdi-info" role="status">Ampliación '+esc(orden.numero)+' · Guarda una ficha nueva con fotografía. Se conservan las fichas de las atenciones anteriores.</p>';
}
const electric275=(r,edit=false)=>window.HDPlanoElectricoOM5?.render(r,edit?draft:null,edit)||'';
const tituloReferencia292='Suministro de referencia y punto de entrega';
function referencia292(value,edit=false){
 if(!edit)return '<div style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(value||'Sin registrar')+'</div>';
 return '<textarea id="hdiReferenciaCampo" rows="3" maxlength="32767" aria-label="'+tituloReferencia292+'" placeholder="Describa el suministro de referencia, el punto de entrega y otros datos observados en campo." style="display:block;width:100%;min-height:84px;resize:vertical;box-sizing:border-box">'+esc(value)+'</textarea>';
}
function planoConsulta275(r){
 return (r.planoElectrico?'<h4>Plano eléctrico</h4>'+electric275(r):'')+
  '<h4>'+tituloReferencia292+'</h4>'+referencia292(r.referenciaCampo)+DukeGeo.summary(r.geoSector);
}
function updatePlano275(control){
 const box=control.closest('.hdp275');
 if(!box)return;
 box.outerHTML=electric275(draft.record,true);
 actualizarEntrega259();
}
function renderInspection(r){if(!draft||draft.record.id!==r.id||draft.record.version!==r.version){draft=makeDraft(r);dirty=false;}const edit=canEdit(r),c=draftComplete(),n=r.checklist.filter(x=>draft.checklist[x.id].resultado==='Conforme').length;return panel('03 · Checklist de inspección de campo',`<div class="hdi168-work">${planos274(r)}<div><b>${esc(label(r))}</b> · ${edit?'En edición':'Solo consulta'}</div>${r.observacion?`<p class="hdi-alert"><b>${r.estado==='Observado'?'Observación del supervisor':'Observación anterior del supervisor'}:</b> ${esc(r.observacion)}</p>`:''}<div class="hd-checklist-legend"><span><i class="hd-checklist-vias"></i>Corte de vías</span><span><i class="hd-checklist-ubicacion"></i>Ubicación y manzaneo</span></div><div class="hdi-progress"><div style="width:${r.checklist.length?100*n/r.checklist.length:0}%"></div></div>${compactChecklist(r,edit)}</div>`)+panel('04 · Metrado de redes '+(c?'habilitado':'bloqueado'),`${c?'':'<p class="hdi-alert">Todos los requisitos deben estar conformes antes de registrar los metrados.</p>'}<div class="hdi-filters hdi168-meter">${meters.map(([k,l],i)=>fld(l,inp('hdiMeter-'+k,draft.metrado[k]??'','0','number',`data-hdi-meter="${k}" min="0" max="100000000" step="${[0,4].includes(i)?'any':'1'}" ${c&&edit?'':'disabled'}`))).join('')}</div>`)+(window.HDPlanoElectricoOM5?panel('05 · Plano eléctrico',electric275(r,edit)):'')+panel('06 · '+tituloReferencia292,typeof r.referenciaCampo==='string'?referencia292(draft.referenciaCampo,edit):'<p class="hdi-alert">Para registrar la referencia de campo se requiere la versión REV292 de Apps Script. Actualice la bandeja después de la publicación.</p>')+panel('07 · '+DukeGeo.title,'geoSector' in r?DukeGeo.field(draft.geoSector,edit,draft.geoChanged):'<p class="hdi-alert">Actualice Apps Script para habilitar la ubicación del sector.</p>')+panel('08 · Fichas de inspección',avisoFicha257(r,edit)+window.HDFichasOM5.render(r,draft,edit))+panel('09 · Generar informe',report179(r))+`<div class="hdi-actions">${edit?accionesCampo259():''}${button('close-detail','Cerrar detalle','hdi-outline')}</div>`;}
function notices(rs){const alerts=rs.filter(r=>r.estado!=='Anulado'&&(r.estado==='Asignado'||r.estado==='Observado'||r.estado==='Conforme'||(!timing(r).presented&&timing(r).delta<=2)));if(!alerts.length)return '';return `<details class="hdi-details"><summary>${data.admin?'Alertas de inspecciones':'Alertas de mis inspecciones'} (${alerts.length})</summary><div class="hdi-notice-list">${alerts.slice(0,30).map((r,i)=>`<button type="button" data-hdi-act="notice" data-id="${esc(r.id)}"><i class="fa-solid ${r.estado==='Conforme'?'fa-check-circle':r.estado==='Observado'?'fa-exclamation-circle':r.estado==='Asignado'?'fa-clipboard-list':'fa-clock'}"></i> ${esc((i+1)+'. '+txt(sector(r)))} · ${esc(r.estado==='Conforme'?'Inspección aprobada':r.estado==='Observado'?'Observación del supervisor':r.estado==='Asignado'?'Asignación pendiente de iniciar':timing(r).condition)}${!timing(r).presented?' · '+esc(timing(r).condition):''}</button>`).join('')}</div>${alerts.length>30?'<p class="hdi-muted">Se muestran las primeras 30 alertas; consulta todos los expedientes en la bandeja.</p>':''}</details>`;}
/* Motor compartido de atención por orden. Todas las fechas se comparan como días calendario. */
const Ordenes=(()=>{
  const campos=['RedesMT','PostesMT','SED','PostesBT','RedesBT'];
  const fechaOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T00:00Z').toISOString().slice(0,10)===s;
  function metrado(m){
    if(!m||!campos.every((k,i)=>{
      const v=String(m[k]??'').trim();
      return /^\d+(\.\d+)?$/.test(v)&&Number(v)<=1e8&&(i===0||i===4||Number.isInteger(Number(v)));
    }))return false;
    return campos.some(k=>Number(m[k])>0)&&
      (Number(m.RedesMT)>0)===(Number(m.PostesMT)>0)&&
      (Number(m.RedesBT)>0)===(Number(m.PostesBT)>0);
  }
  function ficha(a){
    const stamp=String(a.fecha||'');
    return !a.requisito&&!a.eliminado&&!!a.id&&a.mime==='image/jpeg'&&
      /^FICHA_OM5__[A-Za-z0-9_-]{1,60}\.jpg$/.test(a.nombre)&&
      fechaOk(stamp.slice(0,10))&&/^ [0-2]\d:[0-5]\d/.test(stamp.slice(10))&&Number(stamp.slice(11,13))<24;
  }
  function corte(r){
    const c=r.checklist||[];
    return {evaluados:c.filter(x=>['Conforme','Observado'].includes(x.resultado)).length,
      conformes:c.filter(x=>x.resultado==='Conforme').length,total:c.length,
      metrados:metrado(r.metrado),fichas:(r.adjuntos||[]).filter(ficha).map(a=>({id:a.id,fecha:a.fecha,numero:a.nombre.slice(11,-4)})).reverse().sort((a,b)=>b.fecha.localeCompare(a.fecha))};
  }
  // El fin del plazo incluye el día completo. El inicio de una ampliación
  // incluye el instante de otorgamiento y excluye las fichas ya existentes.
  function instante(v){
    const t=String(v||'').replace('T',' ');
    if(!fechaOk(t.slice(0,10)))return '';
    if(t.length===10)return t+' 00:00:00';
    const m=/^(\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d)(:[0-5]\d)?(?:\.\d+)?$/.exec(t);
    return m?m[1]+(m[2]||':00'):'';
  }
  function ultimaFicha(o,prox,fichas,vinculos,hoy){
    const desde=instante(o.fecha),hasta=prox?instante(prox.fecha):hoy+' 23:59:59';
    if(!desde||!hasta||desde>hasta)return;
    const corteReal=o.cierre&&!o.cierre.estimada&&Array.isArray(o.cierre.fichas);
    const previas=corteReal?new Set(o.cierre.fichas.map(f=>String(f.id))):null;
    let visita,mayor='';
    for(const f of fichas){
      const id=String(f.id||''),orden=vinculos.get(id);
      if((orden&&orden!==o.id)||(previas&&previas.has(id)))continue;
      const fecha=instante(f.fecha);
      if(!fecha||fecha<desde||fecha>hasta||fecha<=mayor)continue;
      // Un registro histórico sin vínculo ni corte no puede acreditar dos órdenes a la vez.
      if(o.numero&&!orden&&!corteReal&&fecha===desde)continue;
      mayor=fecha;visita=f;
    }
    return visita;
  }
  // REV262. Guardar los requisitos habilita la entrega. Solo PRESENTAR detiene el plazo.
  function resultado(entrega,limite,fin,cierre){
    const presentacion=fechaOk(entrega)?entrega:'';
    const atendida=!!presentacion,comparar=presentacion||fin,tarde=comparar>limite;
    const cierrePorAmpliacion=atendida?'':cierre;
    // REV263. En el historial, fin es el día de la siguiente ampliación.
    // Ese corte conserva la condición de entonces sin crear otra atención.
    const estado=atendida?(tarde?'Atendido fuera de plazo':'Atendido dentro de plazo'):
      (tarde?'Pendiente fuera de plazo':'Pendiente dentro de plazo');
    return {presentacion,atendida,comparar,tarde,cierrePorAmpliacion,estado};
  }
  function plazoVigente(r,hoy){
    // Una observación devuelve la inspección al técnico hasta que vuelva a presentarla.
    const entregada=r.estado==='Por revisar'||r.estado==='Conforme';
    return resultado(entregada?String(r.presentacion||'').slice(0,10):'',r.limite,hoy,'');
  }
  // REV265. Al corregir o retirar un movimiento, se mantiene el sentido
  // de sus dos enlaces con las fechas adyacentes.
  function respetaCambio(anterior,limite,reduccion){
    return reduccion?limite<anterior:limite>anterior;
  }
  // REV266. Adelantar la fecha vigente siempre deja constancia del plazo sustituido.
  // Si una reducción se prolonga hasta alcanzar el plazo previo, ya es una ampliación.
  function nuevoAlEditar(f,siguiente,fecha){
    return !!f&&!siguiente&&(fecha<f.limite||(f.reduccion===true&&fecha>=f.previa));
  }
  function validaCambio(previa,limite,reduccion,siguiente,baja){
    if(!baja&&!respetaCambio(previa,limite,reduccion))return false;
    return !siguiente||respetaCambio(baja?previa:limite,siguiente.limite,siguiente.reduccion);
  }
  const cache=new WeakMap();
  function evaluar(r,hoy){
    const prev=cache.get(r);
    if(prev&&prev.v===r.version&&prev.estado===r.estado&&prev.presentacion===r.presentacion&&prev.limite===r.limite&&prev.hoy===hoy&&prev.base===r.resumen254&&prev.plazos===r.plazosOM5)return prev.ordenes;
    const lista=[{id:'inicio',numero:0,fecha:r.inicio,limite:r.limiteOriginal,asignado:r.origen},...r.plazosOM5.filas];
    const vinculos=new Map(r.plazosOM5.vinculosFicha||[]);
    const actual=r.resumen254||corte(r);
    // Una reducción cambia la fecha de entrega de la misma visita.
    // Solo una ampliación inicia otra orden de campo.
    let campo=lista[0];
    const ordenes=lista.map((o,i)=>{
      if(!o.reduccion)campo=o;
      const prox=lista[i+1],datos=prox?.cierre||actual,inicio=String(o.fecha||'').slice(0,10);
      const fin=prox?prox.fecha.slice(0,10):hoy;
      const visita=ultimaFicha(campo,prox,datos.fichas,vinculos,hoy);
      const completa=datos.total===16&&datos.evaluados===16;
      const listaParaPresentar=!!(completa&&datos.conformes===16&&datos.metrados&&visita);
      const limite=prox?o.limite:r.limite;
      const plazo=prox?resultado(prox.presentacionPrevia,limite,fin,prox.fecha):plazoVigente(r,hoy);
      const cierrePorReduccion=prox&&prox.reduccion?plazo.cierrePorAmpliacion:'';
      if(cierrePorReduccion)plazo.cierrePorAmpliacion='';
      return {id:o.id,numero:o.numero,inicio,otorgada:o.fecha,limite,activa:!prox,fin,visita,
        reduccion:!!o.reduccion,cierrePorReduccion,
        estimada:!!prox&&(!prox.cierre||!!datos.estimada),completa,listaParaPresentar,
        responsable:prox?.responsableCierre||r.responsable,datos,...plazo};
    });
    cache.set(r,{v:r.version,estado:r.estado,presentacion:r.presentacion,limite:r.limite,hoy,ordenes,base:r.resumen254,plazos:r.plazosOM5});
    return ordenes;
  }

  function actual(r,hoy){const a=evaluar(r,hoy);return a[a.length-1];}
  function vencida(r,hoy){return hoy>actual(r,hoy).limite;}
  return {metrado,ficha,corte,evaluar,actual,vencida,fechaOk,plazoVigente,respetaCambio,validaCambio,nuevoAlEditar};
})();


// Las dos bandejas comparten la misma evaluación. Las consultas externas y
// el dashboard siguen recibiendo el contrato de datos original.
function fechaHora257(v){
  const s=String(v||'');
  return fmt(s.slice(0,10))+(s.length>10?' '+s.slice(11,19):'');
}
function tiempo254(r){
  if(!r.plazosOM5)return timing(r);
  if(r.estado==='Anulado')return {...timing(r),condition:'—'};
  const t=timing(r),o=Ordenes.actual(r,data.hoy),delta=dayDiff(o.limite,o.comparar);
  return {...t,condition:o.estado,excess:Math.max(0,-delta),delta,
    plazo:Math.max(0,dayDiff(o.limite,o.inicio)),elapsed:Math.max(0,dayDiff(o.comparar,o.inicio)),
    remaining:o.atendida?0:Math.max(0,delta),presented:o.atendida};
}
function nombre254(id){
  return data.personal?.find(p=>p.usuario===id)?.nombre||data.asignaciones.find(x=>x.responsable===id)?.nombre||id||'—';
}
function dialogo254(titulo,contenido){
  // El evento close puede llegar después de abrir el cálculo de otra orden.
  $('hd254Calculo')?.remove();
  const d=document.createElement('dialog');d.id='hd254Calculo';
  d.innerHTML='<header><strong></strong><button type="button" aria-label="Cerrar">×</button></header><div id="hd254Resultado">'+contenido+'</div>';
  d.querySelector('strong').textContent=titulo;
  d.querySelector('button').onclick=()=>d.close();
  d.onclose=()=>d.remove();
  document.body.appendChild(d);d.showModal();
}
async function consultar254(proceso,consulta,lista){
  const versiones=Object.fromEntries(lista.map(r=>[r.id,r.version]));
  const res=await request('amplInspReadProcess',{process:proceso,supervisionOM5:'S253',
    consulta,ids:lista.map(r=>r.id),versiones});
  if(!res?.success||res.process!==proceso||res.supervisionOM5!=='S253'||!Array.isArray(res.asignaciones))
    throw Error(res?.message||'Actualiza primero la versión de Apps Script para inspecciones OM5.');
  const recibidos=new Map(res.asignaciones.map(x=>[x.id,x]));
  if(lista.some(x=>recibidos.get(x.id)?.version!==x.version||!Array.isArray(recibidos.get(x.id)?.checklist)))
    throw Error('Cambió la inspección. Actualiza esta bandeja antes de continuar.');
  if(res.hoy)data.hoy=res.hoy;
  // La exportación omite evidencias. Usar el estado ya conciliado de la misma versión.
  return lista.map(x=>({...x,...recibidos.get(x.id),...(consulta==='excel'?{estado:x.estado,actividad:x.actividad}:{})}));
}
async function detalle254(id){
  const proceso=view;
  if(processLoading.has(proceso)||!(await guard()))return;
  if(detailId===id){detailId='';render();return;}
  const r=data.asignaciones.find(x=>x.id===id);
  if(!r||!r.plazosOM5)return;
  const g=generation;
  setBusy(true);
  try{
    if(!Array.isArray(r.checklist)){
      const [full]=await consultar254(proceso,'detalle',[r]);
      if(g!==generation||view!==proceso||!data.asignaciones.includes(r))return;
      Object.assign(r,full);
    }
    detailId=id;render();
    $(proceso==='super'?'detalleSuper':'hdiInspectionDetail')?.scrollIntoView({block:'start'});
  }finally{if(g===generation)setBusy(false);}
}
// Solo aplicar una confirmación del servidor sobre la versión que este validó.
function sincronizarRegistroInsp(store,cambios){
  if(!Array.isArray(store.registros))return false;
  const indices=new Map(store.registros.map((r,i)=>[String(r.__HD_ID),i])),plan=[];
  for(const p of cambios){
    const index=indices.get(String(p.expedienteId));
    if(index===undefined)continue;
    const row=store.registros[index],field=Object.keys(row).find(k=>canon(k)==='estadoinspeccionventas');
    if(!field||!p.estadoRegistro||!Number.isFinite(p.versionActualOM5)||
       Number(row.__HD_VERSION)!==p.versionPreviaOM5)return false;
    plan.push([index,{...row,[field]:p.estadoRegistro,__HD_VERSION:p.versionActualOM5}]);
  }
  for(const [i,row] of plan)store.registros[i]=row;
  return true;
}
function aplicar254(res,op,origen){
  if(res.hoy)data.hoy=res.hoy;
  const afectadas=new Map(res.cambiosPlazo.map(p=>[p.id,p]));
  const bases=new Map(origen.map(r=>[r.id,r]));
  for(const k of ['mine','super']){
    const list=processCache[k]?.asignaciones;
    if(!list)continue;
    const posiciones=new Map(list.map((r,i)=>[r.id,i]));
    for(const [id,p] of afectadas){
      const pos=posiciones.get(id);
      if(k==='mine'&&(p.estado==='Anulado'||(!data.admin&&p.responsable!==data.usuario))){
        if(pos!==undefined)list[pos]=null;
        continue;
      }
      const base=bases.get(id),local=list[pos];
      const anterior=local&&local.version===base.version?local:base;
      const {eventos,estadoRegistro,...cambio}=p;
      // Conservar la reconstrucción de plazos antiguos en operaciones sin lectura de evidencias.
      if(!p.resumen254&&p.plazosOM5?.filas.some(x=>!x.cierre)){
        const previas=new Map((anterior.plazosOM5?.filas||[]).map(x=>[x.id,x]));
        for(const f of p.plazosOM5.filas)if(!f.cierre&&previas.has(f.id))f.cierre=previas.get(f.id).cierre;
      }
      const nueva={...anterior,...cambio,historial:[...(anterior.historial||[]),...(eventos||[])]};
      // Los cambios ligeros de supervisor devuelven los plazos sin repetir el checklist.
      if(nueva.estado==='Observado'&&nueva.plazosOM5?.avanceConforme258){
        const o=Ordenes.actual(nueva,data.hoy);
        if(o.listaParaPresentar){
          nueva.estado='En proceso';nueva.actividad='Presentación de inspección';
        }else nueva.actividad='Subsanación de observaciones';
      }
      if(estadoRegistro&&nueva.expediente){
        const key=Object.keys(nueva.expediente).find(x=>canon(x)==='estadoinspeccionventas');
        if(key)nueva.expediente={...nueva.expediente,[key]:estadoRegistro};
      }
      if(pos===undefined)list.push(nueva);else list[pos]=nueva;
    }
    for(let i=list.length-1;i>=0;i--)if(!list[i])list.splice(i,1);
  }
  if(op==='anular')processCache.derive=null;
}
function clic254(e){
  const b=e.target.closest('#hdiOpsBody [data-calculo],#compactOps [data-accion]');
  if(!b||b.disabled||busy||!allowed()||activePage!=='ops')return;
  if(b.dataset.accion)plazosOM5.elegir(b.dataset.accion);
  else verCalculo(b.dataset.calculo,b.dataset.orden);
}


function tipo254(r,k){
 if(r.estado==='Anulado')return false;
 const o=Ordenes.actual(r,data.hoy);
 return k==='review'?r.estado==='Por revisar':k==='timely'?o.atendida&&!o.tarde:k==='delayed'?o.atendida&&o.tarde:k==='all'||(k==='done'&&o.atendida)||(k==='pending'&&!o.atendida)||(k==='late'&&!o.atendida&&o.tarde);
}
// Solo cuentan los plazos vigentes. Los cierres muestran la causa y la fecha.
const cierreOM5=o=>o.cierrePorReduccion||o.cierrePorAmpliacion;
const etiquetaPlazoOM5=o=>o.cierrePorReduccion?'Cerrado por reducción de plazo':
  o.cierrePorAmpliacion?'Cerrado por ampliación de plazo':o.estado;
const nombreCambioOM5=o=>o.reduccion?'Reducción':'Ampliación';
const condicionCierreOM5=o=>o.tarde?'Fuera de plazo':'Dentro de plazo';
function fechasCompartidas(r,texto=false){
 if(r.estado==='Anulado')return [esc(fmt(r.limite)),'—'];
 const fechas=[],plazos=[];
 for(const o of Ordenes.evaluar(r,data.hoy)){
   const leyenda=o.numero?(o.reduccion?'Reducción ':'Amp. ')+o.numero:'Plazo original';
   const contexto=leyenda+' desde el '+fmt(o.inicio)+' · '+nombre254(o.responsable);
   if(!texto)fechas.push('<div class="hd252-linea" title="'+esc(contexto)+'"><b>'+fmt(o.limite)+'</b><small>'+leyenda+'</small></div>');
   const ayuda='Ver cálculo de '+leyenda.toLowerCase()+' · '+sector(r);
   const etiqueta=etiquetaPlazoOM5(o);
   const pista=o.atendida?'Entrega del '+fmt(o.presentacion):
     cierreOM5(o)?condicionCierreOM5(o)+' · '+fmt(o.fin):'';
   if(texto){
     fechas.push(fmt(o.limite)+' · '+leyenda);
     plazos.push(etiqueta+(pista?' · '+pista:''));
     continue;
   }
   const clase=(cierreOM5(o)?'hd260-cierre ':'')+(o.tarde?'hdi-red':'');
   plazos.push('<div class="hd252-linea"><button class="hdi-tag ver-calculo '+clase+'" data-calculo="'+esc(r.id)+'" data-orden="'+esc(o.id)+'" title="'+esc(ayuda)+'" aria-label="'+esc(etiqueta+'. '+(pista?pista+'. ':'')+ayuda)+'">'+esc(etiqueta)+'</button>'+(pista?'<small>'+pista+'</small>':'')+'</div>');
 }
 const sep=texto?'\n':'';
 return [fechas.join(sep),plazos.join(sep)];
}
function verCalculo(id,clave){
 const r=data.asignaciones.find(x=>x.id===id);if(!r)return;const o=Ordenes.evaluar(r,data.hoy).find(x=>x.id===clave);
 if(!o)return;
 const campos=[['Responsable',nombre254(o.responsable)],['Inicio de la orden',fechaHora257(o.otorgada)],
   ['Fecha máxima',fmt(o.limite)],['Presentación al supervisor',o.atendida?fmt(o.presentacion):'Sin presentación']];
 const cual=o.numero?nombreCambioOM5(o)+' '+o.numero:'Asignación inicial';
 if(cierreOM5(o)){
   campos.push([o.cierrePorReduccion?'Cierre por reducción':'Cierre por ampliación',fechaHora257(cierreOM5(o))],
     ['Condición al cierre',condicionCierreOM5(o)]);
 }else if(!o.atendida)campos.push(['Fecha de consulta',fmt(o.comparar)]);
 const texto=o.atendida?'Se compara la fecha de presentación del informe al supervisor con la fecha máxima de esta orden.':
   o.cierrePorReduccion?'El supervisor adelantó la fecha máxima. Solo se computa el plazo vigente. Se conserva el avance de la inspección.':
   o.cierrePorAmpliacion?'Al otorgar la siguiente ampliación aún no se había presentado el informe. El plazo anterior quedó cerrado en esa fecha y ya no se cuenta como pendiente activo.':
   'Hasta que el técnico presente el informe al supervisor, se compara la fecha de consulta con la fecha máxima de esta orden.';
 const mensaje=o.estimada?'El historial se reconstruyó con los datos disponibles hasta el siguiente cambio de plazo.':'';
 const vencida=o.activa&&!o.atendida&&o.tarde&&canEdit(r);
 const cuadro=filas=>'<dl class="cuadro">'+filas.map(([titulo,valor])=>'<div><dt>'+esc(titulo)+'</dt><dd>'+esc(valor)+'</dd></div>').join('')+'</dl>';
 // La evidencia de campo se consulta aparte y no interviene en la comparación.
 const avance=[['Checklist',o.datos.evaluados+'/16 evaluados · '+o.datos.conformes+' conformes · '+(o.datos.evaluados-o.datos.conformes)+' observados'],
   ['Metrado',o.datos.metrados?'Válido':'Pendiente o incompleto'],
   ['Última ficha válida',o.visita?fechaHora257(o.visita.fecha)+' · '+o.visita.numero:'Sin ficha de esta orden']];
 const resultado='<div class="resultado'+(cierreOM5(o)?' hd260-cierre':'')+'">'+fmt(o.comparar)+(o.tarde?' &gt; ':' ≤ ')+fmt(o.limite)+badge(etiquetaPlazoOM5(o),o.tarde)+'</div>';
 dialogo254(cual+' · '+sector(r),cuadro(campos)+resultado+'<p>'+esc(texto)+'</p>'+
   (mensaje?'<p class="nota">'+esc(mensaje)+'</p>':'')+(vencida?'<p>El técnico puede continuar y presentar fuera de plazo.</p>':'')+
   '<details class="hdi-details"><summary>Avance de la inspección</summary>'+cuadro(avance)+'<h4>'+tituloReferencia292+' · Registro vigente</h4><div id="hdRefPlazo292"></div></details>');
 const ref=$('hdRefPlazo292');
 if(ref){
  if(typeof r.referenciaCampo==='string')ref.innerHTML=referencia292(r.referenciaCampo)+DukeGeo.summary(r.geoSector);
  else ref.closest('details').addEventListener('toggle',function cargar(){
    if(!this.open)return;
    this.removeEventListener('toggle',cargar);
    mostrarReferencia292(ref,r.expedienteId,r.id);
  });
 }
}
function detalleAsignado(r){
  if(!r||!Array.isArray(r.checklist))return '';
  if(canEdit(r)){
    const aviso=Ordenes.vencida(r,data.hoy)?'<p class="hdi-info" role="status">Plazo vencido el '+fmt(r.limite)+'. Puedes guardar avances y presentar a supervisión. La entrega se registrará fuera de plazo.</p>':'';
    return '<div id="hdiInspectionDetail">'+aviso+renderInspection(r)+'</div>';
  }
  // Mostrar los datos persistidos sin inicializar el formulario ni restaurar borradores.
  const aviso=r.estado==='Por revisar'?'En revisión del supervisor.':
    r.estado==='Conforme'?'Inspección finalizada.':'';
  return '<div id="hdiInspectionDetail" data-solo-consulta="true">'+
    '<div class="hdi-info" role="status"><strong>Solo consulta</strong>'+(aviso?'<span>'+esc(aviso)+'</span>':'')+'</div>'+
    readDetail(r,undefined,{readOnly:true,checklistPhotos:true,consultaAsignada:true})+
    '<div class="hdi-actions">'+button('close-detail','Cerrar detalle','hdi-outline')+'</div></div>';
}
function subsanacion257(r){
  return r.estado==='Observado'&&stage(r)==='Subsanación de observaciones'&&!!r.plazosOM5?.filas.length;
}
function actividadBandeja(r){return stage(r)==='Subsanación documental'||subsanacion257(r)?'Subsanación de observaciones de campo':stage(r);}
function estadoBandeja(r){return (subsanacion257(r)||stage(r)==='Subsanación documental'||stage(r)==='Subsanación de observaciones de campo')?'Observado / Subsanación de observaciones de campo':[r.estado,stage(r)].join(' / ');}
function renderMineRow(r,i,f){
 const vencida=Ordenes.vencida(r,data.hoy);
 const titulo=!canEdit(r)?'Solo consulta · '+sector(r):'Trabajar en '+sector(r);
 const ojo=button('detail','<i class="fa-regular fa-eye" aria-hidden="true"></i>','hdi-outline','data-id="'+esc(r.id)+'" aria-label="'+esc(titulo)+'" title="'+esc(titulo)+'"');
 const accion=vencida&&!Ordenes.actual(r,data.hoy).atendida?'<span class="cerrado">'+ojo+'<small>Vencida</small></span>':ojo;
 const actividad=esc(actividadBandeja(r));
 return row([esc(f.page*25+i+1),accion,esc(sector(r)),...(data.admin?[esc(r.nombre)]:[]),actividad,checkResumen(r),fmt(r.inicio),...fechasCompartidas(r)]).replace('<tr>','<tr data-hdi-assignment="'+esc(r.id)+'">');
}
function checkResumen(r,texto=false){
 const n=Ordenes.actual(r,data.hoy).datos;
 if(texto)return n.evaluados+'/16'+(n.conformes<n.evaluados?'\n'+(n.evaluados-n.conformes)+' obs.':'');
 return '<span title="'+n.conformes+' conformes y '+(n.evaluados-n.conformes)+' observados">'+n.evaluados+'/16</span>'+(n.conformes<n.evaluados?'<small class="obsCampo">'+(n.evaluados-n.conformes)+' obs.</small>':'');
}
function renderMine(){
 const f=filters.mine,rs=currentList(),p=page(rs,f),mine=data.asignaciones.filter(r=>r.estado!=='Anulado'&&(data.admin||r.responsable===data.usuario)&&inPeriod(r.inicio,f)&&(!f.stage||stage(r)===f.stage)&&search(r,f.q)),r=mine.find(x=>x.id===detailId);
 return panel('01 · Resumen de inspecciones asignadas','<div class="hdi-metrics">'+['all','done','pending','late'].map(k=>metric(k,mine.filter(r=>tipo254(r,k)).length,'mine-kind',f.kind===k)).join('')+'</div>')+
   panel('02 · Bandeja de inspecciones','<div class="hdi-barra-excel">'+botonExcelBandeja()+'</div>'+tableFit(['Ítem','Acción','Sector',...(data.admin?['Responsable']:[]),'Actividad pendiente','Checklist','Derivación','Fecha máxima','Plazo'],p.rs.map((x,i)=>renderMineRow(x,i,f)))+p.foot)+
   detalleAsignado(r);
}

/* REV174: vista de derivaciones compartida; no modifica el historial persistido. */
function history(r,records=[]){
 const names=new Map(),key=v=>txt(v).trim().toLowerCase(),add=(id,name)=>{if(key(id)&&txt(name).trim())names.set(key(id),txt(name).trim());};
 if(typeof appData!=='undefined'&&Array.isArray(appData?.Personal))for(const p of appData.Personal)if(p&&typeof p==='object')add(p.usuario||p.Usuario||p.USUARIO||p[4],p.Nombre_Completo||p.Nombre||p[1]);
 for(const p of data?.personal||[])add(p.usuario,p.nombre);
 for(const a of [...(data?.asignaciones||[]),...records,r])add(a.responsable,a.nombre);
 const person=v=>names.get(key(v))||txt(v)||'—',labels={DERIVAR:'Derivación inicial',REASIGNAR:'Reasignación',AMPLIAR:'Ampliación de plazo',REDUCIR_PLAZO:'Reducción de plazo',EDITAR_REDUCCION:'Edición de reducción',ELIMINAR_REDUCCION:'Eliminación de reducción',ANULAR:'Anulación de derivación'},events=(r.historial||[]).filter(h=>Object.prototype.hasOwnProperty.call(labels,h.accion)).slice().sort((a,b)=>txt(a.fecha).localeCompare(txt(b.fecha)));
 const detail=h=>{let d=h.detalle;if(typeof d==='string'){try{d=JSON.parse(d)}catch{d=null}}return d&&typeof d==='object'&&!Array.isArray(d)?d:{};};
 let responsible='',due='';const rows=events.map((h,i)=>{const d=detail(h),op=h.accion;let previous=responsible,next=responsible,oldDue=due,newDue=due;
 if(op==='DERIVAR'){previous='';next=d.responsable||'';oldDue='';newDue=d.limite||'';}
 if(op==='REASIGNAR'){previous=d.responsableAnterior||responsible;next=d.responsableNuevo||'';}
 const cambio=op==='AMPLIAR'||op==='REDUCIR_PLAZO'||op==='EDITAR_REDUCCION'||op==='ELIMINAR_REDUCCION';
 if(cambio){oldDue=d.plazoAnterior||due;newDue=d.plazoNuevo||'';}
 if(op==='ANULAR')next='';
 responsible=next;due=cambio&&d.vigenciaNueva||newDue;
 const date=txt(h.fecha),match=date.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/),when=match?fmt(match[1])+' '+match[2]:fmt(date),deadline=cambio?`${fmt(oldDue)} → ${fmt(newDue)}`:fmt(newDue);
 return row([esc(i+1),esc(when),`<b>${esc(labels[op])}</b>`,esc(person(previous)),esc(person(next)),esc(deadline),esc(d.motivo||d.instrucciones||'—'),esc(person(h.usuario))]);});
 const metrics=Object.entries(labels).filter(([op])=>!op.startsWith('EDITAR_')&&!op.startsWith('ELIMINAR_')&&(op!=='REDUCIR_PLAZO'||events.some(h=>h.accion===op))).map(([op,label])=>`<div><small>${esc(label)}</small><strong>${events.filter(h=>h.accion===op).length}</strong></div>`).join('');
 return `<details class="hdi-details"><summary>Historial de derivaciones (${events.length})</summary><div class="hdi-metrics">${metrics}</div>${rows.length?table(['Ítem','Fecha y hora','Operación','Responsable anterior','Responsable asignado','Fecha máxima','Motivo / instrucciones','Usuario que realizó la operación'],rows):'<p class="hdi-muted">No existen derivaciones registradas en el historial.</p>'}<div class="hdi-info"><span><b>${r.estado==='Anulado'?'Última asignación (anulada)':'Asignación vigente'}:</b> ${esc(person(r.responsable))}</span><span><b>Fecha máxima:</b> ${esc(fmt(r.limite))}</span><span><b>Estado:</b> ${esc(r.estado||'—')}</span></div></details>`;
}
function supervisionHistory183(r){const events=(r.historial||[]).filter(h=>['APROBAR','OBSERVAR','REVERTIR_CONFORMIDAD'].includes(h.accion));const labels={APROBAR:'Conformidad',OBSERVAR:'Observación',REVERTIR_CONFORMIDAD:'Reversión de conformidad'};return `<details class="hdi-details" data-hdi-super-history><summary>Historial de supervisión (${events.length})</summary><div class="hdi-filters">${fld('Fecha de inicio','<input type="date" data-hdi-history-from>')}${fld('Fecha de fin','<input type="date" data-hdi-history-to>')}</div><p data-hdi-history-error class="hdi-muted" role="status"></p>${table(['Ítem','Fecha y hora','Operación','Estado anterior','Estado nuevo','Motivo','Responsable'],events.map((h,i)=>{const d=h.detalle||{},date=txt(h.fecha),match=date.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);return row([esc(i+1),`<span data-hdi-history-date="${esc(date.slice(0,10))}">${esc(match?fmt(match[1])+' '+match[2]:date)}</span>`,esc(labels[h.accion]),esc(d.anterior||'—'),esc(d.estado||'—'),esc(d.motivo||'—'),esc((data?.personal||[]).find(p=>p.usuario===h.usuario)?.nombre||h.usuario)]);} ))}</details>`;}
function filterSuperHistory183(el){const box=el.closest('[data-hdi-super-history]');if(!box)return;const from=box.querySelector('[data-hdi-history-from]').value,to=box.querySelector('[data-hdi-history-to]').value,invalid=from&&to&&from>to;box.querySelector('[data-hdi-history-error]').textContent=invalid?'La fecha de inicio no puede ser posterior a la fecha de fin.':'';let n=0;for(const date of box.querySelectorAll('[data-hdi-history-date]')){const tr=date.closest('tr'),d=date.dataset.hdiHistoryDate;tr.hidden=!!invalid||!!from&&d<from||!!to&&d>to;tr.style.display=tr.hidden?'none':'';if(!tr.hidden)tr.cells[0].textContent=++n;}}
function report179(r){const t=token(),g=generation;return window.HDInformeOM5?.controls(r,{valid:()=>!!t&&allowed()&&t===token()&&g===generation,dirty:()=>false,unsaved:hayCambios275,verify:async()=>{const res=await request("amplInspConsult",{}, {expedienteId:r.expedienteId});const current=res?.asignaciones?.find(a=>a.id===r.id);if(!res?.success||!current||current.estado!==r.estado||Number(current.version)!==Number(r.version))throw Error("La inspección cambió. Actualiza la consulta antes de generar el informe.");return current;},signature:async(f)=>request("hdFirma188Report",{}, {id:r.id,version:r.version,formato:f})})||'';}
function searchInspectionDetail193(r){return `${planos274(r)}<h4>Checklist aplicado</h4>${consultChecklist173(r)}<h4>Metrados</h4><dl class="hdi-meters">${meters.map(([k,l])=>`<div><dt>${esc(l)}</dt><dd>${esc(r.metrado[k]??'—')}</dd></div>`).join('')}</dl>${planoConsulta275(r)}${window.HDFichasOM5.render(r,{uploads:[],deletes:[]},false)}`;}
function readDetail(r,displayItem,options={}){const t=r.plazosOM5?tiempo254(r):timing(r,options.hoy);return panel(displayItem===undefined?label(r):'Ítem '+displayItem+' — '+txt(sector(r)),`<div class="hdi-info"><b>${esc(r.nombre)}</b><span>${esc(stage(r))}</span><span>${esc(fmt(r.inicio))} → ${esc(fmt(r.limite))}</span>${badge(t.condition,t.excess>0)}</div>${options.readOnly?`<p><b>Estado:</b> ${esc(r.estado)} · <b>Derivado por:</b> ${esc(r.derivadoPor)} · <b>Plazo original:</b> ${esc(fmt(r.limiteOriginal))}</p><p><b>Instrucciones:</b> ${esc(r.instrucciones||'—')}</p>`:''}${planos274(r)}${options.checklistPhotos?'':registration(r,options.fields)}<h4>Checklist aplicado</h4>${(options.readOnly||options.checklistPhotos)?consultChecklist173(r,options.consultaAsignada):table(['N.º','Requisito','Resultado','Observación'],r.checklist.map(c=>row([esc(c.orden),esc(c.texto),esc(c.resultado||'Sin evaluar'),esc(c.observacion)])))}<h4>Metrados</h4><dl class="hdi-meters">${meters.map(([k,l])=>`<div><dt>${esc(l)}</dt><dd>${esc(r.metrado[k]??'—')}</dd></div>`).join('')}</dl><p><b>Fecha de inspección:</b> ${esc(fmt(r.fechaInspeccion))} · <b>Presentación:</b> ${esc(fmt(r.presentacion))} · <b>Conformidad:</b> ${esc(fmt(r.conformidad))}</p><p><b>${r.observacion&&r.estado!=='Observado'?'Observaciones anteriores del supervisor':'Observaciones del supervisor'}:</b> ${esc(r.observacion||'—')}</p>${options.checklistPhotos?'':documentList((r.adjuntos||[]).filter(a=>!window.HDFichasOM5.is(a)),'evidence',options.readOnly)}${planoConsulta275(r)}<h4>Fichas de inspección</h4>${window.HDFichasOM5.render(r,{uploads:[],deletes:[]},false)}${report179(r)}${options.readOnly?'':button('close-detail','Cerrar detalle','hdi-outline')}`);}
const plazosOM5=(()=>{
  const operaciones=['aprobar','observar','revertir','reasignar','ampliarDerivar','anular','editarAmpliacion','eliminarAmpliacion'];
  const nombre=(id,n)=>n||data.personal?.find(p=>p.usuario===id)?.nombre||id||'—';
  const elegidos=()=>data.asignaciones.filter(r=>supPick.has(r.id));
  const editable=r=>!r.expedienteEliminado&&['Asignado','En proceso','Observado','Subsanación documental'].includes(r.estado)&&r.plazosOM5&&!r.plazosOM5.aviso;
  const firma=rs=>JSON.stringify(rs.map(r=>[r.id,r.version]));
  const vacio=()=>({clave:'',tipo:'',id:'',fecha:'',tecnico:'',razon:'',borradores:{}});
  let estado=vacio(),previo=null,confirmando=false,desplegado=true;
  function limpiar(){estado=vacio();previo=null;form.reason='';}
  function alCambiarSeleccion(){limpiar();desplegado=true;}
  function leer(){
    if(!$('compactOps'))return;
    if($('hdiReason'))estado.razon=$('hdiReason').value;
    if($('hdFecha252'))estado.fecha=$('hdFecha252').value;
    if($('hdTecnico252'))estado.tecnico=$('hdTecnico252').value;
    if($('compactHistory'))desplegado=$('compactHistory').open;
    form.reason=estado.razon;
  }
  const fechas=fechasCompartidas;
  const movimiento=f=>nombreCambioOM5(f)+' '+f.numero;
  const tituloAccion=(k,f)=>f?.reduccion?(k==='eliminarAmpliacion'?'Eliminar reducción':'Editar reducción'):labels[k];
  function historial(r,puede){
    const pl=r.plazosOM5;
    if(!pl)return '';
    const filas=pl.filas.slice().reverse().map(f=>{
      const ops=['Editar','Eliminar'].map((t,i)=>button(i?'plazo-baja':'plazo-editar',t,'hdi-outline',`data-id="${esc(f.id)}" ${puede&&!estado.id?'':'disabled'}`)).join('');
      return row([esc(movimiento(f)),esc(fmt(f.fecha.slice(0,10))),esc(fmt(f.limite)),
        esc(nombre(f.asignado,f.nombre)),esc(f.motivo||'—'),'<div class="hd252-acciones">'+ops+'</div>']);
    });
    const revisiones=pl.revisiones?.length?`<details class="hdi-details"><summary>Registro de cambios</summary>${table(['Movimiento','Fecha y usuario','Acción','Datos anteriores','Motivo registrado'],pl.revisiones.slice().reverse().map(c=>row([esc(movimiento(c)),esc(fmt(c.fecha.slice(0,10))+' '+c.fecha.slice(11)+' · '+nombre(c.por)),c.accion.startsWith('EDITAR_')?'Edición':'Eliminación',esc([fmt(c.anterior),nombre(c.asignadoAnterior),c.motivoAnterior].join(' · ')),esc(c.motivo)])))}</details>`:'';
    return `<details id="compactHistory" class="hd252-hist" ${desplegado?'open':''}><summary>Historial de modificaciones de plazo</summary>${filas.length?table(['Movimiento','Fecha de registro','Fecha máxima','Asignado a','Motivo','Acciones'],filas):'<p class="hdi-muted">Sin modificaciones de plazo.</p>'}${revisiones}</details>`;
  }
  function resultadoBaja(r,f){
    const p=r.plazosOM5,ultima=p.filas[p.filas.length-1];
    return {restauraFecha:ultima.id===f.id?f.previa:r.limite,restauraUsuario:p.ultimaAsignacion===f.id?f.retorno:r.responsable};
  }

  const labels={aprobar:'Dar conformidad',revertir:'Revertir conformidad',observar:'Observar',reasignar:'Reasignar',ampliar:'Modificar plazo',combinar:'Modificar y derivar',anular:'Anular derivación',editarAmpliacion:'Editar ampliación',eliminarAmpliacion:'Eliminar ampliación'};
  const trazos={
    aprobar:'M9 12l2 2 4-5 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    revertir:'M3 4v6h6 M3 10a9 9 0 1 1 1.8 8',
    observar:'M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z M12 7v3 M12 13h.01',
    reasignar:'M15 9h7m-3-3 3 3-3 3 M13 21H2v-2a6 5 0 0 1 11-2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    ampliar:'M8 2v4m8-4v4 M3 9h18 M10 21H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5 M13 21l.7-3.4 5.8-5.8 2.7 2.7-5.8 5.8z',
    combinar:'M3 9h18 M8 2v4m8-4v4 M11 21H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6 M13 17h9m-4-4 4 4-4 4',
    anular:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M6 6l12 12',
    persona:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-1a8 6 0 0 1 16 0v1',
    fecha:'M8 2v4m8-4v4 M3 9h18 M5 21h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z',
    confirmar:'M4 12l5 5L20 6',cancelar:'M6 6l12 12 M18 6L6 18',arriba:'M12 20V4m-7 7 7-7 7 7',
    reiniciar:'M3 4v6h6 M3 10a9 9 0 1 1 1.8 8'
  };
  const icon=k=>'<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+trazos[k]+'"/></svg>';
  const opActual=()=>['combinar','ampliar'].includes(estado.tipo)?'ampliarDerivar':estado.tipo;
  function disponible(k,rs){
    if(!rs.length||rs.length>200||processLoading.size||rs.some(r=>r.expedienteEliminado))return false;
    if(k==='aprobar')return rs.every(r=>r.estado==='Por revisar');
    if(k==='revertir')return rs.length===1&&rs[0].estado==='Conforme';
    if(k==='observar')return rs.every(r=>!['Conforme','Anulado'].includes(r.estado));
    if(['editarAmpliacion','eliminarAmpliacion'].includes(k))return rs.length===1&&editable(rs[0]);
    return ['ampliar','combinar','reasignar','anular'].includes(k)&&rs.every(editable);
  }
  const estaBloqueada=()=>busy||confirmando||processLoading.size||view!=='super'||!supervisor();
  const distintos=rs=>staffOptions().filter(([id])=>!!id&&!rs.some(x=>x.responsable===id));
  function sugerencia(tipo,rs){
    return {tipo,fecha:'',tecnico:tipo==='ampliar'&&rs.length===1?rs[0].responsable:'',razon:''};
  }
  function mantenerVista(fn){
    const panel=$('compactOps'),y=panel?.getBoundingClientRect?.().top;
    const lateral=$('cmpBar')?.scrollLeft||0;
    fn();render();
    const nuevo=$('compactOps');
    if(nuevo&&Number.isFinite(y))window.scrollBy(0,nuevo.getBoundingClientRect().top-y);
    if($('cmpBar'))$('cmpBar').scrollLeft=lateral;
  }
  function elegir(tipo){
    if(estaBloqueada()||estado.id)return;
    const rs=elegidos();
    if(!disponible(tipo,rs)||estado.tipo===tipo)return;
    leer();
    mantenerVista(()=>{
      const {tipo:k,fecha,tecnico,razon}=estado;
      if(k)estado.borradores[k]={tipo:k,fecha,tecnico,razon};
      Object.assign(estado,estado.borradores[tipo]||sugerencia(tipo,rs));
      form.reason=estado.razon;
    });
    $('cmp-'+tipo)?.focus({preventScroll:true});if($('cmpBar').scrollWidth>$('cmpBar').clientWidth)$('cmp-'+tipo)?.scrollIntoView({block:'nearest',inline:'center'});
  }
  function vista(rs){
    const k=estado.tipo,uno=rs.length===1?rs[0]:null;
    if(!rs.length)return ['Marca un expediente en la columna Elegir para habilitar sus acciones.',false];
    if(!k)return [rs.some(x=>x.estado==='Anulado')?'Las derivaciones anuladas están disponibles para consulta.':rs.some(x=>x.estado==='Conforme')&&rs.length>1?'Para revertir la conformidad, elige un solo expediente.':'Elige una acción para ver los campos que necesitas.',false];
    if(!disponible(k,rs))return ['La acción no está disponible para esta selección.',false];
    const selec=uno?uno.nombre:'cada técnico actual',asignado=estado.tecnico?nombre(estado.tecnico):'cada técnico actual';
    const limite=uno?fmt(uno.limite):'cada fecha vigente';
    const valores={aprobar:'La inspección quedará conforme y pasará a solo lectura.',revertir:'La inspección volverá al estado Por revisar.',
      observar:'El técnico recibirá la observación. Se conserva el plazo vigente.',anular:'La inspección dejará de estar asignada y saldrá de la bandeja activa. Se conservarán las evidencias.'};
    let t=valores[k],nuevo=false;
    if(['combinar','reasignar'].includes(k)&&!distintos(rs).some(p=>p[0]===estado.tecnico))return ['Elige un técnico distinto del responsable actual.',false];
    if(k==='reasignar')t=(uno?selec+' → '+asignado:'Nuevo responsable · '+asignado)+' · Se mantiene '+(uno?'el plazo del '+limite:'cada fecha vigente')+'.';
    const filas=uno?.plazosOM5?.filas||[],pos=filas.findIndex(x=>x.id===estado.id),f=filas[pos];
    if(k==='eliminarAmpliacion'){
      if(!Ordenes.validaCambio(f.previa,'',f.reduccion,filas[pos+1],true))
        return ['La eliminación cambiaría el tipo del movimiento siguiente. Revisa primero esa fecha.',false];
      const res=resultadoBaja(uno,f);
      t='Al eliminar la '+movimiento(f).toLowerCase()+' quedará vigente el '+fmt(res.restauraFecha)+' a cargo de '+nombre(res.restauraUsuario)+'.';
    }
    if(['ampliar','combinar','editarAmpliacion'].includes(k)){
      const fecha=estado.fecha;
      if(!Ordenes.fechaOk(fecha))return [k==='ampliar'||k==='combinar'?'Elige una fecha anterior para reducir o una posterior para ampliar.':'Indica una fecha máxima válida.',false];
      const siguiente=filas[pos+1];
      nuevo=Ordenes.nuevoAlEditar(f,siguiente,fecha);
      if(f&&!nuevo){
        if(fecha<f.fecha.slice(0,10)||(!siguiente&&fecha!==f.limite&&fecha<data.hoy))
          return ['La fecha debe respetar el día de registro y el nuevo vencimiento vigente debe ser hoy o posterior.',false];
        if(!Ordenes.validaCambio(f.previa,fecha,f.reduccion,siguiente,false))
          return ['Esta fecha alteraría el orden del historial. Para cambiar el vencimiento vigente, edita el último movimiento.',false];
        t=movimiento(f)+' · '+fmt(f.limite)+' → '+fmt(fecha)+' · Asignado a '+asignado+'.';
        if(uno.plazosOM5.ultimaAsignacion!==f.id&&uno.responsable!==f.asignado)t+=' Se conserva la asignación posterior.';
      }else{
        if(fecha<data.hoy)return ['La nueva fecha debe ser hoy o posterior.',false];
        if(rs.some(x=>fecha===x.limite))return [uno?'Elige una fecha distinta de la vigente.':'Al menos un expediente ya tiene esa fecha máxima. Ajusta la selección.',false];
        const menos=rs.filter(x=>fecha<x.limite).length,mas=rs.length-menos;
        const deriva=k==='combinar'||(nuevo&&uno.plazosOM5.ultimaAsignacion===f.id&&estado.tecnico!==uno.responsable);
        const clase=uno?(menos?'Reducción':'Ampliación'):
          [menos?menos+(menos===1?' reducción':' reducciones'):'',mas?mas+(mas===1?' ampliación':' ampliaciones'):''].filter(Boolean).join(' y ');
        t=clase+(uno?' del '+limite+' al ':' · ')+fmt(fecha)+' · '+(deriva?'Se deriva a '+asignado:uno?'Continúa a cargo de '+selec:'Se mantienen los responsables')+'.';
        if(nuevo)t+=' Se conserva el movimiento anterior en el historial.';
        if(menos)t+=mas?' Las reducciones conservan las fichas válidas.':' Se conservan las fichas válidas de la inspección vigente.';
        if(mas)t+=menos?' Las ampliaciones requieren una ficha nueva.':' Se requiere una ficha nueva para la ampliación.';
      }
    }
    if(k!=='aprobar'&&!estado.razon.trim())return [t+' Ingresa el motivo para confirmar.',false];
    return [t,true,nuevo];
  }
  function actualizar(el){
    if(!['hdTecnico252','hdiReason','hdFecha252'].includes(el.id)||!$('hdConfirmar252')||busy)return;
    leer();const [s,ok]=vista(elegidos());
    $('hdResumen252').textContent=s;$('hdResumen252').dataset.valido=String(ok);
    $('hdConfirmar252').disabled=!ok;
    if(el.id==='hdiReason')ajustar();
  }
  function ajustar(){
    const el=$('hdiReason');
    if(el){el.style.height='38px';if(el.scrollHeight)el.style.height=Math.min(124,Math.max(38,el.scrollHeight+2))+'px';}
  }
  function formulario(rs){
    const k=estado.tipo,[res,ok]=vista(rs),uno=rs.length===1?rs[0]:null;
    const aviso='<p id="hdResumen252" role="status" data-valido="'+String(ok)+'">'+esc(res)+'</p>';
    if(!k)return aviso;
    const f=estado.id?uno.plazosOM5.filas.find(z=>z.id===estado.id):null;
    const edit=k==='editarAmpliacion',baja=k==='eliminarAmpliacion';
    const fecha=['combinar','ampliar','editarAmpliacion'].includes(k);
    const tecnico=['combinar','reasignar','editarAmpliacion'].includes(k);
    const fijo=edit&&uno.plazosOM5.ultimaAsignacion!==estado.id;
    let trabajadores=edit?staffOptions():[['','Seleccionar…'],...distintos(rs)];
    if(edit&&!trabajadores.some(p=>p[0]===estado.tecnico))trabajadores.unshift([estado.tecnico,nombre(estado.tecnico,f.nombre)]);
    const promo=k==='aprobar'?'Nota del supervisor (opcional)':k==='observar'?'Observación para el técnico':k==='anular'?'Motivo de anulación':baja?'Motivo de eliminación':k==='revertir'?'Motivo de reversión':'Motivo del supervisor';
    const motivo=fld(promo,'<textarea id="hdiReason" placeholder="'+(k==='aprobar'?'Agregar una nota…':'Escribe aquí…')+'" rows="1" maxlength="3000">'+esc(estado.razon)+'</textarea>');
    const tecnicoEl=tecnico?fld(k==='combinar'?'Nuevo técnico responsable':'Técnico responsable',sel('hdTecnico252',trabajadores,estado.tecnico).replace('<select ',fijo?'<select disabled ':'<select ')):'';
    const plazos=fecha?fld('Nueva fecha máxima',inp('hdFecha252',estado.fecha,'','date',edit?'':'min="'+esc(data.hoy)+'"')):'';
    const boton=button('super',icon('confirmar')+(edit?'Guardar cambios':baja?'Eliminar':'Confirmar'),'',`id="hdConfirmar252" data-op="${opActual()}" ${ok?'':'disabled'}`);
    return `<div id="hdPlazos252" data-modo="${k}">${estado.id?'<div class="cmp-edit">'+tituloAccion(k,f)+' N.º '+esc(f.numero)+'</div>':''}
       <div class="cmp-fields">${motivo}${tecnicoEl}${plazos}<div class="cmp-save">${estado.id?button('plazo-cancelar','Cancelar','hdi-outline'):''}${boton}</div></div>${aviso}</div>`;
  }
  function gestionar(rs){
    const clave=firma(rs);
    if(estado.clave!==clave){limpiar();estado.clave=clave;}
    const uno=rs.length===1?rs[0]:null;
    const opciones=[uno?.estado==='Conforme'?'revertir':'aprobar','observar','reasignar','ampliar','combinar','anular'];
    const botones=opciones.map(k=>{
      const apto=disponible(k,rs)&&!estado.id;
      const titulo=apto?labels[k]:estado.id?'Termina la edición para elegir otra acción.':!rs.length?'Elige un expediente.':k==='aprobar'?'Solo para inspecciones por revisar.':'No disponible para el estado de la selección.';
      return `<button type="button" id="cmp-${k}" data-accion="${k}" aria-pressed="${estado.tipo===k}" title="${esc(titulo)}" ${apto?'':'disabled'}>${icon(k)}${labels[k]}</button>`;
    }).join('');
    const datos=uno?`<div class="cmp-info"><strong>${esc(sector(uno))}</strong><span class="cmp-state" data-estado="${esc(uno.estado)}">${esc(uno.estado)}</span><span>${icon('persona')}${esc(uno.nombre)}</span><span>${icon('fecha')}Fecha máxima <b>${esc(fmt(uno.limite))}</b></span></div>`:rs.length?'<div class="cmp-info"><strong>'+rs.length+' expedientes seleccionados</strong></div>':'';
    return `<section class="hdi-panel" id="compactOps"><h3>03 · Acciones de supervisión</h3>
      ${datos}<div role="group" aria-label="Acciones del supervisor" id="cmpBar">${botones}</div>
      ${formulario(rs)}
      ${uno?historial(uno,!!editable(uno)):''}</section>`;
  }
  function abrir(a,id){
    if(estaBloqueada())return;
    if(a==='plazo-cancelar'){mantenerVista(()=>{estado=previo||vacio();previo=null;form.reason=estado.razon;});return;}
    const rs=elegidos(),r=rs[0],f=r?.plazosOM5?.filas.find(x=>x.id===id);
    if(rs.length!==1||!f||!editable(r)||estado.id)return;
    const baja=a==='plazo-baja';leer();previo=estado;
    mantenerVista(()=>{estado={...vacio(),clave:firma(rs),tipo:baja?'eliminarAmpliacion':'editarAmpliacion',id,tecnico:f.asignado,fecha:f.limite,razon:baja?'':f.motivo};form.reason=estado.razon;});
    const primero=baja?$('hdiReason'):$('hdFecha252');
    primero?.scrollIntoView({block:'nearest'});primero?.focus({preventScroll:true});
  }
  async function guardar(op){
    if(estaBloqueada())return;
    leer();
    const rs=elegidos(),r=rs[0],k=estado.tipo;
    if(!r||rs.length!==supPick.size||!disponible(k,rs)||firma(rs)!==estado.clave||opActual()!==op)throw Error('Comprueba la selección y la acción.');
    const [s,ok,nuevo]=vista(rs);if(!ok)throw Error(s);
    const d={operacion:op,ids:rs.map(x=>x.id),versiones:Object.fromEntries(rs.map(x=>[x.id,x.version])),motivo:estado.razon.trim()};
    d.supervisionOM5='S253';d.tipoPlazo=k==='ampliar'?'modificar':k;
    if(estado.id)d.ampliacionId=estado.id;
    if(k==='eliminarAmpliacion')Object.assign(d,resultadoBaja(r,r.plazosOM5.filas.find(f=>f.id===estado.id)));
    if(op==='ampliarDerivar'||op==='editarAmpliacion')Object.assign(d,{limite:estado.fecha,responsable:estado.tecnico});
    if(op==='reasignar')d.responsable=estado.tecnico;
    const objetivo=estado.id?r.plazosOM5.filas.find(f=>f.id===estado.id):null;
    const reduce=estado.fecha<r.limite;
    const etiqueta=nuevo?(reduce?'Registrar reducción de plazo':'Registrar ampliación de plazo'):tituloAccion(k,objetivo);
    const nombreCaso=rs.length===1?sector(r):rs.length+' expedientes';
    const t=token(),g=generation;
    confirmando=true;
    try{
      const reopened=op==='aprobar'&&rs.some(r=>{const h=(r.historial||[]).filter(h=>['APROBAR','REVERTIR_CONFORMIDAD'].includes(h.accion));return h.length&&h[h.length-1].accion==='REVERTIR_CONFORMIDAD';});if(op==='revertir'&&!await hdConfirm172_('Solo se permitirá revertir si el expediente OM5 no tiene etapas posteriores iniciadas. Se conservarán los metrados y la inspección quedará pendiente de nueva aprobación. ¿Continuar?'))return;if(reopened&&!await hdConfirm172_('Esta inspección fue reabierta. Confirma que revisaste la coherencia de los metrados corregidos con las etapas posteriores de OM5. No se sobrescribirán metrados independientes sin conciliación. ¿Continuar?'))return;
      d.confirmarConciliacion=!!reopened;
      const preguntar='¿'+etiqueta+'? '+nombreCaso+'. '+s+(k==='anular'?' Confirma únicamente si deseas anular la derivación.':'');
      if((op!=='revertir'&&!await hdConfirm172_(preguntar))||busy||t!==token()||g!==generation||firma(elegidos())!==estado.clave)return;
      setBusy(true);
      try{
        const res=await request('amplInspSuper',d);
        if(!res?.success)throw Error(res.message||'La operación no se aplicó.');
        if(!Array.isArray(res.cambiosPlazo)||res.cambiosPlazo.length!==rs.length)
          throw Error('Respuesta incompleta. Actualiza y comprueba el historial antes de repetir.');
        const actual=res.cambiosPlazo[0];
        const avisos={aprobar:'Conformidad otorgada.',observar:'Observaciones registradas.',revertir:'Conformidad revertida.',reasignar:'Reasignación registrada.',ampliar:rs.length>1?'Plazos modificados.':estado.fecha<r.limite?'Reducción registrada.':'Ampliación registrada.',combinar:rs.length>1?'Plazos modificados e inspecciones derivadas.':reduce?'Reducción y derivación registradas.':'Ampliación y derivación registradas.',anular:'Derivación anulada.',editarAmpliacion:nuevo?(reduce?'Reducción registrada.':'Ampliación registrada.'):objetivo?.reduccion?'Reducción actualizada.':'Ampliación actualizada.',eliminarAmpliacion:objetivo?.reduccion?'Reducción eliminada.':'Ampliación eliminada.'};
        mantenerVista(()=>{
          aplicar254(res,op,rs);
          const disponibles=new Set(currentList().map(x=>x.id));
          for(const id of supPick)if(!disponibles.has(id))supPick.delete(id);
          if(!disponibles.has(detailId))detailId='';
          limpiar();estado.clave=firma(elegidos());
        });
        message('');operationNotice(avisos[k],rs.length===1?actual.nombre+' · '+fmt(actual.limite):nombreCaso);
        if(t===token()&&g===generation&&['aprobar','revertir','observar'].includes(op)){
          try{
            const store=window.Ampliaciones?.getData?.('OM5');
            if(store&&!sincronizarRegistroInsp(store,res.cambiosPlazo))await window.Ampliaciones.refresh('OM5');
          }catch(e){message('Operación registrada. Actualiza la vista de Ampliaciones OM5.',true);}
        }
      }finally{if(t===token())setBusy(false);}
    }finally{confirmando=false;}
  }
  return {elegir,actualizar,fechas,gestionar,abrir,leer,guardar,bloquear:ajustar,limpiar,alCambiarSeleccion,operaciones};
})();
function renderSuper(){const f=filters.super,rs=currentList(),p=page(rs,f),r=rs.find(x=>x.id===detailId),chosen=data.asignaciones.filter(x=>supPick.has(x.id));const seccionPlazos=plazosOM5.gestionar(chosen);return panel('01 · Filtros de supervisión',`<div class="hdi-filters hdi168-search">${fld('Responsable',sel('hdiPerson',personOptions(),f.person))}${fld('Estado',sel('hdiState',[['','Todos'],...states.map(x=>[x,x])],f.state))}${fld('Actividad',sel('hdiStage',[['','Todas'],...stages.map(x=>[x,x])],f.stage))}${fld('Buscar',inp('hdiQuery',f.q,'Ítem, sector…'))}</div>${periodControls(f)}`)+panel('02 · Expedientes en seguimiento',`<label class="hdi-check"><input type="checkbox" data-hdi-all="super" ${rs.length&&rs.every(r=>supPick.has(r.id))?'checked':''}> Seleccionar todos (${rs.length}) · ${supPick.size} ${supPick.size===1?"seleccionado":"seleccionados"}</label>${tableFit(['Elegir','Ítem','Consulta','Sector','Responsable','Estado / actividad','Checklist','Fecha máxima','Plazo'],p.rs.map((r,i)=>row([`<input type="checkbox" data-hdi-pick="super" data-id="${esc(r.id)}" ${supPick.has(r.id)?'checked':''}>`,esc(f.page*25+i+1),button('detail','<i class="fa-regular fa-eye"></i>','hdi-outline',`data-id="${esc(r.id)}" aria-label="Consultar ${esc(sector(r))}"`),esc(sector(r)),esc(r.nombre),esc(estadoBandeja(r)),checkResumen(r),...plazosOM5.fechas(r)])))}${p.foot}`)+(r&&Array.isArray(r.checklist)?'<div id="detalleSuper">'+readDetail(r,rs.findIndex(x=>x.id===r.id)+1,{checklistPhotos:true})+'</div>':'')+seccionPlazos;}
function metric(k,n,a,selected=false){return `<button type="button" class="hdi-metric ${selected?'hdi-metric-active':''}" data-hdi-act="${a}" data-kind="${k}"><small>${esc(kinds.find(x=>x[0]===k)?.[1]||k)}</small><strong class="${['late','delayed'].includes(k)?'hdi-red':''}">${n}</strong></button>`;}
function dashSummaryTable(headers,rows){return table(headers,rows).replace('class="hdi-table-wrap"','class="hdi-table-wrap" style="max-height:none"');}
// Esta pantalla no comparte datos ni solicitudes con las bandejas operativas.
let dashRequest=null,dashOptions=null,dashResult=null;
function dashStatus(text,error=false){
 const box=$('hdiDashStatus');
 if(box){box.textContent=text;box.dataset.error=error?'1':'0';}
}
function prepareDash(){
 $('hdiDashBody')?.removeAttribute('aria-busy');
 dashRequest=null;dashResult=null;filters.dash=dashDefaults();
 dashOptions=null;
 render();
 return applyDash(false,true);
}
function dashCatalog(r){
 const sorted=values=>Array.from(new Set(values.filter(Boolean))).sort((a,b)=>a.localeCompare(b,'es')).map(v=>[v,v]);
 const people=r.personal.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
 return {session:token(),modes:sorted([...r.modalidades,...r.asignaciones.map(x=>x.modalidad)]),
   units:sorted([...r.unidades,...r.asignaciones.map(x=>x.unidad)]),
   people:people.map(p=>[p.usuario,p.nombre+' ('+p.usuario+')'])};
}
function emptyDashOM5(){
 return {all:0,done:0,pending:0,timely:0,delayed:0,inTime:0,overdue:0};
}
function summarizeDash(r,f){
 const total=emptyDashOM5(),by=new Map(),entries=[];
 for(const x of r.asignaciones){
  if(x.estado==='Anulado'||!inPeriod(x.inicio,f)||(f.mode&&x.modalidad!==f.mode)||(f.unit&&x.unidad!==f.unit))continue;
  const id=txt(x.responsable);
  if(!by.has(id))by.set(id,emptyDashOM5());
  // La presentación detiene el cómputo en revisión, salvo conformidad revertida.
  const late=timing(x,r.hoy).excess>0,done=x.estado==='Conforme';
  const group=done?'done':'pending',kind=done?(late?'delayed':'timely'):(late?'overdue':'inTime');
  entries.push({x,id,group,kind});
  const c=by.get(id);
  c.all++;c[group]++;c[kind]++;
  total.all++;total[group]++;total[kind]++;
 }
 return {total,by,entries,hoy:r.hoy};
}
function dashScopeOM5(id){
 return id?(dashResult.by.get(id)||emptyDashOM5()):dashResult.total;
}
function dashResultsOM5(){
 const id=filters.dash.scopePerson,counts=dashScopeOM5(id);
 const names=new Map(dashOptions.people.map(([k,n])=>[txt(k),n]));
 const people=Array.from(dashResult.by.keys()).filter(k=>!id||k===id);
 const label=k=>names.get(k)||k||'Sin responsable';
 people.sort((a,b)=>label(a).localeCompare(label(b),'es'));
 const block=(title,n,left,right,a,b,cls)=>`
  <section class="dm-card ${cls}">
   <div class="dm-head"><h3>${title}</h3><strong>${n}</strong></div>
   <div class="dm-pair"><div>${left}<strong>${a}</strong></div><div class="dm-delay">${right}<strong>${b}</strong></div></div>
  </section>`;
 const line=(name,c,owner)=>{
  const cell=(key,cls='')=>{
   const value=key==='advance'?(c.all?(100*c.done/c.all).toFixed(1).replace('.',',')+' %':'—'):c[key];
   const attr=owner===undefined?'':' data-dm-owner="'+esc(owner)+'"';
   return `<td class="${cls}"><button type="button" data-dm-kind="${key}"${attr} aria-pressed="false" aria-controls="dmDetailOM5" aria-label="${dmKinds[key]} · ${esc(owner===undefined?'Todos los responsables':label(owner))} · ${value}">${value}</button></td>`;
  };
  return '<tr><th scope="row">'+name+'</th>'+cell('all')+cell('done','dm-ok')+cell('timely')+cell('delayed',c.delayed?'dm-red':'')+
    cell('pending','dm-open')+cell('inTime')+cell('overdue',c.overdue?'dm-red':'')+cell('advance')+'</tr>';
 };
 const rows=people.map(k=>{
  const name=esc(label(k));
  const link=k&&!id?'<button type="button" data-dm-person="'+esc(k)+'">'+name+'</button>':name;
  return line(link,dashResult.by.get(k),k);
 }).join('');
 const toggle=id?'<button type="button" data-dm-person="">Todos los responsables</button>':'';
 return `<div class="dm-grid">
 ${block('Atendidos',counts.done,'A tiempo','Con atraso',counts.timely,counts.delayed,'')}
 ${block('Pendientes',counts.pending,'En plazo','Fuera de plazo',counts.inTime,counts.overdue,'dm-pending')}
 </div>
 <section class="dm-table">
 <div class="dm-title"><h3>Productividad por Responsable</h3>${toggle}</div>
 <div class="dm-scroll" tabindex="0" role="region" aria-label="Productividad por responsable">
 <table aria-label="Inspecciones OM5 por responsable">
 <thead><tr><th rowspan="2" scope="col">Responsable</th><th rowspan="2" scope="col">Asignados</th>
 <th colspan="3" scope="colgroup" class="dm-done">Atendidos</th>
 <th colspan="3" scope="colgroup" class="dm-wait">Pendientes</th><th rowspan="2" scope="col">Avance</th></tr>
 <tr><th scope="col">Total</th><th scope="col">A tiempo</th><th scope="col">Con atraso</th>
 <th scope="col">Total</th><th scope="col">En plazo</th><th scope="col">Fuera de plazo</th></tr></thead>
 <tbody>${rows||'<tr><td colspan="9">Sin asignaciones para los filtros aplicados.</td></tr>'}</tbody>
 <tfoot>${line('TOTAL',counts,id||undefined)}</tfoot></table></div></section>
 <section id="dmDetailOM5" class="dm-table" hidden aria-live="polite"></section>`;
}
const dmKinds={all:'Asignados',done:'Atendidos',timely:'Atendidos a tiempo',delayed:'Atendidos con atraso',pending:'Pendientes',inTime:'Pendientes en plazo',overdue:'Pendientes fuera de plazo',advance:'Avance'};
function dmDetailOM5(b){
 const {dmKind:key,dmOwner:owner}=b.dataset;
 const names=new Map(dashOptions.people);
 const label=k=>names.get(k)||k||'Sin responsable';
 const scope=owner===undefined?'Todos los responsables':label(owner);
 const list=dashResult.entries.filter(({id,group,kind})=>
   (owner===undefined||owner===id)&&(key==='all'||key==='advance'||key===group||key===kind));
 const headers=['Ítem','N.º de solicitud','Sector','Solicitante','Responsable','UUEE','Distrito','Modalidad','Derivación','Fecha máxima','Presentación','Estado','Condición de plazo'];
 const widths=[9,22,38,38,34,20,22,22,17,18,18,19,30];
 const rows=list.map(({x,id,kind},i)=>[i+1,x.solicitudes,x.sector,x.solicitante,label(id),x.unidad,x.distrito,x.modalidad,fmt(x.inicio),fmt(x.limite),fmt(x.presentacion),x.estado,dmKinds[kind]]);
 const detail=$('dmDetailOM5');
 const title=dmKinds[key]+' · '+scope;
 const count=key==='advance'?list.filter(e=>e.group==='done').length+' atendidos de '+rows.length+' asignados':rows.length+(rows.length===1?' registro':' registros');
 const missing=list.some(({x})=>!x.expedienteId);
 const ready=rows.length&&!missing;
 detail.innerHTML='<div class="dm-title"><div><h3>Detalle de expedientes</h3><p>'+esc(title)+' · '+count+'</p></div>'+
   (ready?'<button type="button" class="dm-xlsx"><i class="fa-solid fa-file-excel" aria-hidden="true"></i> Exportar a Excel</button>':'')+'</div>'+
   (ready?'<div class="dm-scroll" tabindex="0"><table aria-label="Detalle de expedientes OM5"><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
   rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':
   '<p class="dm-empty">'+(missing?'Actualice la implementación de Apps Script para consultar el detalle.':'No hay expedientes para esta selección.')+'</p>');
 detail.hidden=false;
 $('dmResultsOM5').querySelectorAll('[data-dm-kind][aria-pressed="true"]').forEach(el=>el.setAttribute('aria-pressed','false'));
 b.setAttribute('aria-pressed','true');
 const excel=detail.querySelector('.dm-xlsx');
 if(excel)excel.onclick=async()=>{
   if(excel.disabled||dashRequest||!canDash()||dashOptions?.session!==token()||activePage!=='dash')return;
   const before=excel.innerHTML;
   excel.disabled=true;
   excel.innerHTML='<i class="fa-solid fa-circle-notch fa-spin"></i> Procesando...';
   try{
     await libroBandejaOM5('Inspecciones OM5',headers,widths,rows,'OM5_'+dmKinds[key].replace(/ /g,'_')+'_'+dashResult.hoy+'.xlsx');
   }catch(err){dashStatus(err.message,true);}
   finally{excel.disabled=false;excel.innerHTML=before;}
 };
 detail.scrollIntoView({block:'nearest'});
}
function dashPersonOM5(e){
 const b=e.target.closest('button[data-dm-person],button[data-dm-kind]');
 if(!b||activePage!=='dash'||dashRequest||!dashResult||!canDash()||dashOptions?.session!==token())return;
 if(b.dataset.dmKind)return dmDetailOM5(b);
 const id=b.dataset.dmPerson;
 if(id&&!dashResult.by.has(id))return;
 filters.dash.scopePerson=id;
 const sel=$('hdiDashScopePerson');
 if(id&&![...sel.options].some(o=>o.value===id))sel.add(new Option(id,id));
 sel.value=id;
 const box=$('dmResultsOM5');
 box.innerHTML=dashResultsOM5();
 dashStatus('');
 box.scrollIntoView({block:'nearest'});
}
function renderDash(){
 const f=filters.dash,opts=dashOptions;
 const choices=(key,label,selected)=>{
  const list=[['',label],...(opts?.[key]||[])];
  if(selected&&!list.some(([v])=>v===selected))list.push([selected,selected]);
  return list;
 };
 const controls=panel('01 · Filtros de consulta','<div class="hdi-filters hdi176-global">'+
  fld('Fecha de inicio',inp('hdiDashFrom',f.from,'','date'))+
  fld('Fecha de fin',inp('hdiDashTo',f.to,'','date'))+
  fld('Modalidad',sel('hdiDashMode',choices('modes','Todas las modalidades',f.mode),f.mode))+
  fld('Unidad empresarial (UUEE)',sel('hdiDashUnit',choices('units','Todas las UUEE',f.unit),f.unit))+
  fld('Responsable',sel('hdiDashScopePerson',choices('people','Todos los responsables',f.scopePerson),f.scopePerson))+
  '<div class="hdi176-buttons">'+button('dash-clear','Limpiar filtros','hdi-outline')+
  button('dash-filter','<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Aplicar filtros')+'</div></div>');
 if(!dashResult)return controls;
 return controls+'<div id="dmResultsOM5">'+dashResultsOM5()+'</div>';
}
async function applyDash(clear,onlyOptions=false){
 if(activePage!=='dash'||!canDash()||!token()||dashRequest)return;
 if(clear)return prepareDash();
 const f={...dashDefaults(),from:$('hdiDashFrom').value,to:$('hdiDashTo').value,
  mode:$('hdiDashMode').value,unit:$('hdiDashUnit').value,scopePerson:$('hdiDashScopePerson').value};
 if(f.from&&f.to&&f.from>f.to){dashStatus('La fecha de inicio no puede ser posterior a la fecha de fin.',true);return;}
 const session=token(),job={},container=$('hdiDashBody');
 const current=()=>dashRequest===job&&activePage==='dash'&&session===token()&&canDash()&&
   !$('tab-dash-insp-om5')?.classList.contains('hidden');
 dashRequest=job;
 const locked=[...container.querySelectorAll('input:enabled,select:enabled,button:enabled')];
 for(const control of locked)control.disabled=true;
 container.setAttribute('aria-busy','true');dashStatus('');
 try{
  if(onlyOptions){
   dashStatus('Cargando filtros…');
   const r=await window.postGateway({action:'amplRead',modulo:'OM5',vista:'filtrosPanel',panel:'inspecciones'},120000);
   if(!current())return;
   if(!r?.success||r.consulta!=='filtrosPanel'||!Array.isArray(r.personal)||!Array.isArray(r.modalidades)||!Array.isArray(r.unidades))
    throw Error(r?.message||'No se pudieron cargar los filtros. Verifica la implementación de Apps Script.');
   dashOptions=dashCatalog({...r,asignaciones:[]});
   render();
   dashStatus('Pulsa Aplicar filtros para consultar los indicadores.');
   return;
  }
  const r=await window.postGateway({action:'amplInspReadProcess',
   datos:JSON.stringify({process:'super',supervisionOM5:'S253',consulta:'indicadores'})},120000);
  if(!current())return;
  if(!r?.success||r.consulta!=='indicadores'||!Array.isArray(r.asignaciones)||!Array.isArray(r.personal)||
     !Array.isArray(r.modalidades)||!Array.isArray(r.unidades))throw Error(r?.message||'Verifica la actualización de Apps Script para el Dashboard de Inspecciones OM5.');
  const options=dashCatalog(r),result=summarizeDash(r,f);
  filters.dash=f;dashOptions=options;dashResult=result;render();
  if(!dashScopeOM5(f.scopePerson).all)dashStatus('No hay inspecciones para los filtros aplicados.');
 }catch(e){
  if(current()){
   filters.dash=f;dashResult=null;render();
   dashStatus(e.message||'No se pudo completar la consulta. Vuelve a aplicar los filtros.',true);
  }
 }finally{
  if(dashRequest===job){
   dashRequest=null;container.removeAttribute('aria-busy');
   for(const control of locked)if(control.isConnected)control.disabled=false;
  }
 }
}

function render(){const el=root();if(!el)return;if(activePage==='dash'){el.innerHTML=renderDash();$('dmResultsOM5')?.addEventListener('click',dashPersonOM5);return;}if(!data){el.replaceChildren();return;}if(view==='derive'&&!data.supervisor||view==='super'&&!data.supervisor)view=data.supervisor?'super':'mine';el.classList.toggle('hd254',view!=='derive');el.classList.toggle('hd254sinNombre',view==='mine'&&!data.admin);const snap=processCache[view];if(!snap){data.disponibles=[];data.asignaciones=[];el.innerHTML=navigation()+panel(view==='derive'?'01 · Derivación':view==='mine'?'01 · Inspecciones asignadas':'01 · Seguimiento y supervisión',`<p class="hdi-muted">Aún no se han consultado los datos de este proceso. Utiliza el botón <b>Actualizar</b> cuando necesites cargar la información.</p>`);return;}if(view==='derive'){data.disponibles=snap.disponibles||[];}else{data.asignaciones=snap.asignaciones||[];}el.innerHTML=navigation()+(view==='derive'?renderDerive():view==='super'?renderSuper():renderMine());if(view==='super')plazosOM5.bloquear();if(view==='mine'&&detailId){const opened=data.asignaciones.find(x=>String(x.id)===String(detailId));if(opened&&canEdit(opened))restorePhotoDraft(opened).catch(()=>{});}}
/* REV173: consulta bajo demanda, aislada de las bandejas y borradores. */
function consultChecklist173(r,consultaAsignada=false){
 if(typeof photoStyles241==='function')photoStyles241();
 const groups=[['vias','Corte de vías','#3377bf'],['ubicacion','Ubicación y manzaneo','#327b52'],['','Otros requisitos','#526780']];
 const photos=c=>(r.adjuntos||[]).filter(a=>String(a.requisito||'')===String(c.id)&&/^image\//i.test(String(a.mime||'')));
 const photoCard=(a,i)=>{const status=String(a.resultadoFoto||'').trim(),note=String(a.observacionFoto||'').trim();const cls=status==='Conforme'?'is-ok':status==='Observado'?'is-observed':'';return `<div class="hdi-consult-photo"><div class="hdi-consult-photo-head"><b>Fotografía ${i+1}</b><span class="hdi-photo-status ${cls}">${esc(status||'Sin clasificación registrada')}</span>${button('preview','<i class="fa-regular fa-eye"></i> Ver','hdi-outline',`data-id="${esc(a.id)}" data-mode="evidence"`)}</div><div class="hdi-consult-photo-note">${note?esc(note):'<span class="hdi-muted">Sin observación registrada</span>'}</div></div>`;};
 const css='<style>.hdi173-checklist{width:100%;border-collapse:collapse;table-layout:fixed}.hdi173-checklist th,.hdi173-checklist td{border:1px solid #d5e1f0;padding:8px;vertical-align:top}.hdi173-checklist th{background:#17396f;color:#fff;text-align:left}.hdi173-checklist .hdi173-item-detail td{background:#f3f7fc;padding:8px 10px}.hdi173-checklist .hdi173-number{width:48px}.hdi173-checklist .hdi173-result{width:145px;font-weight:700}.hdi173-checklist .hdi173-result-label{display:inline-block;border-radius:5px;padding:4px 8px;background:#e8edf4;color:#43556d}.hdi173-checklist .hdi173-result-label.is-ok{background:#e4f3e9;color:#17663a}.hdi173-checklist .hdi173-result-label.is-observed{background:#fff2d8;color:#8a5a08}.hdi173-checklist .hdi173-photos-title{font-size:12px;font-weight:700;color:#17396f;margin:0 0 6px}.hdi173-checklist .hdi-consult-photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:7px}.hdi173-checklist .hdi-consult-photo{border:1px solid #d5e1f0;border-radius:6px;background:#fff;padding:7px;min-width:0}.hdi173-checklist .hdi-consult-photo-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.hdi173-checklist .hdi-consult-photo-note{font-size:12px;color:#334b6b;margin-top:5px;overflow-wrap:anywhere}@media(max-width:700px){.hdi173-checklist .hdi173-result{width:112px}.hdi173-checklist th,.hdi173-checklist td{padding:6px;font-size:12px}.hdi173-checklist .hdi-consult-photos{grid-template-columns:1fr}}</style>';
 return `<p>Requisitos: <b>${r.checklist.length}</b> · Conformes: <b>${countCheck(r)}</b> · Observados: <b>${countCheck(r,'Observado')}</b> · Sin evaluar: <b>${r.checklist.filter(c=>!c.resultado).length}</b></p>${css}`+groups.map(([key,title,color])=>{const rows=r.checklist.filter(c=>checklistCategory(c.texto)===key);return rows.length?`<details class="hdi-details" open><summary style="background:${color};color:white;border-radius:6px;padding:9px">${title} · ${rows.filter(c=>c.resultado==='Conforme').length}/${rows.length} conformes</summary><div class="hdi-table-wrap"><table class="hdi173-checklist"><thead><tr><th class="hdi173-number">N.º</th><th>Requisito</th><th class="hdi173-result">Resultado</th></tr></thead><tbody>${rows.map(c=>{const evidence=photos(c),result=String(c.resultado||'Sin evaluar'),cls=result==='Conforme'?'is-ok':result==='Observado'?'is-observed':'';return `<tr><td>${esc(c.orden)}</td><td>${esc(c.texto)}</td><td><span class="hdi173-result-label ${cls}">${esc(result)}</span></td></tr><tr class="hdi173-item-detail"><td colspan="3">${consultaAsignada&&c.observacion?'<div class="hdi-consult-photo-note"><b>Observación del requisito</b> '+esc(c.observacion)+'</div>':''}${evidence.length?`<div class="hdi173-photos-title">Fotografías registradas</div><div class="hdi-consult-photos">${evidence.map((a,i)=>photoCard(a,i)).join('')}</div>`:'<span class="hdi-muted">Sin fotografías registradas</span>'}</td></tr>`;}).join('')}</tbody></table></div></details>`:'';}).join('');
}
async function consultExpediente173(id,subtitle,inspectionId){
 if(!allowed()||!token())throw Error('No tienes acceso a la consulta de inspecciones OM5.');
 if(!id)throw Error('El expediente no tiene identificador interno disponible.');
 const t=token(),g=generation;
 openConsult(null,{title:'Consulta integral de inspecciones OM5',subtitle:subtitle||'Expediente OM5',body:'<p class="hdi-muted" role="status">Consultando inspecciones registradas…</p>'});
 const box=$('hdi145Consult'),body=box.querySelector('.hdi145-body');
 try{
  const result=await window.postGateway({action:'amplInspConsult',expedienteId:String(id)},120000);
  if(t!==token()||g!==generation||$('hdi145Consult')!==box)return;
  if(!Array.isArray(result.asignaciones))throw Error('La implementación del servidor no incluye la consulta REV173.');
  const records=result.asignaciones.slice().sort((a,b)=>txt(b.inicio).localeCompare(txt(a.inicio))||txt(b.ultimaOperacion).localeCompare(txt(a.ultimaOperacion)));
  body.innerHTML='<div id="hdi145Error" role="status"></div><p class="hdi-muted"><i class="fa-solid fa-lock"></i> Modo consulta — Solo lectura</p>';
  if(!records.length){body.insertAdjacentHTML('beforeend','<p class="hdi-muted">No existen inspecciones disponibles para este expediente con tus permisos actuales.</p>');return;}
  const holder=document.createElement('div');holder.className='hdi173-detail';
  const select=document.createElement('select');select.setAttribute('aria-label','Seleccionar inspección');select.style.maxWidth='100%';
  records.forEach((r,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=`Inspección ${i+1} · ${fmt(r.inicio)} · ${r.estado} · ${r.nombre}`;select.appendChild(o);});
  const show=()=>{closePreview();const r=records[Number(select.value)];holder.innerHTML=searchInspectionDetail193(r);};
  if(records.length>1){const label=document.createElement('label');label.textContent='Inspecciones registradas ('+records.length+') ';label.appendChild(select);body.appendChild(label);select.addEventListener('change',show);}
  if(inspectionId){const ix=records.findIndex(r=>String(r.id)===String(inspectionId));if(ix>=0)select.value=String(ix);else throw Error("La inspección seleccionada ya no está disponible.");}
  body.appendChild(holder);show();
 }catch(e){if(t===token()&&g===generation&&$('hdi145Consult')===box){body.innerHTML='<div id="hdi145Error" role="status"></div>';$('hdi145Error').textContent='No se pudo consultar las inspecciones: '+(e.message||e);}}
}

async function request(action,d={},extra={}){const t=token(),g=generation;if(!allowed()||!t)throw Error('Sesión requerida.');const result=await window.postGateway({action,datos:JSON.stringify(d),...extra},120000);if(t!==token()||g!==generation)throw Error('La sesión o la consulta cambió.');return result;}
// REV226: carga inicial mínima; no consulta las bandejas ni los expedientes.
async function loadBasic(){if(!allowed())return;if(ownerToken&&ownerToken!==token())reset();ownerToken=token();const g=++generation,t=token();loading=true;setBusy(true);message('Preparando Gestión de inspecciones…');try{const r=await window.postGateway({action:'amplInspReadBasic'},60000);if(g!==generation||t!==token())return;if(!r?.success||!['REV226','REV158'].includes(r.revision))throw Error(r?.message||'No se pudo preparar Gestión de inspecciones.');data={...r,disponibles:[],asignaciones:[]};message('Formulario listo. Actualiza cada proceso cuando lo necesites.');render();}catch(e){if(g===generation&&t===token()){data=null;root().innerHTML='<div class="hdi-panel hdi-muted">No fue posible preparar el formulario.</div>';message(e.message,true);}}finally{if(g===generation)setBusy(false);}}
// REV226: consulta únicamente la bandeja solicitada por el usuario.
async function loadProcess(which=view,force=false){if(!allowed()||!data||!['derive','mine','super'].includes(which))return;if(which!=='mine'&&!supervisor())throw Error('No tienes permiso para consultar este proceso.');if(processLoading.has(which))return;processLoading.add(which);if(activePage==='ops'&&view===which)render();const t=token(),owner=ownerToken;try{if(force){dirty=false;draft=null;}else if(!(await guard()))return;if(t!==token()||owner!==ownerToken)return;if(activePage==='ops'&&view===which)message('Actualizando '+({derive:'Derivación',mine:'Inspecciones asignadas',super:'Seguimiento y supervisión'}[which])+'…');const r=await window.postGateway({action:'amplInspReadProcess',datos:JSON.stringify(which==='derive'?{process:which}:{process:which,supervisionOM5:'S253',consulta:'resumen'})},120000);if(t!==token()||owner!==ownerToken)return;if(!r?.success||r.process!==which)throw Error(r?.message||'No se pudo actualizar el proceso.');if(which!=='derive'){
  if(r.supervisionOM5!=='S253')throw Error('Actualiza Apps Script antes de usar las nuevas bandejas OM5.');
  if(r.hoy)data.hoy=r.hoy;
  if(which==='super'){plazosOM5.limpiar();supPick.clear();}
  if(view===which)detailId='';
}processCache[which]=which==='derive'?{disponibles:r.disponibles||[]}:{asignaciones:r.asignaciones||[]};if(activePage==='ops'&&view===which){message('Datos actualizados · '+fmt(data.hoy));render();}}catch(e){if(t===token()&&owner===ownerToken&&activePage==='ops'&&view===which){message(e.message,true);throw e;}}finally{processLoading.delete(which);if(t===token()&&owner===ownerToken&&activePage==='ops'&&view===which)render();}}
async function enter(pageName){if(busy)return;if(pageName==='dash'?!canDash():!allowed())return;if(ownerToken&&ownerToken!==token())reset();activePage=pageName;const other=$(pageName==='dash'?'hdiOpsBody':'hdiDashBody');if(other)other.replaceChildren();if(pageName==='ops'&&!data)view=admin()?'derive':supervisor()?'super':'mine';if(pageName==='dash'){if(!hayCambios275()){ownerToken=token();prepareDash();}return;}if(data){render();message(status,statusError);}else render();if(!hayCambios275())await loadBasic();}
/* REV166: avisos exclusivos de operaciones persistentes OM5. */
const mutationButtons=new Set(['derive','save','submit','super','upload','remove-file']);
function operationText(action,d={},r={},photo=false){
 const count=Number(r.cantidad),many=Array.isArray(d.ids)&&d.ids.length>1;
 const options={amplInspCommit:[d.submit?'Inspección presentada satisfactoriamente.':'Avance guardado satisfactoriamente.','No se pudo guardar la inspección.'],amplInspDerive:[many?'Derivación masiva concluida satisfactoriamente.':'Expediente derivado satisfactoriamente.','No se pudo derivar el expediente.'],amplInspSave:['Avance de inspección guardado satisfactoriamente.','No se pudo guardar el avance de inspección.'],amplInspPresentSaved:['Inspección presentada satisfactoriamente para supervisión.','No se pudo presentar la inspección.'],amplInspSubmit:['Inspección presentada satisfactoriamente para supervisión.','No se pudo presentar la inspección.'],amplInspUpload:[photo?'Fotografía adjuntada satisfactoriamente.':'Archivo adjuntado satisfactoriamente.',photo?'No se pudo adjuntar la fotografía.':'No se pudo adjuntar el archivo.'],amplInspDeleteAttach:['Archivo retirado satisfactoriamente.','No se pudo retirar el archivo.']};
 const supervision={revertir:['Conformidad revertida satisfactoriamente. Estado: Por revisar.','No se pudo revertir la conformidad.'],aprobar:[many?'Aprobación masiva concluida satisfactoriamente.':'Inspección aprobada satisfactoriamente.','No se pudo aprobar la inspección.'],observar:['Observaciones registradas satisfactoriamente.','No se pudieron registrar las observaciones.'],reasignar:['Reasignación concluida satisfactoriamente.','No se pudo reasignar el expediente.'],ampliar:['Plazo ampliado satisfactoriamente.','No se pudo ampliar el plazo de atención.'],anular:['Derivación anulada satisfactoriamente.','No se pudo anular la derivación.']};
 const pair=(action==='amplInspSuper'?supervision[d.operacion]:options[action])||['Operación registrada satisfactoriamente.','No se pudo completar la operación.'];
 return {ok:pair[0],error:pair[1],detail:Number.isInteger(count)&&count>0?count+' expediente(s) procesado(s).':''};
}
function closeOperationNotice(){const el=$('hdi166Notice');if(el){if(el.open)el.close();el.remove();}}
function operationNotice(title,body,error=false,type){
 if(typeof window.hdAviso171_==='function'){window.hdAviso171_(title,type||(error?'error':'success'),body);return;}
 closeOperationNotice();const el=document.createElement('dialog');el.id='hdi166Notice';el.setAttribute('aria-labelledby','hdi166Title');el.setAttribute('aria-describedby','hdi166Body');
 el.style.cssText='box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:85vh;overflow:auto;border:1px solid #cbd9eb;border-radius:18px;padding:26px;color:#17396f;background:#fff;box-shadow:0 16px 50px #102b5460;text-align:center;';
 el.innerHTML=`<style>#hdi166Notice::backdrop{background:rgba(12,35,67,.62)}#hdi166Notice button:focus-visible{outline:3px solid #78a9ee;outline-offset:3px}</style><div aria-hidden="true" style="margin:0 auto 14px;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:${error?'#fde9e9':'#e7f5eb'};color:${error?'#b91c1c':'#21834a'};font-size:36px;font-weight:bold">${error?'!':'✓'}</div><h3 id="hdi166Title" style="margin:0 0 12px;font-size:21px;color:#153570">${error?'Operación no concluida':'Operación exitosa'}</h3><p style="font-weight:600;margin:0 0 10px">${esc(title)}</p><p id="hdi166Body" style="margin:0 0 20px;white-space:pre-wrap;overflow-wrap:anywhere;color:#526a86">${esc(body)}</p><button type="button" autofocus style="border:0;border-radius:9px;background:#1555a8;color:#fff;padding:12px 30px;font:inherit;font-weight:600;cursor:pointer">Aceptar</button>`;
 el.querySelector('button').addEventListener('click',()=>el.close());el.addEventListener('close',()=>el.remove(),{once:true});document.body.appendChild(el);
 try{el.showModal();}catch(e){el.remove();window.alert(title+(body?'\n'+body:''));}
}
function mutationErrorText(title,e){const raw=txt(e?.message||e).trim();return raw.toLowerCase().startsWith(title.toLowerCase().replace(/\.$/,''))?raw:title+' '+raw;}
async function mutate(action,d,extra={},photo=false){if(busy)return false;setBusy(true);const t=token(),g=generation;message('Procesando operación…');let r;try{r=await request(action,d,extra);if(t!==token()||g!==generation)return false;if(r?.success!==true){const err=Error(r?.message||'El servidor no confirmó la grabación.');err.respuestaServidor=r?.success===false;throw err;}}catch(e){if(t===token()&&g===generation){const m=operationText(action,d,{},photo),body=mutationErrorText(m.error,e)+(e.respuestaServidor?'':' Verifica el historial antes de repetir una operación cuya respuesta no llegó.');message(body,true);operationNotice(m.error,body===m.error?'':body.startsWith(m.error+' ')?body.slice(m.error.length+1):body,true,e.respuestaServidor?'error':'uncertain');}return false;}finally{if(t===token())setBusy(false);}
 if(t!==token()||g!==generation)return false;if(action==='amplInspCommit'&&d?.id)clearPhotoDraft(d.id).catch(()=>{});dirty=false;draft=null;if(action==='amplInspDerive'){processCache.super=null;processCache.mine=null;}else if(action==='amplInspSuper'&&d.operacion==='anular'){processCache.derive=null;processCache.mine=null;}const m=operationText(action,d,r,photo),affected=action==='amplInspDerive'?'derive':action==='amplInspSuper'?'super':'mine';message(m.ok);let warning='';
 const advanceOnly=action==='amplInspCommit'&&d?.submit!==true&&r?.updatedAssignment;
 if(advanceOnly){
   const updated=r.updatedAssignment;
   const replaceOne=list=>{if(!Array.isArray(list))return false;const i=list.findIndex(x=>String(x.id)===String(updated.id));if(i<0)return false;list[i]=updated;return true;};
   if(r.hoy)data.hoy=r.hoy;
   replaceOne(processCache.super?.asignaciones);
   const inData=replaceOne(data?.asignaciones);
   if(processCache.mine?.asignaciones)replaceOne(processCache.mine.asignaciones);
   if(inData&&activePage==='ops'&&view==='mine'){
     const pageY=window.scrollY||0,scrolls=[...document.querySelectorAll('[id]')].filter(el=>el.scrollTop>0).map(el=>[el.id,el.scrollTop]);
     if(!currentList().some(x=>x.id===updated.id))filters.mine.kind='all';
     if(detailId===updated.id&&canEdit(updated)){
       draft=makeDraft(updated);draft.revisado259=true;
       const orden=Ordenes.actual(updated,data.hoy);
       if(updated.estado!=='Observado'&&orden.listaParaPresentar)m.detail='Ya puedes pulsar «Presentar a supervisión» en este detalle.';
     }
     render();
     requestAnimationFrame(()=>{window.scrollTo(0,pageY);scrolls.forEach(([id,top])=>{const el=$(id);if(el)el.scrollTop=top;});});
   }else if(!inData){
     try{await loadProcess('mine');}catch(e){warning='La operación se grabó, pero no se pudo actualizar este proceso. Pulsa su botón Actualizar.';}
   }
 }else if(action==='amplInspDerive'&&Array.isArray(processCache.derive?.disponibles)&&
          Array.isArray(r.expedientes)&&r.cantidad===d.ids.length&&r.expedientes.length===d.ids.length&&
          r.expedientes.every((id,i)=>String(id)===String(d.ids[i]))){
   const confirmados=new Set(r.expedientes.map(String));
   processCache.derive.disponibles=processCache.derive.disponibles.filter(x=>!confirmados.has(String(x.id)));
   data.disponibles=processCache.derive.disponibles;
 }else{
   try{await loadProcess(affected);}catch(e){warning='La operación se grabó, pero no se pudo actualizar este proceso. Pulsa su botón Actualizar.';}
 }
 if(t===token()){message(m.ok+(warning?' '+warning:''),!!warning);operationNotice(m.ok,[m.detail,warning].filter(Boolean).join(' '),false,warning?'warning':'success');}return true;}

function savePayload(r){if(!draft||draft.record.id!==r.id)throw Error('Selecciona una inspección.');const removed=new Set(draft.deletes.map(String)),photos=[...(r.adjuntos||[]).filter(a=>!removed.has(String(a.id))),...draft.uploads],missing=photos.filter(a=>{const meta=draft.photoUpdates?.[a.id]||{},status=meta.resultado||a.resultadoFoto||a.resultado||'',note=meta.observacion!==undefined?meta.observacion:(a.observacionFoto||a.observacion||'');return status==='Observado'&&!txt(note).trim();});if(missing.length)throw Error('No se puede guardar: cada fotografía marcada como Observado debe tener su propia observación.');return {id:r.id,version:r.version,checklist:draft.checklist,referenciaCampo:draft.referenciaCampo,...(draft.geoChanged?{geoSector:draft.geoSector}:{}),photoUpdates:draft.photoUpdates||{},...(draftComplete()?{metrado:Object.fromEntries(meters.map(([k])=>[k,txt(draft.metrado[k]).trim()===''?0:draft.metrado[k]])),fechaInspeccion:draft.fechaInspeccion,observacionTecnica:draft.observacionTecnica}:{})};}
async function presentSavedOM5(){
 if(busy||!draft)return;
 const motivo=motivoEntrega259();
 if(motivo)throw Error(motivo);
 const registro=draft.record,id=registro.id,version=registro.version,t=token(),g=generation;
 validarParesMetradoOM5(draft.metrado,true);
 window.HDFichasOM5.validate(draft);
 const ficha=Ordenes.actual(registro,data.hoy).visita.numero;
 const localPendiente=photoRestorePending.has(String(id))||draft.falloLocal259;
 const aviso=localPendiente?'No se pudo comprobar si hay fotos pendientes en el dispositivo. Solo se enviarán los datos ya guardados. ':'';
 if(!await hdConfirm172_(aviso+'¿Presentar a supervisión la inspección de '+sector(registro)+' con la ficha '+ficha+'?'))return;
 if(busy||t!==token()||g!==generation||draft?.record!==registro||registro.version!==version||
    !data.asignaciones.includes(registro)||motivoEntrega259())return;
 setBusy(true);const b=root()?.querySelector('[data-hdi-act="submit"]'),html=b?.innerHTML;
 if(b){b.disabled=true;b.innerHTML='<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Presentando a supervisión…';}
 message('Presentando a supervisión…');
 try{
   const r=await request('amplInspPresentSaved',{id,version});
   if(t!==token()||g!==generation)return;
   if(r?.success!==true){const e=Error(r?.message||'El servidor no confirmó la presentación.');e.respuestaServidor=r?.success===false;throw e;}
   const updated=r.updatedAssignment;
   if(!updated||String(updated.id)!==id||updated.estado!=='Por revisar'||Number(updated.version)<=Number(version))throw Error('No se recibió el registro actualizado. Verifica el historial antes de repetir.');
   const replace=list=>{if(!Array.isArray(list))return;const i=list.findIndex(x=>String(x.id)===id);if(i>=0)list[i]=updated;};
   if(r.hoy)data.hoy=r.hoy;
   replace(data?.asignaciones);replace(processCache.mine?.asignaciones);
   if(processCache.mine?.asignaciones&&!processCache.mine.asignaciones.some(x=>String(x.id)===id))processCache.mine.asignaciones.push(updated);
   if(processCache.super?.asignaciones){const list=processCache.super.asignaciones;if(list.some(x=>String(x.id)===id))replace(list);else if(supervisor())list.push(updated);}
   dirty=false;draft=null;detailId='';if(!localPendiente)clearPhotoDraft(id).catch(()=>{});
   if(activePage==='ops'&&view==='mine'){const y=window.scrollY;render();requestAnimationFrame(()=>window.scrollTo(0,y));}
   const m=operationText('amplInspPresentSaved',{},r);message(m.ok);operationNotice(m.ok,'');
 }catch(e){if(t===token()&&g===generation){const m=operationText('amplInspPresentSaved'),body=mutationErrorText(m.error,e)+(e.respuestaServidor?'':' Verifica el historial antes de repetir una operación cuya respuesta no llegó.');message(body,true);operationNotice(m.error,body,true,e.respuestaServidor?'error':'uncertain');}}
 finally{if(t===token()){setBusy(false);if(b?.isConnected){b.innerHTML=html;actualizarEntrega259();}}}
}
function validarParesMetradoOM5(m,presentar){if((Number(m.RedesMT)>0)!==(Number(m.PostesMT)>0))throw Error('Redes MT y postes MT deben registrarse juntos o ambos en cero.');if((Number(m.RedesBT)>0)!==(Number(m.PostesBT)>0))throw Error('Redes BT y postes BT deben registrarse juntos o ambos en cero.');if(presentar&&!meters.some(([k])=>Number(m[k])>0))throw Error('Debe registrar al menos un metrado mayor que cero para presentar a supervisión.');}
async function save(submit){if(!draft||!canEdit(draft.record))return;if(draftComplete())validarParesMetradoOM5(draft.metrado,submit);window.HDFichasOM5.validate(draft);if(submit&&!draftValid())throw Error('Completa el checklist, metrados y fecha de inspección.');if(submit&&!await hdConfirm172_('¿Presentar la inspección para revisión?'))return;const payload=savePayload(draft.record);if(!submit){const removed=new Set(draft.deletes.map(String)),photos=[...(draft.record.adjuntos||[]).filter(a=>!removed.has(String(a.id))),...draft.uploads];payload.checklist=Object.fromEntries(Object.entries(payload.checklist).map(([id,item])=>{if(item.resultado!=='Observado')return [id,item];const notes=photos.filter(a=>String(a.requisito)===String(id)).map(a=>{const meta=draft.photoUpdates?.[a.id]||{},status=meta.resultado||a.resultadoFoto||a.resultado||'',note=meta.observacion!==undefined?meta.observacion:(a.observacionFoto||a.observacion||'');return status==='Observado'?txt(note).trim():'';}).filter(Boolean);if(!notes.length)return [id,item];return [id,{...item,observacion:[...new Set(notes)].join('; ').slice(0,2000)}];}));}let files={uploads:draft.uploads,deletes:draft.deletes};
 if(draft.plan275){
  const pending=draft,g=generation,t=token();
  setBusy(true);
  try{files=await window.HDPlanoElectricoOM5.payload(pending);}
  finally{if(g===generation&&t===token())setBusy(false);}
  if(pending!==draft||g!==generation||t!==token()||!canEdit(pending.record))return;
 }
 await mutate('amplInspCommit',{...payload,...files,submit});}
function readForm(applyFilters=false){plazosOM5.leer();const f=listFilter();if(applyFilters)for(const [id,k] of [['hdiQuery','q'],['hdiField','field'],['hdiUnit','unit'],['hdiMode','mode'],['hdiStage','stage'],['hdiKind','kind'],['hdiPerson','person'],['hdiState','state'],['hdiDetailPerson','detailPerson'],['hdiFrom','from'],['hdiTo','to']])if($(id))f[k]=$(id).value;for(const [id,k] of [['hdiDerivePerson','derivePerson'],['hdiDue','due'],['hdiInstructions','instructions'],['hdiReason','reason'],['hdiNewPerson','newPerson'],['hdiNewDue','newDue']])if($(id))form[k]=$(id).value;}
async function act(b){if(busy)return;const a=b.dataset.hdiAct,id=b.dataset.id,op=b.dataset.op;
 if(a.startsWith('geo-')){
  const d=draft,t=token(),g=generation,box=b.closest('[data-geo-sector]');
  if(!d||!canEdit(d.record)||!box||!box.closest('#hdiInspectionDetail'))return;
  const point=a==='geo-delete'?(await hdConfirm172_('¿Quitar la ubicación del sector? El cambio se aplicará al guardar el avance.')?null:undefined):await DukeGeo.edit(d.geoSector,a==='geo-gps');
  if(point===undefined||!box.isConnected||d!==draft||busy||t!==token()||g!==generation||!canEdit(d.record))return;
  d.geoSector=point;d.geoChanged=true;dirty=true;
  box.outerHTML=DukeGeo.field(point,true,true);
  actualizarEntrega259();return;
 }
 if(a.startsWith('plano275-')){
  if(!draft||!canEdit(draft.record)||!b.closest('#hdiInspectionDetail .hdp275'))return;
  if(a==='plano275-ver'){
   const f=draft.plan275?.file;if(!f)return;
   closePreview();
   showBlob275(f.slice(0,f.size,window.HDPlanoElectricoOM5.mime(f)),f.name);
   return;
  }
  if(a==='plano275-quitar')window.HDPlanoElectricoOM5.remove(draft);
  else if(a==='plano275-restaurar')draft.plan275=null;
  else return;
  updatePlano275(b);return;
 }
if(a==='dash-filter'||a==='dash-clear')return applyDash(a==='dash-clear');
readForm();
if(activePage==='ops'&&view==='super'&&supervisor()){
 if(a==='super'&&plazosOM5.operaciones.includes(op))return plazosOM5.guardar(op);
 if(['plazo-editar','plazo-baja','plazo-cancelar'].includes(a))return plazosOM5.abrir(a,id);
 if(['view','filter','clear-filter'].includes(a))plazosOM5.limpiar();
}
if(a==='view'){if(b.dataset.view==='derive'&&!supervisor()||b.dataset.view==='super'&&!supervisor()||!(await guard()))return;view=b.dataset.view;detailId='';derivePick.clear();supPick.clear();render();return;}if(a==='refresh-process'){const requested=b.dataset.refreshProcess;if(!requested||!['derive','mine','super'].includes(requested))return;await loadProcess(requested);return;}if(a==='filter'||a==='clear-filter'||a==='prev'||a==='next'){if(a==='filter'&&activePage==='ops'&&$('hdiFrom')?.value&&$('hdiTo')?.value&&$('hdiFrom').value>$('hdiTo').value){message('La fecha de inicio no puede ser posterior a la fecha de fin.',true);return;}if(!(await guard()))return;const f=listFilter();if(a==='filter'||a==='clear-filter'){if(a==='clear-filter'){if(activePage!=='ops')return;Object.assign(f,view==='derive'?{q:'',field:'*',unit:'',mode:'',from:'',to:''}:view==='mine'?{q:'',kind:'all',stage:'',from:'',to:''}:{q:'',person:'',state:'',stage:'',from:'',to:''});}else readForm(true);f.page=0;derivePick.clear();supPick.clear();message('Filtros actualizados.');}else f.page+=a==='prev'?-1:1;detailId='';render();return;}
if(a==='detail'){if(activePage==='ops'&&view!=='derive')return detalle254(id);if(activePage==='ops'&&view==='derive'){if(!supervisor())return;const r=currentList().find(x=>x.id===id);if(r)openConsult(r);return;}if(!(await guard()))return;detailId=detailId===id?'':id;render();return;}if(a==='close-detail'){if(!(await guard()))return;detailId='';render();return;}if(a==='notice'){if(activePage==='ops'&&view==='mine')return detalle254(id);if(!(await guard()))return;const r=data.asignaciones.find(x=>x.id===id&&(data.admin||x.responsable===data.usuario));if(!r)return;filters.mine={q:'',kind:r.estado==='Conforme'?'done':'pending',stage:'',from:filters.mine.from,to:filters.mine.to,page:0};detailId=id;render();return;}if(a==='mine-kind'){if(!(await guard()))return;filters.mine.kind=b.dataset.kind;filters.mine.page=0;detailId='';render();return;}if(a==='derive'){if(!supervisor()||!derivePick.size)return;if(derivePick.size>200)throw Error('Selecciona como máximo 200 expedientes por lote.');if(!form.derivePerson||!form.due||form.due<data.hoy)throw Error('Selecciona responsable y una fecha máxima válida.');if(!await hdConfirm172_('¿Derivar '+derivePick.size+' expediente(s) al responsable seleccionado?'))return;const ids=[...derivePick];if(await mutate('amplInspDerive',{ids,responsable:form.derivePerson,limite:form.due,instrucciones:form.instructions})){derivePick.clear();detailId='';form.derivePerson='';form.due='';form.instructions='';render();}return;}if(a.startsWith('ficha-')){await window.HDFichasOM5.act(a,b,draft,{render,mark:()=>{dirty=true;persistPhotoDraft(draft.record.id,draft.record.version,draft.uploads).catch(()=>{});},busy:setBusy,message,preview,canEdit});return;}if(a==='save'||a==='submit'){if(a==='submit')await presentSavedOM5();else await save(false);return;}if(a==='export'){if(hayCambios275()&&!await hdConfirm172_('Se exportarán únicamente los datos guardados. ¿Continuar?'))return;await exportCurrent();return;}if(a==='photo-pick'||a==='photo-gallery'||a==='photo-camera'){const row=b.closest('.hdi-requirement');const gallery=row?.querySelector('[data-photo-gallery]'),camera=row?.querySelector('[data-photo-camera]');if(a==='photo-camera')camera?.click();else gallery?.click();return;}if(a==='photo-delete'){const i=draft.uploads.findIndex(x=>x.id===id);if(i>=0)draft.uploads.splice(i,1);else draft.deletes.push(id);persistPhotoDraft(draft.record.id,draft.record.version,draft.uploads).catch(()=>{});closePreview();dirty=true;render();return;}if(a==='photo-local'){const f=draft.uploads.find(x=>x.id===id);if(!f)return;closePreview();const img=document.createElement('img');img.src='data:'+f.mime+';base64,'+f.base64;$('hdiPreviewContent').replaceChildren(img);$('hdiPreviewTitle').textContent=f.nombre;$('hdiPreviewDownload').href=img.src;$('hdiPreviewDownload').download=f.nombre;$('hdiPreview').hidden=false;return;}if(a==='preview'){await preview(id,b.dataset.mode);return;}if(a==='upload'){if(!draft||!canEdit(draft.record))return;if(hayCambios275())throw Error('Guarda primero el avance antes de adjuntar archivos.');const file=$('hdiEvidenceCamera')?.files?.[0]||$('hdiEvidenceFile')?.files?.[0];if(!file)throw Error('Selecciona un archivo para adjuntar.');if(!file.size)throw Error('El archivo seleccionado está vacío.');if(file.size>10*1024*1024)throw Error('El archivo supera el tamaño máximo permitido de 10 MB.');if(!/\.(pdf|jpe?g|jfif|png|webp|gif)$/i.test(file.name))throw Error('El formato del archivo no está permitido.');const b64=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(txt(fr.result).split(',')[1]);fr.onerror=()=>reject(Error('No se pudo leer el archivo.'));fr.readAsDataURL(file);});await mutate('amplInspUpload',{id:draft.record.id,version:draft.record.version,requisito:$('hdiAttachmentReq').value},{nombre:file.name,base64:b64},file===$('hdiEvidenceCamera')?.files?.[0]);return;}if(a==='remove-file'){if(!draft||hayCambios275())throw Error('Guarda los cambios antes de retirar un adjunto.');if(await hdConfirm172_('¿Retirar este archivo de la inspección? El historial se conserva.'))await mutate('amplInspDeleteAttach',{adjuntoId:id,version:draft.record.version,confirmar:'SI'});}}
function onInput(e){const el=e.target;plazosOM5.actualizar(el);if(!el.closest('[data-hdi-root]')||busy)return;if(el.hasAttribute('data-ficha-num')&&draft){window.HDFichasOM5.number(el,draft);dirty=true;persistPhotoDraft(draft.record.id,draft.record.version,draft.uploads).catch(()=>{});}if(el.dataset.photoNote&&draft){const id=el.dataset.photoNote;if(String(id).startsWith('local-')){const f=draft.uploads.find(x=>x.id===id);if(f)f.observacionFoto=el.value;}else{draft.photoUpdates=draft.photoUpdates||{};draft.photoUpdates[id]={...(draft.photoUpdates[id]||{}),observacion:el.value};}dirty=true;}if(el.dataset.hdiMeter&&draft){draft.metrado[el.dataset.hdiMeter]=el.value;dirty=true;}if(el.id==='hdiInspectionDate'&&draft){draft.fechaInspeccion=el.value;dirty=true;}if(el.id==='hdiReferenciaCampo'&&draft&&canEdit(draft.record)){draft.referenciaCampo=el.value;dirty=true;}if(el.id==='hdiTechnicalNote'&&draft){draft.observacionTecnica=el.value;dirty=true;}if(draft&&dirty)actualizarEntrega259();}
async function onChange(e){const el=e.target;
 if(el.hasAttribute('data-plano275')){
  const file=el.files?.[0];el.value='';
  if(!file||busy||!draft||!canEdit(draft.record)||el.dataset.plano275!==String(draft.record.id)||!el.isConnected)return;
  try{window.HDPlanoElectricoOM5.select(draft,file);updatePlano275(el);}
  catch(err){message(err.message,true);operationNotice('Revisa el plano eléctrico',err.message,true);}
  return;
 }
 plazosOM5.actualizar(el);if(el.hasAttribute('data-ficha-file')){if(draft&&canEdit(draft.record)&&!busy)await window.HDFichasOM5.capture(el,draft,{render,mark:()=>{dirty=true;persistPhotoDraft(draft.record.id,draft.record.version,draft.uploads).catch(()=>{});},busy:setBusy,message});return;}if(el.dataset.photoGallery||el.dataset.photoCamera){const d=draft,req=el.dataset.photoGallery||el.dataset.photoCamera;if(!d||!canEdit(d.record)||!d.checklist[req]?.resultado||busy)return;setBusy(true);try{for(const f of el.files){if(!/\.(jpe?g|jfif|png|webp|gif)$/i.test(f.name)||!f.size||f.size>10485760)throw Error('Fotografía JPG, PNG, WEBP o GIF de hasta 10 MB.');if(d.uploads.length>=20)throw Error('Máximo 20 fotografías por guardado.');const base64=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result).split(',')[1]);fr.onerror=reject;fr.readAsDataURL(f)});if(d!==draft)return;if(d.uploads.reduce((n,x)=>n+x.base64.length,0)+base64.length>34952536)throw Error('Máximo 25 MB por guardado.');d.uploads.push({id:'local-'+crypto.randomUUID(),requisito:req,nombre:f.name,mime:/\.jfif$/i.test(f.name)?'image/jpeg':f.type||'image/jpeg',base64,resultadoFoto:d.checklist[req].resultado,observacionFoto:''});dirty=true;await persistPhotoDraft(d.record.id,d.record.version,d.uploads);}}catch(err){message(err.message||'No se pudo leer la fotografía.',true)}finally{setBusy(false);if(d===draft)render()}return;}if(el.matches('[data-hdi-history-from],[data-hdi-history-to]')){filterSuperHistory183(el);return;}if(!el.closest('[data-hdi-root]')||busy)return;if(activePage==='dash'&&el.id==='hdiKind'){root()?.querySelector('[data-hdi-act="filter"]')?.click();return;}if(el.dataset.hdiCheck&&draft){draft.checklist[el.dataset.hdiCheck].resultado=el.value;dirty=true;render();return;}if(el.dataset.hdiPick){readForm();if(el.dataset.hdiPick==='super')plazosOM5.alCambiarSeleccion();const set=el.dataset.hdiPick==='derive'?derivePick:supPick;el.checked?set.add(el.dataset.id):set.delete(el.dataset.id);render();return;}if(el.dataset.hdiAll){readForm();if(el.dataset.hdiAll==='super')plazosOM5.alCambiarSeleccion();const set=el.dataset.hdiAll==='derive'?derivePick:supPick;currentList().forEach(r=>el.checked?set.add(r.id):set.delete(r.id));render();}}
function closePreview(){previewGeneration++;if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}const d=$('hdiPreview');if(d){d.hidden=true;$('hdiPreviewContent')?.replaceChildren();$('hdiPreviewDownload')?.removeAttribute('href');}}
function showBlob275(blob,nombre){
  const mime=blob.type;
  previewUrl=URL.createObjectURL(blob);
  $('hdiPreviewTitle').textContent=nombre||'Fotografía';
  const el=document.createElement(mime.startsWith('image/')?'img':'iframe');
  if(mime.startsWith('image/')){el.style.cssText='max-width:100%;max-height:75vh;object-fit:contain;display:block;margin:auto';el.alt=nombre||'Fotografía de inspección';}
  el.src=previewUrl;el.title='Vista previa';
  $('hdiPreviewContent').replaceChildren(el);
  const a=$('hdiPreviewDownload');a.href=previewUrl;a.download=nombre||'archivo';
  $('hdiPreview').hidden=false;
  if($('hdi145Consult'))$('hdiPreview').querySelector('button')?.focus();
}
async function preview(id,mode,trigger=null){
 const original=trigger?.innerHTML;
 const originalWidth=trigger?.getBoundingClientRect?.().width;
 if(trigger){trigger.disabled=true;trigger.setAttribute('aria-busy','true');trigger.classList.add('hdi-is-busy');if(originalWidth)trigger.style.minWidth=originalWidth+'px';trigger.innerHTML='<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>';}
 const t=token();
 let g;
 try{
  closePreview();
  g=++previewGeneration;
  const action=mode==='evidence'?'amplInspPreview':'amplPreview';
  const first=await window.postGateway({action,adjuntoId:id,parte:0},120000);
  if(t!==token()||g!==previewGeneration)return;
  if(!first||first.success===false)throw Error(first?.error||first?.message||'No se pudo recuperar la fotografía.');
  const n=Number(first.total),chunks=[];
  if(!Number.isInteger(n)||n<1||n>40)throw Error('Respuesta de archivo inválida.');
  for(let i=0;i<n;i++){
   const r=i===0?first:await window.postGateway({action,adjuntoId:id,parte:i},120000);
   if(t!==token()||g!==previewGeneration)return;
   if(!r||Number(r.parte)!==i||!r.base64||Number(r.total)!==n)throw Error('La fotografía llegó incompleta. Intenta nuevamente.');
   const raw=atob(r.base64);chunks.push(Uint8Array.from(raw,c=>c.charCodeAt(0)));
  }
  let mime=String(first.mime||'').toLowerCase().trim();
  if(mime==='image/jpg')mime='image/jpeg';
  if(!/^application\/pdf$|^image\/(jpeg|png|gif|webp)$/.test(mime)){
   const ext=String(first.nombre||'').split('.').pop().toLowerCase();
   const byExt={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',pdf:'application/pdf'};
   mime=byExt[ext]||mime;
  }
  if(!/^application\/pdf$|^image\/(jpeg|png|gif|webp)$/.test(mime))throw Error('Formato de vista previa no admitido: '+(first.mime||'sin tipo MIME')+'.');
  showBlob275(new Blob(chunks,{type:mime}),first.nombre);
 }catch(e){
  if(t!==token()||g!==previewGeneration)return;
  if(!window.HDMensajes?.avisoAdjunto?.(e))throw e;
 }finally{
  if(trigger&&trigger.isConnected){trigger.disabled=false;trigger.removeAttribute('aria-busy');trigger.classList.remove('hdi-is-busy');trigger.innerHTML=original;trigger.style.minWidth='';}
 }
}

// Una hoja por descarga. Usar la misma lista filtrada y el mismo orden que la bandeja.
function safeExcel(v){if(v===null||v===undefined)return '';if(typeof v==='number')return Number.isFinite(v)?v:'';if(typeof v==='boolean')return v?'Sí':'No';return String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,32767);}
function colName(n){let out='';for(n++;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;}
function xml(v){return txt(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
function cuadroExcelOM5(v,lista){
 const persona=data.admin;
 if(v==='derive')return {
   sheet:'Derivación',key:'Derivacion',headers:['Ítem','Solicitante','Sector','UUEE','Distrito','Clientes a captar'],
   widths:[10,40,46,22,24,23],
   rows:lista.map((r,i)=>[i+1,prop(r.expediente,'Solicitante'),sector(r),unit(r),prop(r.expediente,'Distrito'),prop(r.expediente,'ClientesCaptar')])
 };
 const mine=v==='mine';
 return {
   sheet:mine?'Inspecciones asignadas':'Seguimiento y supervisión',key:mine?'Inspecciones_asignadas':'Seguimiento_y_supervision',
   headers:['Ítem','Sector',...(!mine||persona?['Responsable']:[]),mine?'Actividad pendiente':'Estado / actividad','Checklist',...(mine?['Derivación']:[]),'Fecha máxima','Plazo'],
   widths:[10,43,...(!mine||persona?[28]:[]),32,16,...(mine?[18]:[]),32,42],
   rows:lista.map((r,i)=>[i+1,sector(r),...(!mine||persona?[r.nombre]:[]),mine?actividadBandeja(r):estadoBandeja(r),checkResumen(r,true),...(mine?[fmt(r.inicio)]:[]),...fechasCompartidas(r,true)])
 };
}
async function exportCurrent(){
 if(busy||activePage!=='ops'||!['mine','super','derive'].includes(view))return;
 const lista=currentList();
 if(!lista.length)throw Error('No existen registros para exportar.');
 setBusy(true);
 try{
   const {sheet,key,headers,widths,rows}=cuadroExcelOM5(view,lista);
   await libroBandejaOM5(sheet,headers,widths,rows,'OM5_'+key+'_'+data.hoy.replace(/-/g,'')+'.xlsx');
 }finally{setBusy(false);}
}
async function libroBandejaOM5(sheet,headers,widths,rows,name){
 if(!window.JSZip||typeof hdExcelStylesXml_!=='function')throw Error('El exportador institucional no se encuentra disponible.');
 const session=token(),g=generation,zip=new JSZip(),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 // Mantener la cabecera institucional y alternar el fondo de las filas solo en este libro.
 const estilo=(fill,align)=>`<xf numFmtId="0" fontId="0" fillId="${fill}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" wrapText="1"/></xf>`;
 const styles=hdExcelStylesXml_().replace('<fills count="3">','<fills count="4">')
   .replace('</fills>','<fill><patternFill patternType="solid"><fgColor rgb="FFF0F5FC"/><bgColor indexed="64"/></patternFill></fill></fills>')
   .replace('<cellXfs count="5">','<cellXfs count="8">')
   .replace('</cellXfs>',estilo(3,'left')+estilo(0,'center')+estilo(3,'center')+'</cellXfs>');
 zip.file('xl/styles.xml',styles);
  const types=['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>','<Default Extension="xml" ContentType="application/xml"/>','<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>','<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'],sheets=[],relationships=[];

 const range='A1:'+colName(headers.length-1)+(rows.length+1);
 const center=new Set(['Ítem','Checklist','Clientes a captar','Derivación']);
 const cols=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('');
 const body=[headers,...rows].map((values,j)=>{
   let lines=1;
   const cells=values.map((value,k)=>{
     const v=safeExcel(value),ref=colName(k)+(j+1),style=j?(center.has(headers[k])?6:4)+(j-1)%2:3;
     lines=Math.max(lines,String(v).split(/\r?\n/).reduce((n,t)=>n+Math.max(1,Math.ceil(t.length/(widths[k]*0.78))),0));
     return typeof v==='number'?`<c r="${ref}" s="${style}"><v>${v}</v></c>`:`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
   }).join('');
   return `<row r="${j+1}" ht="${j?Math.min(409,lines*17+10):32}" customHeight="1">${cells}</row>`;
 }).join('');
 zip.file('xl/worksheets/sheet1.xml',prefix+`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="${range}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0" zoomScale="85"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData><autoFilter ref="${range}"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`);
  const rid='rId1';types.push(`<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);sheets.push(`<sheet name="${xml(sheet)}" sheetId="1" r:id="${rid}"/>`);relationships.push(`<Relationship Id="${rid}" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/>`);
 relationships.push(`<Relationship Id="rIdStyles" Type="${rel}/styles" Target="styles.xml"/>`);zip.file('[Content_Types].xml',prefix+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+types.join('')+'</Types>');zip.file('_rels/.rels',prefix+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);zip.file('xl/workbook.xml',prefix+`<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.join('')}</sheets></workbook>`);zip.file('xl/_rels/workbook.xml.rels',prefix+`<Relationships xmlns="${pkg}">${relationships.join('')}</Relationships>`);
 const file=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5},mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});if(session!==token()||g!==generation)throw Error('Sesión modificada. No se generó la descarga.');const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}

/* REV168: presentación local de los tres procesos; no afecta Dashboard ni otros módulos. */
function opsStyles168(){if($('hdi168Styles'))return;const st=document.createElement('style');st.id='hdi168Styles';st.textContent=`
#hdiOpsBody.hd254 #compactOps{scroll-margin-top:12px;padding:12px 14px 13px;min-width:0;box-shadow:0 2px 8px #082c5710}
#hdiOpsBody.hd254 #compactOps>h3{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:8px 16px;margin:-12px -14px 0;padding:8px 14px;color:#143670;font-size:16px}
#compactOps .cmp-info span,#compactOps .cmp-save,#compactOps #cmpBar button{display:flex;align-items:center;gap:7px}
#compactOps svg{flex:none;vertical-align:middle}
#compactOps .cmp-info{display:flex;align-items:center;gap:7px 17px;flex-wrap:wrap;font-size:13px;color:#345477;line-height:1.4;padding:12px 0}
#compactOps .cmp-info strong{color:#13396f;font-size:14px;flex:1 1 245px;overflow-wrap:anywhere}
#compactOps .cmp-info span{gap:6px}
#compactOps .cmp-info span svg{color:#3261a2}
#compactOps .cmp-info .cmp-state{font-size:12px;font-weight:700;background:#edf3ff;color:#234f89;border-radius:20px;padding:3px 10px}
#compactOps .cmp-info .cmp-state[data-estado="Observado"]{color:#945516;background:#fff2d9}
#compactOps .cmp-info .cmp-state[data-estado="Conforme"]{color:#256844;background:#e3f5e9}
#compactOps .cmp-info b{color:#12376a}
#compactOps #cmpBar{display:flex;flex-flow:row nowrap;gap:7px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:#b8cce9 #f4f8ff;overscroll-behavior-x:contain;padding:1px 0 2px}
#compactOps #cmpBar button{min-height:38px;flex:1 0 auto;justify-content:center;border-radius:7px;padding:7px 12px;color:#144f99;background:#fff;border:1px solid #a9c5eb;white-space:nowrap;font-size:13px;font-weight:700;line-height:1.35}
#compactOps #cmpBar button:focus-visible{outline-offset:-3px}
#compactOps #cmpBar button:not(:disabled):hover{background:#edf5ff;border-color:#538ada}
#compactOps #cmpBar button[aria-pressed=true]{background:#1759af;border-color:#1759af;color:white}
#compactOps #cmpBar button[data-accion="anular"]{color:#ad2828;background:#fffbfb;border-color:#efbaba}
#compactOps #cmpBar button[data-accion="anular"]:not(:disabled):hover{background:#fff0f0;border-color:#dc6767}
#compactOps #cmpBar button[data-accion="anular"][aria-pressed=true]{color:white;background:#b52e32;border-color:#b52e32}
#compactOps #cmpBar button:disabled{cursor:not-allowed;background:#f1f4f8;color:#748093;border-color:#dae1eb}
#compactOps #hdPlazos252{margin:0}
#compactOps .cmp-fields{display:flex;align-items:flex-end;gap:10px;margin:11px 0 0}
#hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field{flex:1 1 180px;min-width:0;margin:0;max-width:none;font-size:12px;font-weight:700;color:#264974;line-height:1.3;gap:5px}
#hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field:has(#hdTecnico252){flex:0 1 194px;max-width:none;min-width:156px}
#hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field:has(#hdFecha252){flex:0 0 152px;min-width:145px}
#hdiOpsBody.hd254 #compactOps .cmp-fields :is(input,textarea,select){background:#f9fbff;border:1px solid #b9cfee;box-sizing:border-box;min-width:0;min-height:38px;height:38px;font:500 13px/1.4 Manrope,sans-serif;color:#15386c;padding:7px 9px;display:block;max-width:100%;width:100%}
#hdiOpsBody.hd254 #compactOps .cmp-fields textarea{overflow-y:auto;resize:vertical;padding-block:8px;max-height:124px}
#hdiOpsBody.hd254 #compactOps .cmp-fields :is(input,textarea,select):disabled{color:#697d99;background:#edf1f7}
#hdiOpsBody.hd254 #compactOps .cmp-save .hdi-btn{min-height:38px;white-space:nowrap;font-size:13px;padding:8px 13px}
#hdiOpsBody.hd254 #compactOps .cmp-save #hdConfirmar252:disabled:not([aria-busy=true]){opacity:1;color:#708298!important;background:#e7edf6!important;border-color:#d4deeb!important}
#hdiOpsBody.hd254 #compactOps :is([data-modo="anular"],[data-modo="eliminarAmpliacion"]) #hdConfirmar252:enabled{background:#b52e32!important;border-color:#b52e32!important}
#compactOps #hdResumen252{color:#315582;padding:8px 0 2px;font-size:12.5px;font-weight:600;line-height:1.45;margin:0}
#compactOps #hdResumen252[data-valido=false]{color:#566b87}
#compactOps :is([data-modo="anular"],[data-modo="eliminarAmpliacion"]) #hdResumen252{color:#a12b31}
#compactOps .cmp-edit{color:#164b91;margin-top:12px;border-top:1px solid #d5e3f6;padding-top:8px;font-weight:700}
#hdiOpsBody.hd254 #compactHistory{margin-top:10px;min-width:0;border:1px solid #d5e2f3;border-radius:7px;overflow:hidden}
#compactHistory>summary{cursor:pointer;user-select:none;font-size:13px;font-weight:750;background:#edf4fd;padding:8px 11px;color:#163d75}
#hdiOpsBody.hd254 #compactHistory>.hdi-table-wrap{margin:0;border:0;border-radius:0;max-height:252px;overflow:auto}
#hdiOpsBody.hd254 #compactHistory table{min-width:850px;font-size:12.5px}
#hdiOpsBody.hd254 #compactHistory table :is(th,td){padding:7px 10px}
#hdiOpsBody.hd254 #compactHistory>div td:first-child{width:12%;white-space:nowrap;font-weight:700}
#hdiOpsBody.hd254 #compactHistory>div td:nth-child(3){font-weight:700}
#hdiOpsBody.hd254 #compactHistory>div td:nth-child(4),#hdiOpsBody.hd254 #compactHistory>div td:nth-child(5){min-width:105px}
#hdiOpsBody.hd254 #compactHistory>.hdi-table-wrap>table{table-layout:auto}
#hdiOpsBody.hd254 #compactHistory>.hdi-table-wrap>table tr>:last-child{width:178px;min-width:178px;text-align:center;white-space:nowrap}
#hdiOpsBody.hd254 #compactHistory .hdi-btn{border-radius:6px;font-size:12px;padding:4px 9px;min-height:30px}
#hdiOpsBody.hd254 #compactHistory .hdi-btn:hover:enabled{color:white;background:#1559ad;border-color:#1559ad}
#compactHistory>p,#compactHistory>details{margin:9px 10px}
#hdiOpsBody.hd254 .hdi-table-wrap.hdi-table-super:has(.hd252-linea){overflow:auto}
#hdiOpsBody.hd254 .hdi-table-super .hd252-linea{height:53px}
#hdiOpsBody.hd254 .hdi-table-super .hd252-linea .hdi-tag{max-width:154px}
#hdiOpsBody.hd254 .hdi-table-super td:has(input:checked),#hdiOpsBody.hd254 .hdi-table-super tr:has(input:checked) td{background:#eaf3ff}
#hdiOpsBody.hd254 .hdi-table-super tr:has(input:checked) td:first-child{box-shadow:inset 3px 0 #205fae}
#hdiOpsBody.hd254 .hdi-table-super td{padding-top:6px;padding-bottom:6px}
@media(max-width:1100px){
 #compactOps #cmpBar button{gap:5px;padding-inline:8px;font-size:12px}
 #compactOps #cmpBar{gap:5px}
 #compactOps #cmpBar svg{width:15px}
}
@media(max-width:985px){
 #compactOps .cmp-fields{flex-wrap:wrap}
 #hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field:has(textarea){flex-basis:100%}
 #compactOps .cmp-save{margin-left:auto;justify-content:flex-end}
 #compactOps .cmp-info{gap:9px 12px}
}
@media(max-width:767px){
 #hdiOpsBody.hd254 #compactOps{padding:10px}
 #hdiOpsBody.hd254 #compactOps>h3{padding:9px 10px;margin:-10px -10px 0}
 #compactOps .cmp-info strong{flex:1 1 100%}
 #compactOps #cmpBar{padding-bottom:6px;scroll-snap-type:x proximity}
 #compactOps #cmpBar button{min-height:41px;scroll-snap-align:center;font-size:13px;padding:8px 11px}
 #hdiOpsBody.hd254 #compactOps .cmp-fields{display:grid;gap:9px;grid-template-columns:repeat(2,minmax(0,1fr))}
 #hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field{min-width:0!important;width:100%!important}
 #compactOps .cmp-fields :is(.hdi-field:has(textarea),.hdi-field:has(#hdTecnico252),.cmp-save){grid-column:1/-1}
 #hdiOpsBody.hd254 #compactOps .cmp-fields .cmp-save{flex-wrap:wrap;width:100%}
 #hdiOpsBody.hd254 #compactOps #hdConfirmar252{flex:1 1 auto}
 #compactOps #hdResumen252{font-size:12px}
}
@media(max-width:380px){#compactOps .cmp-fields .hdi-field{grid-column:1/-1}}
#hdiOpsBody.hd254 .hdi-table-wrap.hdi-table-fit{overflow:auto;max-height:min(70vh,660px);scroll-margin-top:14px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-wrap.hdi-table-fit table{width:100%;table-layout:fixed;min-width:1030px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit.hdi-table-wrap table tr>*{padding:6px 8px;width:auto;min-width:0;vertical-align:middle;overflow-wrap:anywhere;word-break:normal}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit.hdi-table-wrap table tr>th{font-size:12px;padding:9px 8px;white-space:normal;background:#193d78}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit table tr>th:first-child{width:55px;text-align:center}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit table tr>td:first-child{text-align:center}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th:nth-child(2){width:83px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th:nth-child(4){width:11%}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th:nth-child(5){width:16%}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th:nth-child(6){width:80px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th:nth-child(7){width:108px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>th:nth-child(2){width:48px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>th:nth-child(3){width:82px;text-align:center}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>th:nth-child(5){width:11%}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>th:nth-child(6){width:18%}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>th:nth-child(7){width:80px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit table tr>th:nth-child(8){width:126px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-fit table tr>th:nth-child(9){width:201px}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>*:nth-child(2),#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-super table tr>*:nth-child(3){text-align:center}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea.hd252-linea{display:flex;flex-direction:column;justify-content:center;gap:3px;align-items:flex-start;height:52px;font-variant-numeric:tabular-nums;min-width:0;line-height:1.25}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea+.hd252-linea{border-top:1px solid #d5e3f4}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea:last-child b{font-weight:800}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea .ver-calculo.hdi-tag{border:none;font-family:inherit;max-width:100%;font-weight:750;font-size:11.5px;line-height:1.32;padding:4px 9px;text-align:left}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea .ver-calculo.hd260-cierre{white-space:normal;line-height:1.16;padding:3px 9px;border-radius:10px;text-wrap:balance}
#hdiOpsBody.hd254 .hdi-table-fit .ver-calculo.hd260-cierre:not(.hdi-red),#hd254Resultado .hd260-cierre .hdi-tag:not(.hdi-red){background:#e6f0ff;color:#154e99}
#hd254Resultado .hd260-cierre .hdi-tag{white-space:normal}
#hdiOpsBody.hd254 .hdi-table-fit .ver-calculo:hover{box-shadow:inset 0 0 0 1px currentColor;text-decoration:underline}
#hdiOpsBody.hd254 .hdi-table-fit .hd252-linea small,#hdiOpsBody.hd254 .cerrado small,#hdiOpsBody.hd254 .obsCampo{font-size:11px;font-weight:650;display:block}
#hdiOpsBody.hd254 .cerrado small{color:#9f4046;margin-top:2px}#hdiOpsBody.hd254 .obsCampo{color:#945410}
#hdiInspectionDetail,#detalleSuper{display:grid;min-width:0;gap:12px;scroll-margin-top:12px}
#hdiOpsBody.hd254 #hdiMotivoEntrega259{flex:1 1 215px;text-align:left;align-self:center}
#hdiOpsBody.hd254 #hdiMotivoEntrega259[hidden]{display:none}
#tab-inspecciones-om5 #hdiOpsBody.hd254 .hdi-table-inbox table tr>th{box-sizing:border-box}

#hdiOpsBody.hd254 #compactOps .cmp-fields .hdi-field:first-child{flex:1 1 420px}
#hd254Calculo{color:#153668;background:#fff;padding:0;width:min(490px,94vw);max-height:88vh;overflow:auto;border:0;border-radius:15px;box-shadow:0 18px 54px #06204635}
#hd254Calculo::backdrop{background:#09214288}
#hd254Calculo header{background:#163e78;display:flex;align-items:center;justify-content:space-between;color:#fff;padding:10px 16px;gap:10px;position:sticky;top:0}
#hd254Calculo header button{background:none;color:white;font-size:24px;border:0;min-width:32px}
#hd254Resultado{padding:15px 20px 18px;font-size:13px}
#hd254Resultado p{margin:12px 0 3px}
#hd254Resultado .cuadro>div{display:grid;grid-template-columns:36% 1fr;padding:8px 0;gap:8px;border-bottom:1px solid #e3ebf7}
#hd254Resultado dt{color:#546987}#hd254Resultado dd{font-weight:700}
#hd254Resultado .resultado{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:14px 0;font-weight:750}
#hd254Resultado .nota{color:#4e688b;font-size:12px}
#hdiOpsBody.hd254 #compactHistory .hd252-acciones{display:flex;align-items:center;justify-content:center;min-width:max-content;white-space:nowrap}
#hdiOpsBody.hd254 #compactHistory .hd252-acciones>.hdi-btn{box-sizing:border-box;flex:0 0 auto;width:auto;min-width:72px;max-width:none;white-space:nowrap;word-break:normal;overflow-wrap:normal}
#hdiOpsBody.hd254 #compactHistory .hd252-acciones>.hdi-btn+.hdi-btn{margin-left:8px}
#hd254Resultado .hdi-tag{background:#e2f3ea;color:#156e46;border-radius:12px;padding:5px 9px}
#hd254Resultado .hdi-tag.hdi-red{background:#ffeced;color:#b02131}
#hdiOpsBody.hd254 .hd252-linea button{cursor:pointer}
#tab-inspecciones-om5 #hdiOpsBody.hd254sinNombre .hdi-table-inbox table tr>th:nth-child(4){width:18%}
#tab-inspecciones-om5 #hdiOpsBody.hd254sinNombre .hdi-table-inbox table tr>th:nth-child(5){width:83px}
#tab-inspecciones-om5 #hdiOpsBody.hd254sinNombre .hdi-table-inbox table tr>th:nth-child(6){width:102px}
#tab-inspecciones-om5 #hdiOpsBody.hd254sinNombre .hdi-table-inbox table tr>th:nth-child(7){width:126px}
#tab-inspecciones-om5 #hdiOpsBody.hd254sinNombre .hdi-table-inbox table tr>th:nth-child(8){width:201px}
#hdiOpsBody.hd254 #detalleSuper{display:grid;gap:12px;min-width:0}

#hdiOpsBody{gap:12px}
#hdiOpsBody .hdi-panel{padding:10px 12px 12px;border-radius:9px;box-shadow:none;overflow:hidden}
#hdiOpsBody .hdi-panel>h3{background:#eaf1fb;color:#17396f;font-size:15px;line-height:1.35;padding:8px 12px;margin:-10px -12px 10px;border-bottom:1px solid #d2e0f0}
#hdiOpsBody .hdi-panel:has(>.hdi168-work)>h3{background:#17396f;color:#fff}
#hdiOpsBody .hdi-tabs{padding:6px;gap:6px}
#hdiOpsBody .hdi-filters{gap:8px;margin:4px 0 8px;align-items:end}
#hdiOpsBody .hdi-field{gap:4px;min-width:0}
#hdiOpsBody .hdi-barra-excel{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px 16px;margin-bottom:10px}
#hdiOpsBody .hdi-barra-excel .hdi-check{margin:0 auto 0 0}
#hdiOpsBody .hdi-btn.hdi-excel-tabla{white-space:nowrap;background:#195bb2!important;border-color:#195bb2!important;color:white!important}
#hdiOpsBody .hdi-btn.hdi-excel-tabla:hover{background:#13498d!important}
#hdiOpsBody .hdi170-period{border-top:1px solid #d4e0f0;padding-top:8px;display:flex;flex-wrap:wrap}
#hdiOpsStatus:empty{display:none}
#hdiOpsBody .hdi170-period [data-hdi-act="clear-filter"]{margin-left:auto}
#hdiOpsBody .hdi170-period .hdi-field{flex:0 1 155px;min-width:135px}
#hdiOpsBody .hdi-field input:not([type=checkbox]):not([type=radio]),#hdiOpsBody .hdi-field select{min-height:36px;padding:6px 8px}
#hdiOpsBody .hdi-field textarea{min-height:48px;padding:6px 8px}
#hdiOpsBody .hdi-btn{min-height:36px;padding:6px 10px}
#hdiOpsBody .hdi-metrics{gap:8px;margin:4px 0 8px}
#hdiOpsBody .hdi-metrics>div,#hdiOpsBody .hdi-metric{padding:7px 10px;border-radius:7px}
#hdiOpsBody .hdi-metrics strong{font-size:21px}
#hdiOpsBody .hdi-metric[data-kind="done"]{background:#e7f5eb;color:#23784a}
#hdiOpsBody .hdi-metric[data-kind="pending"]{background:#fff6e3;color:#95671b}
#hdiOpsBody .hdi-metric[data-kind="late"]{background:#fceaea;color:#bf3030}
#hdiOpsBody .hdi-table-wrap th,#hdiOpsBody .hdi-table-wrap td{padding:7px 8px}
#hdiOpsBody .hdi-actions{gap:8px;margin-top:8px}
#hdiOpsBody .hdi168-sub{border:1px solid #d4e0f0;border-radius:7px;padding:9px;margin:10px 0;min-width:0}
#hdiOpsBody .hdi168-sub>h4{background:#eaf1fb;color:#17396f;font-size:14px;padding:7px 9px;margin:-9px -9px 9px;border-bottom:1px solid #d4e0f0;border-radius:6px 6px 0 0}
#hdiOpsBody .hdi168-cancel{border-color:#e4c2c2}
#hdiOpsBody .hdi168-cancel>h4{background:#fff3f3;color:#a52929;border-color:#e4c2c2}
#hdiOpsBody .hdi168-work>.hdi-info{background:#f0f5fc;padding:8px;border-radius:6px;gap:8px 14px;margin:4px 0 8px}
#hdiOpsBody .hdi168-work .hdi162-checklist{margin:6px 0}
#hdiOpsBody .hdi168-work .hdi162-group{margin:6px 0}
#hdiOpsBody .hdi168-work .hdi162-stats{margin:4px 0}
@media(min-width:768px){
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiField){flex:0 1 160px}
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiUnit){flex:0 1 180px}
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiMode){flex:0 1 190px}
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiStage){flex:0 1 185px}
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiState),#hdiOpsBody .hdi168-search .hdi-field:has(#hdiKind){flex:0 1 150px}
#hdiOpsBody .hdi168-search .hdi-field:has(#hdiQuery){flex:1 1 140px}
#hdiOpsBody .hdi168-assignment .hdi-field:has(#hdiDerivePerson){flex:1 1 240px;max-width:440px}
#hdiOpsBody .hdi-field:has(input[type=date]){flex:0 0 155px;width:155px}
#hdiOpsBody .hdi168-meter .hdi-field:has(input[type=number]){flex:0 0 105px;width:105px}
#hdiOpsBody .hdi168-reassign .hdi-field{flex:1 1 240px;max-width:350px}
}
@media(max-width:767px){
#hdiOpsBody .hdi-panel{padding:8px}
#hdiOpsBody .hdi-panel>h3{margin:-8px -8px 8px;padding:8px;font-size:14px}
#hdiOpsBody .hdi-field{flex:1 1 135px;min-width:0}
#hdiOpsBody .hdi-field input:not([type=checkbox]):not([type=radio]),#hdiOpsBody .hdi-field select,#hdiOpsBody .hdi-field textarea{font-size:16px;min-height:40px}
#hdiOpsBody .hdi168-meter .hdi-field:has(input[type=number]){flex:1 1 90px}
#hdiOpsBody .hdi-field:has(input[type=date]){flex:1 1 0;min-width:0;width:auto}
#hdiOpsBody .hdi-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:7px}
#hdiOpsBody .hdi-tabs .hdi-btn{width:100%;min-width:0;min-height:44px;flex:none;white-space:normal;padding:8px 7px;text-align:center}
/* Filtros de supervisión: cuadrícula móvil de dos columnas, sin controles comprimidos. */
#hdiOpsBody .hdi168-search{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 8px;width:100%;}
#hdiOpsBody .hdi168-search>.hdi-field{width:100%;min-width:0;max-width:none;flex:none;margin:0;}
#hdiOpsBody .hdi168-search>.hdi-field>*{min-width:0;max-width:100%;}
#hdiOpsBody .hdi170-period{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 8px;width:100%;}
#hdiOpsBody .hdi170-period>.hdi-field{width:100%;min-width:0;max-width:none;flex:none;margin:0;}
#hdiOpsBody .hdi170-period>.hdi-btn{grid-column:1/-1;justify-self:end;}
/* Las bandejas conservan todas sus columnas y ofrecen desplazamiento horizontal. */
#hdiOpsBody .hdi-table-wrap{display:block;width:100%;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:thin;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit table{width:max-content;min-width:1050px;table-layout:fixed;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th,#hdiOpsBody .hdi-table-wrap.hdi-table-fit td{white-space:normal;overflow-wrap:normal;word-break:normal;vertical-align:middle;padding:9px 10px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th{white-space:nowrap;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th:nth-child(1),#hdiOpsBody .hdi-table-wrap.hdi-table-fit td:nth-child(1){width:68px;min-width:68px;text-align:center;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th:nth-child(2),#hdiOpsBody .hdi-table-wrap.hdi-table-fit td:nth-child(2){width:105px;min-width:105px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th:nth-child(3),#hdiOpsBody .hdi-table-wrap.hdi-table-fit td:nth-child(3){width:220px;min-width:220px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th:nth-child(4),#hdiOpsBody .hdi-table-wrap.hdi-table-fit td:nth-child(4){width:190px;min-width:190px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit th:nth-child(n+5),#hdiOpsBody .hdi-table-wrap.hdi-table-fit td:nth-child(n+5){width:145px;min-width:145px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-fit td .hdi-btn{max-width:100%;white-space:normal;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super table{min-width:1180px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(1),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(1){width:68px;min-width:68px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(2),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(2){width:65px;min-width:65px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(3),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(3){width:85px;min-width:85px;text-align:center;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(4),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(4){width:230px;min-width:230px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(5),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(5){width:170px;min-width:170px;}
#hdiOpsBody .hdi-table-wrap.hdi-table-super th:nth-child(6),#hdiOpsBody .hdi-table-wrap.hdi-table-super td:nth-child(6){width:205px;min-width:205px;}
#hdiOpsBody .hdi-pagination{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end;align-items:center;}
#hdiOpsBody .hdi-pagination .hdi-btn{min-height:40px;}
}

/* Derivación: distribuir el espacio restante entre Solicitante y Sector. */
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive{width:100%;max-width:100%;overflow:auto;box-sizing:border-box}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive table{width:100%;min-width:850px;table-layout:fixed;border-spacing:0}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive tr>*{box-sizing:border-box;width:auto;min-width:0;padding:9px 7px;vertical-align:middle;white-space:normal;word-break:normal;overflow-wrap:break-word;line-height:1.4}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(1){width:55px}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(2){width:43px}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(3){width:74px}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(4){width:21%}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(6){width:clamp(103px,11%,145px)}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(7){width:clamp(112px,12%,165px)}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive th:nth-child(8){width:92px;text-wrap:balance}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive tr>*:nth-child(-n+3),
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive tr>*:nth-child(8){text-align:center;padding-inline:4px;font-variant-numeric:tabular-nums}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive td input[type=checkbox]{display:block;margin:auto}
#tab-inspecciones-om5 #hdiOpsBody .hdi-table-derive td [data-hdi-act="detail"]{display:inline-flex;justify-content:center;align-items:center}
`;document.head.appendChild(st);}
function dashStyles176(){if($('hdi176Styles'))return;const st=document.createElement('style');st.id='hdi176Styles';st.textContent=`
#hdiDashBody #dmResultsOM5{min-width:0;color:#193f39;font-variant-numeric:tabular-nums}
#dmResultsOM5 .dm-grid,#dmResultsOM5 .dm-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#dmResultsOM5 .dm-card,#dmResultsOM5 .dm-table{background:white;border:1px solid #d5dfd9;border-radius:10px;min-width:0;overflow:hidden}
#dmResultsOM5 .dm-head,#dmResultsOM5 .dm-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 16px}
#dmResultsOM5 h3{font-size:16px;color:inherit;margin:0}
#dmResultsOM5 .dm-head{background:#e2f1e8;color:#11543f}
#dmResultsOM5 .dm-pending .dm-head{background:#faf0dc;color:#765213}
#dmResultsOM5 strong{display:block;font-size:24px;line-height:1.25}
#dmResultsOM5 .dm-pair{margin:12px;font-size:14px}
#dmResultsOM5 .dm-pair>div{border-radius:7px;padding:12px;color:#116042;background:#eff8f2}
#dmResultsOM5 .dm-pair .dm-delay{background:#fcece8;color:#a42e25}
#dmResultsOM5 .dm-table{margin-top:14px}
#dmResultsOM5 button[data-dm-kind]{border:0;background:transparent;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:5px;min-width:32px;border-radius:5px}
#dmResultsOM5 button[data-dm-kind]:is(:hover,:focus-visible,[aria-pressed=true]){background:#145e50;color:white}
#dmDetailOM5 .dm-title{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
#dmDetailOM5 .dm-title p{font-size:13px;color:#40635b;margin:4px 0 0}
#dmDetailOM5 .dm-xlsx{background:#14634e;color:white;border:0;border-radius:7px;padding:10px 14px;cursor:pointer;font-weight:bold}
#dmDetailOM5 .dm-xlsx:disabled{background:#195bb2;cursor:wait}
#dmDetailOM5 .dm-empty{padding:16px}
#dmDetailOM5 .dm-scroll{max-height:55vh;overflow:auto}
#dmDetailOM5 thead th{position:sticky;top:0;z-index:1}
#dmDetailOM5 tbody tr:nth-child(even){background:#f0f6f3}
#dmDetailOM5 tbody td:nth-child(n+2):nth-child(-n+8){white-space:pre-line;min-width:145px;max-width:270px;text-align:left;overflow-wrap:anywhere}
#dmResultsOM5 .dm-scroll{overflow-x:auto}
#dmResultsOM5 table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.35}
#dmResultsOM5 :is(td,th){padding:10px 8px;text-align:center;border:1px solid #dfe7e3;white-space:nowrap}
#dmResultsOM5 th[scope=row],#dmResultsOM5 th[rowspan]:first-child{text-align:left;padding-left:14px;white-space:normal;min-width:168px;overflow-wrap:anywhere}
#dmResultsOM5 thead th{background:#1c4b43;color:#fff}
#dmResultsOM5 thead .dm-done{background:#16654e}
#dmResultsOM5 thead .dm-wait{background:#815f23}
#dmResultsOM5 thead tr+tr th{background:#f4f7f6;color:#193f39;font-size:13px}
#dmResultsOM5 .dm-ok{background:#edf7f1;font-weight:bold}
#dmResultsOM5 .dm-open{background:#fcf5e7;font-weight:bold}
#dmResultsOM5 .dm-red{color:#ab3229;font-weight:bold}
#dmResultsOM5 tfoot{background:#edf3ef;font-weight:bold}
#dmResultsOM5 button[data-dm-person]{border:none;background:transparent;color:#13624e;font:inherit;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left;padding:4px 0}
@media(max-width:800px){
 #dmResultsOM5 .dm-grid{grid-template-columns:minmax(0,1fr)}
 #dmResultsOM5 th[scope=row],#dmResultsOM5 th[rowspan]:first-child{position:sticky;left:0;min-width:112px;max-width:134px;padding-left:8px}
 #dmResultsOM5 th[scope=row]{background:white}
 #dmResultsOM5 .dm-pair{margin:8px;gap:6px;font-size:13px}
 #dmResultsOM5 .dm-pair>div{padding:8px}
}
#hdiDashStatus:empty{display:none}
#hdiDashBody{gap:12px}
#hdiDashBody>.hdi-panel{padding:12px;border-radius:9px;box-shadow:none}
#hdiDashBody>.hdi-panel>h3{background:#eaf1fb;color:#17396f;font-size:15px;line-height:1.35;padding:8px 12px;margin:-12px -12px 10px;border-bottom:1px solid #d2e0f0;border-radius:8px 8px 0 0}
#hdiDashBody .hdi-filters{gap:8px;margin:4px 0 8px;align-items:end}
#hdiDashBody .hdi-field{gap:4px;min-width:0}
#hdiDashBody .hdi-field input:not([type=checkbox]):not([type=radio]),#hdiDashBody .hdi-field select{min-height:36px;padding:6px 8px}
#hdiDashBody .hdi-btn{min-height:36px;padding:6px 10px}
#hdiDashBody .hdi176-buttons{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-left:auto}
#hdiDashBody .hdi176-metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0}
#hdiDashBody .hdi176-results{grid-template-columns:repeat(2,minmax(0,1fr))}
#hdiDashBody .hdi176-metrics .hdi-metric{padding:8px 10px;border-radius:7px;background:#eaf1fb;color:#17396f}
#hdiDashBody .hdi176-metrics strong{font-size:22px}
#hdiDashBody .hdi176-metrics small{display:flex;align-items:center;justify-content:space-between;gap:6px;color:inherit;font-weight:650}
#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="done"],#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="within"],#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="timely"]{background:#e7f5eb;color:#23784a}
#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="pending"],#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="near"],#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="today"]{background:#fff5e0;color:#95671b}
#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="late"],#hdiDashBody .hdi176-metrics .hdi-metric[data-kind="delayed"]{background:#fceaea;color:#bd3030}
#hdiDashBody .hdi176-metrics .hdi-metric{cursor:default;text-align:left;box-sizing:border-box}
#hdiDashBody [data-hdi-act="dash-filter"][aria-busy="true"]{background:#195bb2!important;color:white!important;opacity:1!important;white-space:nowrap}
#hdiDashBody .hdi-table-wrap th,#hdiDashBody .hdi-table-wrap td{padding:7px 8px}
#hdiDashBody .hdi176-total td{background:#e8eff9;font-weight:800;color:#17396f}
#hdiDashBody .hdi176-global .hdi-field:has(input[type=date]){flex:0 0 155px;width:155px}

@media(max-width:767px){#hdiDashBody .hdi176-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}#hdiDashBody .hdi176-global .hdi-field:has(input[type=date]){flex:1 1 135px;width:auto}#hdiDashBody .hdi176-buttons{margin-left:0}}
`;document.head.appendChild(st);}
function photoStyles241(){if($('hdi241ConsultPhotoStyles'))return;const consultStyle=document.createElement('style');consultStyle.id='hdi241ConsultPhotoStyles';consultStyle.textContent='.hdi-consult-photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px;min-width:180px}.hdi-consult-photo{border:1px solid #d5e1f0;border-radius:6px;background:#f7faff;padding:6px;min-width:0}.hdi-consult-photo-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.hdi-consult-photo-head b{font-size:12px;color:#17396f}.hdi-consult-photo-note{font-size:12px;color:#334b6b;margin-top:4px;overflow-wrap:anywhere}.hdi-consult-photo .hdi-photo-status{font-size:11px}';document.head.appendChild(consultStyle);if($('hdi241PhotoStyles'))return;const st=document.createElement('style');st.id='hdi241PhotoStyles';st.textContent=`#hdiOpsBody .hdi-photo-attachments{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:5px;min-width:0}#hdiOpsBody .hdi-photo-item{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-width:0;background:#f7faff;border:1px solid #cbdced;border-radius:7px;padding:4px 6px}#hdiOpsBody .hdi-photo-item-field{display:grid;grid-template-columns:48px minmax(100px,1fr);width:min(100%,390px);align-items:center}#hdiOpsBody .hdi-photo-tools{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0}#hdiOpsBody .hdi-photo-status{font-size:10px;font-weight:700;color:#8a5a08;background:#fff2d8;border-radius:4px;padding:2px 5px}#hdiOpsBody .hdi-photo-status.is-ok{color:#17663a;background:#e4f3e9}#hdiOpsBody .hdi-photo-status.is-observed{color:#8a5a08;background:#fff2d8}#hdiOpsBody .hdi-photo-actions{display:inline-flex;gap:4px}#hdiOpsBody .hdi-photo-observation{grid-column:1/-1;width:100%;min-width:0;box-sizing:border-box;font-size:11px;padding:5px 7px}#hdiOpsBody .hdi-photo-thumb{display:block;width:52px;height:42px;flex:none;object-fit:cover;border-radius:5px;border:1px solid #d5e0ed}#hdiOpsBody .hdi-photo-label{font-size:11px;color:#526d8e;white-space:nowrap}#hdiOpsBody .hdi-photo-saved-icon{font-size:20px;color:#28764b;padding:0 8px}@media(max-width:700px){#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-camera"],#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-gallery"]{background:#1455c8!important;background-image:none!important;border:1px solid #1455c8!important;color:#fff!important;box-shadow:none!important}#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-camera"] i,#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-gallery"] i{color:#fff!important}#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-camera"]:not(:disabled):active,#hdiOpsBody .hdi-photo-attachments [data-hdi-act="photo-gallery"]:not(:disabled):active{background:#1047a8!important;border-color:#1047a8!important}#hdiOpsBody .hdi-photo-attachments{gap:5px}#hdiOpsBody .hdi-photo-item{gap:5px;padding:3px 5px;max-width:100%}#hdiOpsBody .hdi-photo-thumb{width:46px;height:38px}#hdiOpsBody .hdi-photo-item-field{width:100%;grid-template-columns:44px minmax(0,1fr)}#hdiOpsBody .hdi-photo-tools{gap:4px}#hdiOpsBody .hdi-photo-observation{font-size:11px}#hdiOpsBody .hdi-photo-label{font-size:10px}#hdiOpsBody .hdi-photo-item .hdi-btn{min-height:32px;padding:5px 7px;font-size:11px}}`;document.head.appendChild(st);}
function bind(){document.addEventListener('click',clic254);if(!$('hdiBusyButtonStyles')){const st=document.createElement('style');st.id='hdiBusyButtonStyles';st.textContent='[data-hdi-act][aria-busy=true],.hdi-is-busy{background:#195bb2!important;border-color:#195bb2!important;color:#fff!important;opacity:1!important;cursor:wait!important;pointer-events:none!important;display:inline-flex;align-items:center;justify-content:center;min-height:38px}[data-hdi-act][aria-busy=true] .fa-spin,.hdi-is-busy .fa-spin{margin:0!important;color:#fff!important}';document.head.appendChild(st);}if(!$('hdiApprovedVisualOM5')){const st=document.createElement('style');st.id='hdiApprovedVisualOM5';st.textContent='#hdiOpsBody :is([data-hdi-act="refresh-process"],[data-hdi-act="detail"],[data-hdi-act="derive"],[data-hdi-act="save"],[data-hdi-act="submit"],[data-hdi-act="super"],[data-hdi-act="preview"],[data-hdi-act="photo-local"],[data-hd179-report]),#hdiOpsBody:has([data-hdi-act="view"][data-view="super"].hdi-active) :is([data-hdi-act="filter"],[data-hdi-act="export"]){background:#195bb2!important;border-color:#195bb2!important;color:#fff!important}#hdiOpsBody :is([data-hdi-act="refresh-process"],[data-hdi-act="detail"],[data-hdi-act="derive"],[data-hdi-act="save"],[data-hdi-act="submit"],[data-hdi-act="super"],[data-hdi-act="preview"],[data-hdi-act="photo-local"],[data-hd179-report]):disabled,#hdiOpsBody:has([data-hdi-act="view"][data-view="super"].hdi-active) :is([data-hdi-act="filter"],[data-hdi-act="export"]):disabled{opacity:.55}#hdiOpsBody [aria-busy="true"],#hdiOpsBody [data-hd179-report]:disabled{opacity:1!important}#hdiOpsBody .hdi-tabs :is([data-hdi-act="view"],[data-hdi-act="refresh-process"]):disabled:not([aria-busy="true"]):not(.hdi-active){background:#e6e9ee!important;border-color:#d4dbe5!important;color:#8793a4!important;opacity:1!important;cursor:not-allowed!important}';document.head.appendChild(st);}consultStyles();opsStyles168();photoStyles241();dashStyles176();$('tab-inspecciones-om5')?.querySelector('.hdi-heading [data-hdi-act="refresh"]')?.remove();document.addEventListener('click',e=>{const b=e.target.closest('[data-hdi-act]');if(!b)return;if(b.dataset.hdiAct==='preview-close'){closePreview();$('hdi145Consult')?.querySelector('button')?.focus();return;}if(b.dataset.hdiAct==='consult-close'){closeConsult();return;}if(b.closest('.hdi173-detail')){if(b.dataset.hdiAct==='preview'&&allowed())preview(b.dataset.id,b.dataset.mode,b).catch(err=>{if($('hdi145Error'))$('hdi145Error').textContent=err.message;else message(err.message,true);});return;}if(!b.closest('[data-hdi-root]')||!allowed()||b.disabled)return;const navControl=!!b.closest('#hdiOpsBody .hdi-tabs')&&['view','refresh-process'].includes(b.dataset.hdiAct);if(navControl&&navDisabled(b))return;const navTicket=navControl?{}:null;if(navControl){navPending=navTicket;syncNavButtons();}const oldLabel=b.innerHTML,oldWidth=b.getBoundingClientRect().width;b.disabled=true;b.setAttribute('aria-busy','true');b.classList.add('hdi-is-busy');if(oldWidth)b.style.minWidth=oldWidth+'px';const ojoBandeja=b.dataset.hdiAct==='detail'&&!!b.closest('#hdiOpsBody.hd254 .hdi-table-inbox,#hdiOpsBody.hd254 .hdi-table-super');
b.innerHTML='<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>'+(!ojoBandeja&&(approvedVisualOM5(b)||navControl||b.dataset.hdiAct==='dash-filter')?' Procesando...':'');
act(b).catch(err=>{if($('hdi145Error'))$('hdi145Error').textContent=err.message;else {message(err.message,true);if(mutationButtons.has(b.dataset.hdiAct)||b.dataset.hdiAct==='export')operationNotice('No se pudo completar la operación.',err.message,true);}}).finally(()=>{if(b.isConnected){b.disabled=false;b.removeAttribute('aria-busy');b.classList.remove('hdi-is-busy');b.innerHTML=oldLabel;b.style.minWidth='';if(b.dataset.hdiAct==='submit')actualizarEntrega259();}if(navControl&&navPending===navTicket){navPending=null;syncNavButtons();}});});document.addEventListener('input',onInput);document.addEventListener('change',onChange);document.addEventListener('keydown',e=>{if(document.getElementById('hd171Notice')?.open)return;if(e.key==='Enter'&&e.target.id==='hdiQuery'){e.preventDefault();root()?.querySelector('[data-hdi-act="filter"]')?.click();}if(e.key==='Escape'&&!$('hdiPreview')?.hidden){closePreview();$('hdi145Consult')?.querySelector('button')?.focus();return;}if(e.key==='Escape'&&$('hdi145Consult')){e.preventDefault();closeConsult();return;}if(e.key==='Tab'&&$('hdi145Consult')){const scope=!$('hdiPreview')?.hidden?$('hdiPreview'):$('hdi145Consult'),els=[...scope.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(x=>x.getClientRects().length);if(els.length&&(!scope.contains(document.activeElement)||e.shiftKey&&document.activeElement===els[0]||!e.shiftKey&&document.activeElement===els[els.length-1])){e.preventDefault();(e.shiftKey?els[els.length-1]:els[0]).focus();}}});window.addEventListener('beforeunload',e=>{if(hayCambios275()){e.preventDefault();e.returnValue='';}});syncPermissions();}
function leaveModule(){dashRequest=dashResult=null;$('hdiDashBody')?.removeAttribute('aria-busy');$('hd254Calculo')?.remove();navPending=null;generation++;loading=false;setBusy(false);processLoading.clear();}
async function generateReportFromSearch(expedienteId,format,popup,assignment300){
 if(!allowed()||!token())throw Error('No tienes permiso para generar informes de inspección OM5.');
 if(!expedienteId)throw Error('No se identificó el expediente OM5.');
 const t=token(),g=generation;
 const ctx={
  valid:()=>!!t&&allowed()&&t===token()&&g===generation,
  dirty:()=>false,unsaved:()=>false,
  loadReport:async(f)=>{
   const check=()=>{if(!ctx.valid())throw Error('La sesión o consulta cambió. Vuelve a intentarlo.');};
   check();
   const result=await request('amplInspConsult',{}, {expedienteId:String(expedienteId)});
   check();
   if(!result?.success||!Array.isArray(result.asignaciones))throw Error('No se pudo recuperar la inspección para el informe.');
   const current=result.asignaciones.find(v=>String(v.id)===String(assignment300));
   if(!current||current.estado!=='Conforme')throw Error('La inspección ya no está finalizada y aprobada. Vuelva a consultar el expediente.');
   const signed=await request('hdFirma188Report',{}, {id:current.id,version:current.version,formato:String(f||format||'pdf')});
   check();
   if(!signed?.success||!signed.record||JSON.stringify(current)!==JSON.stringify(signed.record))throw Error('Los datos de la inspección cambiaron. Vuelve a ejecutar el informe.');
   return signed;
  }
 };
 if(typeof window.HDInformeOM5?.generateFromContext!=='function')throw Error('El generador institucional de informes no está disponible.');
 return window.HDInformeOM5.generateFromContext({id:String(expedienteId)},ctx,format,popup);
}
// Cargar solo al consultar el expediente o desplegar el avance de una orden.
async function mostrarReferencia292(dest,id,orden=''){
 dest.setAttribute('role','status');
 dest.style.whiteSpace='pre-wrap';dest.style.overflowWrap='anywhere';
 dest.textContent='Consultando la referencia de campo…';
 try{
   const res=await request('amplInspConsult',{}, {expedienteId:String(id),soloReferencia292:'1',orden292:String(orden)});
   if(!res?.success||typeof res.disponible!=='boolean')throw Error();
   if(dest.isConnected)dest.innerHTML=res.disponible?esc(res.referenciaCampo||'Sin registrar')+DukeGeo.summary(res.geoSector):'Sin inspección disponible para consulta.';
 }catch(e){if(dest.isConnected)dest.textContent='No se pudo consultar la referencia de campo. Vuelva a abrir el detalle.';}
}
window.HDInspecciones={mostrarReferencia292,consultExpediente:consultExpediente173,generateReportFromSearch,enter,reset,leave:leaveModule,syncPermissions,allowed,admin,supervisor,refreshProcess:loadProcess,canLeave:async()=>{if(busy&&!loading){message('Hay una operación local de inspecciones en curso.');return false;}if(!(await guard()))return false;closeConsult();closePreview();return true;}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
