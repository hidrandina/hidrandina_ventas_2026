/* REV256 — Mi bandeja de trabajo. Catálogos por sesión y actividades solo bajo demanda. */
(function(){'use strict';
const launch=document.getElementById('hdBandeja195Launch');if(!launch||document.getElementById('hdBandeja195'))return;
const token=()=>window.hidraSessionToken||'',el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=String(txt);return e;};
const sources=()=>{if(!token()||typeof currentUser==='undefined'||!currentUser||/^(Visitante|Visita)/i.test(String(currentUser.tipo)))return [];const out=[];if(hdPuedeModulo_('Documentos'))out.push('Documentos');if(hdPuedeModulo_('OM5')&&window.HDInspecciones?.allowed())out.push('Inspecciones OM5');return out;};
const modal=el('div');modal.id='hdBandeja195';modal.dataset.version='REV256';modal.hidden=true;modal.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="hb195Title"><header><div><strong id="hb195Title"><i class="fa-solid fa-briefcase"></i> Mi bandeja de trabajo</strong><small>Gestión y seguimiento de actividades personales</small><small data-session></small></div><button type="button" data-close>Cerrar ×</button></header><main><h3 class="hb-section"><i class="fa-solid fa-layer-group"></i> 01 · Fuente de la actividad</h3><div data-sources class="hb-sources"></div><details open><summary><i class="fa-solid fa-sliders"></i> 02 · Filtros de consulta</summary><div class="hb-filters"><div data-period style="grid-column:1/-1;font-weight:bold;font-size:12px"></div><label>Fecha de inicio<input type="date" data-from></label><label>Fecha de fin<input type="date" data-to></label><div data-dynamic style="display:contents"></div><label class="hb-query">Búsqueda general<input type="search" data-query placeholder="Buscar registros..."></label><div class="hb-actions hb-filter-actions"><button type="button" data-clear><i class="fa-solid fa-eraser"></i> Limpiar</button><button type="button" data-search class="hb-primary" title="Consultar la fuente o aplicar los filtros a los datos cargados"><i class="fa-solid fa-magnifying-glass"></i> Consultar</button></div></div></details><h3 class="hb-section" data-summary-title><i class="fa-solid fa-chart-simple"></i> <span data-summary-label>03 · Resumen de Documentos</span></h3><div data-kpi class="hb-kpi"></div><div class="hb-toolbar"><div><h3 data-heading>04 · Detalle</h3><small data-count></small></div><div class="hb-actions"><button type="button" data-refresh title="Volver a leer la fuente y aplicar los filtros">↻ Actualizar</button><button type="button" data-export class="hb-excel"><i class="fa-solid fa-file-excel"></i> Exportar a Excel</button></div></div><p role="status" data-msg></p><p role="status" data-warning></p><div class="hb-scroll"><table><thead><tr data-head></tr></thead><tbody data-rows></tbody></table></div><div class="hb-actions hb-page"><span data-page></span><button type="button" data-prev>Anterior</button><button type="button" data-next>Siguiente</button></div></main></section>`;document.body.append(modal);
const css=el('style');css.textContent=`#hdBandeja195[hidden],#hdBandeja195 [hidden],#hdBandeja195Launch[hidden]{display:none!important}#hdBandeja195{position:fixed;inset:0;z-index:170;background:#10294d99;display:flex;align-items:center;justify-content:center;padding:12px;color:#17396f;font-family:Tahoma,Arial,sans-serif}#hdBandeja195 section{width:min(1320px,100%);max-height:94dvh;display:flex;flex-direction:column;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 15px 50px #09254b55}#hdBandeja195 header{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#102e58;color:white;padding:14px 18px}#hdBandeja195 header strong{font-size:19px}#hdBandeja195 header small{display:block;color:#c7d9ef;font-size:12px;margin-top:5px}#hdBandeja195 main{padding:14px;overflow:auto;min-height:0}#hdBandeja195 details{border:1px solid #c9d9ea;border-radius:9px;overflow:hidden}#hdBandeja195 summary{cursor:pointer;font-size:13px;font-weight:bold;background:#e8eff9;padding:10px 12px}#hdBandeja195 .hb-sources{display:flex;flex-wrap:wrap;gap:8px;padding:12px 12px 4px}#hdBandeja195 .hb-sources label{display:flex;flex-direction:row;align-items:center;border:1px solid #c9d9ea;border-radius:7px;padding:8px 10px;cursor:pointer;gap:7px}#hdBandeja195 .hb-sources label:has(input:checked){background:#e8eff9;border-color:#1555a8}#hdBandeja195 input[type=radio]{accent-color:#1555a8;min-height:0}#hdBandeja195 .hb-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:9px;padding:10px 12px}#hdBandeja195 label{display:grid;gap:4px;font-size:12px;font-weight:700}#hdBandeja195 input:not([type=radio]),#hdBandeja195 select,#hdBandeja195 button{border:1px solid #b8cce5;border-radius:7px;padding:8px 10px;background:#fff;color:#17396f;font-size:13px;min-width:0}#hdBandeja195 button{font-weight:700;cursor:pointer}#hdBandeja195 button:disabled{opacity:.45;cursor:default}#hdBandeja195 header button{color:white;background:#254b7e;border-color:#58749c}#hdBandeja195 button.hb-primary{color:white;background:#1555a8}#hdBandeja195 button.hb-excel{color:#23784a;border-color:#95c7a5}#hdBandeja195 .hb-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px}#hdBandeja195 h3{font-size:14px;font-weight:800;margin:14px 0 8px}#hdBandeja195 .hb-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:7px}#hdBandeja195 .hb-kpi button{text-align:left;border:0;border-top:3px solid var(--hb-color);color:var(--hb-color);background:var(--hb-bg);padding:11px;border-radius:7px;font-size:11px}#hdBandeja195 .hb-kpi button b{display:block;font-size:23px;margin-bottom:3px}#hdBandeja195 .hb-toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}#hdBandeja195 .hb-toolbar small,#hdBandeja195 td small{display:block;color:#64748b;font-size:11px}#hdBandeja195 [data-msg],#hdBandeja195 [data-warning]{font-size:12px;white-space:pre-wrap;margin:5px 0}#hdBandeja195 [data-warning]{color:#95671b}#hdBandeja195 .hb-scroll{overflow:auto;max-height:47dvh;border:1px solid #d5e1ef;border-radius:8px}#hdBandeja195 table{border-collapse:separate;border-spacing:0;width:100%;min-width:760px;font-size:12px}#hdBandeja195 th{position:sticky;top:0;background:#17396f;color:#fff;text-align:left;z-index:1}#hdBandeja195 th,#hdBandeja195 td{padding:9px;border-bottom:1px solid #dbe5f1;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}#hdBandeja195 tbody tr:nth-child(even){background:#eff4fa}#hdBandeja195 tbody tr:hover{background:#e6effa}#hdBandeja195 th:first-child,#hdBandeja195 td:first-child{text-align:center;width:52px}#hdBandeja195 .hb-page{background:#eaf0f8;border-radius:7px;margin-top:8px}#hdBandeja195 [data-page]{margin-right:auto;font-size:12px}#hdBandeja195 td button{padding:6px 9px}#hdBandeja195 .hb-empty{text-align:center;padding:24px;color:#64748b}@media(max-width:700px){#hdBandeja195{padding:6px}#hdBandeja195 main{padding:9px}#hdBandeja195 header{padding:10px}#hdBandeja195 header strong{font-size:16px}#hdBandeja195 .hb-filters{grid-template-columns:repeat(2,minmax(0,1fr))}#hdBandeja195 .hb-kpi{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:400px){#hdBandeja195 .hb-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
#hdBandeja195 section{width:min(1440px,100%);border-radius:12px}
#hdBandeja195 header{padding:12px 18px}#hdBandeja195 header [data-session]{font-size:11px;margin-top:4px}
#hdBandeja195 main{padding:12px 16px}#hdBandeja195 .hb-section{display:flex;align-items:center;gap:8px;margin:10px 0 8px}
#hdBandeja195 .hb-sources{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:0 0 12px;gap:8px}
#hdBandeja195 .hb-sources label{padding:9px;min-width:0;font-size:12px;justify-content:center}
#hdBandeja195 .hb-sources label:has(input:checked){box-shadow:inset 0 0 0 1px #1555a8;background:#edf4ff}
#hdBandeja195 .hb-filters{grid-template-columns:repeat(6,minmax(0,1fr));padding:10px 12px;gap:8px}
#hdBandeja195 .hb-query{grid-column:span 4}#hdBandeja195 .hb-filter-actions{grid-column:span 2;padding:0;align-self:end}
#hdBandeja195 input:not([type=radio]),#hdBandeja195 select,#hdBandeja195 button{min-height:32px;padding:6px 9px;font-size:12px;line-height:1.35}
#hdBandeja195 .hb-kpi{grid-template-columns:repeat(9,minmax(0,1fr));gap:7px}
#hdBandeja195 .hb-kpi button{padding:9px;min-height:65px;box-shadow:inset 0 0 0 1px #dce5ef;font-size:11px}
#hdBandeja195 .hb-kpi button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--hb-color)}
#hdBandeja195 .hb-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:4px}#hdBandeja195 .hb-kpi button b{font-size:23px;margin:0}#hdBandeja195 .hb-kpi button span{display:block;margin-top:5px}
#hdBandeja195 .hb-toolbar h3{margin:12px 0 4px}#hdBandeja195 .hb-toolbar .hb-actions{padding:4px 0}
#hdBandeja195 th,#hdBandeja195 td{padding:7px 9px}#hdBandeja195 [data-msg]:empty,#hdBandeja195 [data-warning]:empty{display:none}
#hdBandeja195 button:focus-visible,#hdBandeja195 summary:focus-visible,#hdBandeja195 input:focus-visible,#hdBandeja195 select:focus-visible{outline:2px solid #1555a8;outline-offset:2px}
@media(max-width:1050px){#hdBandeja195 .hb-filters{grid-template-columns:repeat(3,minmax(0,1fr))}#hdBandeja195 .hb-query{grid-column:span 2}#hdBandeja195 .hb-filter-actions{grid-column:span 1}#hdBandeja195 .hb-kpi{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:650px){#hdBandeja195 main{padding:9px}#hdBandeja195 .hb-sources{grid-template-columns:repeat(2,minmax(0,1fr))}#hdBandeja195 .hb-filters{grid-template-columns:repeat(2,minmax(0,1fr))}#hdBandeja195 .hb-query,#hdBandeja195 .hb-filter-actions{grid-column:1/-1}#hdBandeja195 .hb-sources label{justify-content:flex-start;font-size:11px}#hdBandeja195 .hb-kpi button{padding:7px}}
#hdBandeja195 .hb-kpi[data-kind=bucket]{grid-template-columns:repeat(4,minmax(0,1fr))}
#hdBandeja195 .hb-kpi[data-kind=condition]{grid-template-columns:repeat(5,minmax(0,1fr))}
#hdBandeja195 .hb-kpi[data-kind=condition] button span{text-wrap:balance}
@media(max-width:720px){
 #hdBandeja195 .hb-kpi[data-kind=condition]{grid-template-columns:repeat(2,minmax(0,1fr))}
 #hdBandeja195 .hb-kpi[data-kind=condition] button:first-child{grid-column:1/-1;flex-direction:row;gap:0;min-height:52px}
 #hdBandeja195 .hb-kpi[data-kind=condition] button:first-child span{margin-left:10px}
}
@media(max-width:650px){#hdBandeja195 .hb-kpi[data-kind=bucket]{grid-template-columns:repeat(2,minmax(0,1fr))}}

/* REV200: estilos exclusivos de la bandeja. */
#hdBandeja195{font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:13px;line-height:1.45}
#hdBandeja195 section{width:min(1600px,100%)}
#hdBandeja195 header strong{font-size:24px;line-height:1.3;font-weight:700}
#hdBandeja195 header small{font-size:14px;font-weight:400}#hdBandeja195 header [data-session]{font-size:12px}
#hdBandeja195 h3,#hdBandeja195 summary{font-size:16px;font-weight:700}
#hdBandeja195 label,#hdBandeja195 .hb-sources label{font-size:13px;font-weight:600}
#hdBandeja195 input:not([type=radio]),#hdBandeja195 select,#hdBandeja195 button{font-family:inherit;font-size:13px;min-height:36px}
#hdBandeja195 .hb-filters input,#hdBandeja195 .hb-filters select{width:100%;box-sizing:border-box;font-weight:400}
#hdBandeja195 .hb-filter-actions{grid-column:-3/-1;justify-content:flex-end}
#hdBandeja195 .hb-kpi button{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;min-height:96px;padding:9px 5px;text-align:center;line-height:1.3;font-size:12px;font-weight:600;white-space:normal;word-break:normal;overflow-wrap:normal}
#hdBandeja195 .hb-kpi-top{justify-content:center;gap:8px}#hdBandeja195 .hb-kpi button b{font-size:26px;font-weight:700}#hdBandeja195 .hb-kpi button span{margin:0;min-height:32px;display:flex;align-items:center;justify-content:center;text-align:center}
#hdBandeja195 .hb-scroll{max-height:47dvh;overflow:auto}
#hdBandeja195 table{table-layout:fixed;width:100%;font-family:inherit;font-size:13px;line-height:1.45}
#hdBandeja195 table[data-layout=doc]{min-width:1350px}#hdBandeja195 table[data-layout=insp]{min-width:1450px}
#hdBandeja195 table th,#hdBandeja195 table td{box-sizing:border-box;vertical-align:middle;padding:10px 8px;white-space:normal;word-break:normal;overflow-wrap:normal;border-right:1px solid #dbe5f1}
#hdBandeja195 table th{height:56px;text-align:center;font-size:12px;font-weight:700;line-height:1.35;position:sticky;top:0;z-index:2;white-space:normal;overflow-wrap:normal;word-break:normal}
#hdBandeja195 table td{text-align:left;font-size:13px;overflow-wrap:break-word;height:52px}
#hdBandeja195 table td.hb-center{text-align:center}#hdBandeja195 table td.hb-date{white-space:nowrap; font-variant-numeric:tabular-nums}
#hdBandeja195 table td.hb-empty{text-align:center}
#hdBandeja195 table td:last-child,#hdBandeja195 table th:last-child{border-right:0}
#hdBandeja195 table tbody tr:nth-child(even){background:#edf3fa}
#hdBandeja195 table td .hb-state{display:inline-block;max-width:100%;box-sizing:border-box;padding:4px 8px;border-radius:5px;font-size:12px;line-height:1.4;font-weight:600;text-align:center;background:#edf3fa;color:inherit}
#hdBandeja195 table td button{min-width:36px;min-height:34px;padding:5px 8px}
#hdBandeja195 [data-page],#hdBandeja195 .hb-toolbar small{font-size:12px}
@media(max-width:1100px){#hdBandeja195 .hb-filter-actions{grid-column:1/-1}}
@media(max-width:650px){#hdBandeja195 header strong{font-size:18px}#hdBandeja195 header small{font-size:12px}#hdBandeja195 h3,#hdBandeja195 summary{font-size:14px}#hdBandeja195 .hb-kpi button{min-height:90px}#hdBandeja195 .hb-sources label{font-size:12px;justify-content:center}}

#hdBandeja195 .hb-actions button[aria-busy=true]{background:#1555a8!important;border-color:#1555a8!important;color:#fff!important;opacity:1!important;cursor:wait;white-space:nowrap}
#hdBandeja195 .hb-actions .hb-spinner{display:inline-block;box-sizing:border-box;width:1em;height:1em;vertical-align:-.14em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;margin-right:.38em;animation:hb195giro .75s linear infinite}
@keyframes hb195giro{to{transform:rotate(360deg)}}
/* REV201: emphasis of the two activity source selectors only */
#hdBandeja195 .hb-sources label{box-sizing:border-box;min-height:58px;font-size:19px;font-weight:700;line-height:1.25;align-items:center;justify-content:center;text-align:center;gap:8px;color:#17396f}
#hdBandeja195 .hb-sources label>span{font-size:inherit;font-weight:700;line-height:inherit;overflow-wrap:normal;word-break:normal}
#hdBandeja195 .hb-sources label>i{font-size:22px;flex-shrink:0}
#hdBandeja195 .hb-sources label>input{flex-shrink:0}
@media(max-width:650px){#hdBandeja195 .hb-sources label{min-height:58px;font-size:15px;padding:8px 5px;gap:5px}#hdBandeja195 .hb-sources label>i{font-size:18px}}
`;document.head.append(css);
const q=s=>modal.querySelector(s),size=25;let data=[],summaryRows=[],indicator='',termIndicator='',filtered=[],source='',authorized=[],owner='',generation=0,page=0,busy=false,consulting=false,consultingRow=null,observer=null,applied={},catalogs={},dateLabel='',queried=false,operation=null;
const configs={
 'Documentos':{date:'Fecha de ingreso',fields:[['origin','Origen'],['owner','Responsable'],['state','Estado actual'],['condition','Condición de vencimiento']],cols:[['assigned','Fecha'],['title','N.º documento'],['description','Asunto'],['origin','Origen'],['owner','Responsable'],['state','Estado'],['due','Fecha de vencimiento'],['days','Días faltantes']],file:'Documentos'},
 'Inspecciones OM5':{date:'Fecha de derivación',fields:[['unit','Unidad empresarial'],['mode','Modalidad'],['owner','Técnico responsable'],['state','Estado de inspección'],['condition','Condición de plazo']],cols:[['assigned','Fecha de derivación'],['title','Sector'],['unit','UUEE'],['mode','Modalidad'],['owner','Técnico responsable'],['due','Fecha máxima'],['present','Fecha de presentación'],['state','Estado'],['days','Días restantes'],['condition','Condición de plazo']],file:'Inspecciones_OM5'}
};
const cfg=()=>configs[source]||configs.Documentos,fields=()=>cfg().fields.map(x=>x[0]);
// REV261. Solo las tarjetas de OM5 se limitan a las cuatro condiciones de plazo.
const plazosVisibles=['Pendiente dentro de plazo','Pendiente fuera de plazo','Atendido dentro de plazo','Atendido fuera de plazo'];
const terms=[...plazosVisibles,'Sin plazo','Anulado'];
const states=['Asignado','En proceso','Subsanación documental','Observado','Por revisar','Conforme','Anulado'];
const docStates=['Pendiente','Pendiente (DCA)','Atendido'];
const unique=a=>[...new Set(a.filter(Boolean))];
const metrics=()=>['',...unique(source==='Documentos'?[...docStates,...(catalogs.state||[]),...data.map(r=>r.bucket)]:[...terms,...data.map(r=>r.condition)])];
const color=s=>source==='Inspecciones OM5'&&/fuera de plazo/i.test(s)?'#bd3030':/atendido|conforme|concluido|registrado|presentada dentro/i.test(s)?'#23784a':/vencid|observado|fuera del plazo|^pendiente$/i.test(s)?'#bd3030':/pendiente|próxima|revisión de expediente|subsanación/i.test(s)?'#95671b':/vence hoy/i.test(s)?'#d97706':/por revisar|montaje/i.test(s)?'#7651a0':/anulado|sin plazo|sin derivar/i.test(s)?'#64748b':'#1555a8';
const fmt=s=>s?s.split('-').reverse().join('/'):'—';
const dateKeys=['assigned','due','present'];const cols=()=>cfg().cols.map(([k,t])=>[k,k==='assigned'?(dateLabel||cfg().date):t]);
function disconnect(){if(observer)observer.disconnect();observer=null;consulting=false;consultingRow=null;}
function close(){generation++;finish();disconnect();modal.hidden=true;owner='';data=[];summaryRows=[];catalogs={};queried=false;q('[data-dynamic]').replaceChildren();indicator='';termIndicator='';filtered=[];busy=false;page=0;source='';authorized=[];applied={};q('[data-rows]').replaceChildren();q('[data-kpi]').replaceChildren();}
// La bandeja solo conserva listas de opciones en memoria, aisladas por sesión y fuente.
const lists=new Map(),names=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
let listSession='',listRole='';
const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
const keyOf=v=>clean(v).toLocaleLowerCase('es');
const asText=v=>keyOf(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const values=(arr,field)=>Array.isArray(arr)?arr.map(v=>clean(v&&typeof v==='object'?v[field]??v[1]:v)).filter(Boolean):[];
function checkSession(){
 const t=token(),role=t&&typeof currentUser!=='undefined'&&currentUser?currentUser.tipo:'';
 if(listSession!==t||listRole!==role){
  lists.clear();listSession=t;listRole=role;
  if(owner)close();
 }
}
function docLists(c){
 return {origin:values(c.Origenes,'Tipo_Origen'),state:values(c.Estados,'Nombre_Estado'),
  owner:['Administrador','Administrador Total','Administrador documentos','Asistente','Asistente Documentos','Asistente Documentos/OM5/UIA'].includes(currentUser.tipo)
    ?values(c.Personal,'Nombre_Completo'):[clean(currentUser.nombre||currentUser.usuario)]};
}
function localDocs(){
 if(typeof appData==='undefined'||!appData)return null;
 const valid=(typeof hdDocCatalogosToken_!=='undefined'&&hdDocCatalogosToken_===owner)||
  (typeof hdDatosSesionToken_!=='undefined'&&hdDatosSesionToken_===owner);
 return valid&&[appData.Origenes,appData.Personal,appData.Estados].every(a=>Array.isArray(a)&&a.length)?docLists(appData):null;
}
function useLists(){
 const chosen=source,t=owner;
 let entry=lists.get(chosen);
 if(entry&&entry.until<Date.now()&&!entry.pending.size){lists.delete(chosen);entry=null;}
 if(!entry){
  entry={opts:{},pending:new Set(),failed:new Set(),until:Date.now()+120000};
  lists.set(chosen,entry);
 }
 const valid=()=>lists.get(chosen)===entry&&listSession===t&&t===token()&&
  typeof currentUser!=='undefined'&&currentUser&&listRole===currentUser.tipo;
 function repaint(keys){
  if(!valid()||owner!==t||source!==chosen||busy||modal.hidden||consulting)return;
  if(!queried||chosen==='Inspecciones OM5')options(keys);
 }
 function request(keys,job){
  if(keys.every(k=>entry.opts[k])||keys.some(k=>entry.pending.has(k)))return;
  for(const k of keys){entry.pending.add(k);entry.failed.delete(k);}
  (async()=>{
   try{
    const result=await job();
    if(!valid())return;
    for(const k of keys)if(!entry.opts[k])entry.opts[k]=result[k];
   }catch(_){
    if(valid())for(const k of keys)if(!entry.opts[k])entry.failed.add(k);
   }finally{
    for(const k of keys)entry.pending.delete(k);
    repaint(keys);
   }
  })();
 }
 if(source==='Documentos'){
  if(!entry.opts.origin&&!entry.pending.size){
   const local=localDocs();
   if(local)Object.assign(entry.opts,local);
  }
  request(['origin','state','owner'],async()=>{
   const job=typeof hdDocCatalogosJob_!=='undefined'?hdDocCatalogosJob_:null;
   if(job&&job.token===t){
    await job.promise;
    if(!valid())return {};
    const available=localDocs();if(available)return available;
   }
   const r=await window.postGateway({action:'hdDocCatalogs'},25000);
   if(!valid())return {};
   if(!r?.Catalogos||!['Origenes','Personal','Estados'].every(k=>Array.isArray(r.Catalogos[k])))throw Error();
   return docLists(r.Catalogos);
  });
 }else{
  // Menú y personal, sin pedir asignaciones, expedientes, fichas ni adjuntos.
  const menu=window.Ampliaciones?.getData?.('OM5')?.catalogos;
  const toMenu=c=>({unit:values(c.J,'valor'),mode:values(c.A,'valor')});
  if(!entry.opts.unit&&menu?.A?.length&&menu?.J?.length)Object.assign(entry.opts,toMenu(menu));
  request(['unit','mode'],async()=>{
   const r=await window.postGateway({action:'amplMetaRead',modulo:'OM5'},25000);
   if(!Array.isArray(r?.catalogos?.A)||!Array.isArray(r?.catalogos?.J))throw Error();
   return toMenu(r.catalogos);
  });
  if(!window.HDInspecciones?.supervisor?.())entry.opts.owner=[clean(currentUser.nombre||currentUser.usuario)];
  request(['owner'],async()=>{
   const r=await window.postGateway({action:'amplInspReadBasic'},25000);
   if(!r?.success||!r.supervisor||!Array.isArray(r.personal))throw Error();
   return {owner:values(r.personal,'nombre')};
  });
 }
}
function options(only){
 const entry=lists.get(source),doc=source==='Documentos';
 const preset={condition:doc?['Dentro del plazo','Vence hoy','Vencidos','Sin plazo','No aplica']:terms,state:doc?docStates:states};
 const keys=only||fields(),choices={};
 function add(k,v){
  const value=clean(v);if(!value)return;
  const id=keyOf(value);
  if(!choices[k].has(id))choices[k].set(id,value);
 }
 for(const k of keys){
  choices[k]=new Map();
  for(const v of preset[k]||[])add(k,v);
  for(const v of catalogs[k]||entry?.opts[k]||[])add(k,v);
 }
 for(const row of data)for(const k of keys)add(k,row[k]);
 for(const k of keys){
  const s=q('[data-'+k+']'),v=s.value;
  // Una respuesta tardía o un valor histórico no debe quitar el filtro seleccionado.
  if(v)choices[k].set(keyOf(v),v);
  const items=[...choices[k].values()];
  if(!preset[k])items.sort(names.compare);
  const loading=!queried&&!items.length&&entry?.pending.has(k);
  const failed=!queried&&!items.length&&entry?.failed.has(k);
  const label=loading?'Cargando opciones…':failed?'Todos / Todas · Sin lista':'Todos / Todas';
  s.setAttribute('aria-busy',String(!!loading));
  s.title=loading?'Cargando solo la lista de opciones':failed?'Selecciona Reintentar o pulsa Consultar':'';
  const fragment=document.createDocumentFragment();
  fragment.append(new Option(label,''));
  for(const text of items)fragment.append(new Option(text,text));
  if(failed){const retry=new Option('Reintentar carga de opciones','');retry.dataset.retry='1';fragment.append(retry);}
  s.replaceChildren(fragment);
  s.value=v;
 }
}


function guard(){checkSession();const ok=sources().length>0;launch.hidden=!ok;if(owner&&(!ok||owner!==token()))close();}setInterval(guard,700);guard();
function resetQuery(){
 queried=false;data=[];summaryRows=[];filtered=[];page=0;catalogs={};dateLabel='';
 q('details').open=true;
 useLists();buildFilters();clearFilters();
 q('[data-msg]').textContent='';q('[data-warning]').textContent='';
 render();
 q('main').scrollTop=0;
 q('.hb-scroll').scrollTop=q('.hb-scroll').scrollLeft=0;
}
q('[data-dynamic]').addEventListener('change',e=>{
 const s=e.target;
 if(!busy&&!consulting&&s.selectedOptions?.[0]?.dataset.retry&&owner&&owner===token()){
  s.selectedIndex=0;useLists();options();
 }
});
function sourceControls(){const c=q('[data-sources]');c.replaceChildren();for(const m of authorized){const label=el('label'),input=el('input');input.type='radio';input.name='hb195-source';input.value=m;input.checked=source===m;input.disabled=busy||consulting;input.onchange=()=>{if(!busy&&!consulting&&input.checked&&source!==m){source=m;resetQuery();}};const icon=el('i');icon.className='fa-solid fa-'+({'Documentos':'file-lines','Ampliaciones OM5':'tower-broadcast','Inspecciones OM5':'clipboard-check'}[m]);label.append(input,icon,el('span',m));c.append(label);}}
function buildFilters(){const host=q('[data-dynamic]');host.replaceChildren();for(const [k,t] of cfg().fields){const l=el('label',t),s=el('select');s.dataset[k]='';l.append(s);host.append(l);}q('[data-period]').textContent='Periodo de consulta: '+(dateLabel||cfg().date);options();}

function clearFilters(){for(const k of [...fields(),'from','to','query']){const x=q('[data-'+k+']');if(x)x.value='';}applied={};indicator='';termIndicator='';}
function capture(){return Object.fromEntries([...fields(),'from','to','query'].map(k=>[k,q('[data-'+k+']').value]));}
const searchIndex=new WeakMap();
function searchable(row){
 if(!searchIndex.has(row))searchIndex.set(row,asText(Object.values(row).join(' ')));
 return searchIndex.get(row);
}
function filter(f){
 const term=asText(f.query),pairs=fields().filter(k=>f[k]).map(k=>[k,keyOf(f[k])]);
 return data.filter(r=>(!f.from||(r.assigned&&r.assigned>=f.from))&&
  (!f.to||(r.assigned&&r.assigned<=f.to))&&pairs.every(([k,v])=>keyOf(r[k])===v)&&
  (!term||searchable(r).includes(term)));
}
function apply(){const f=capture();if(f.from&&f.to&&f.from>f.to){q('[data-msg]').textContent='La fecha de fin no puede ser anterior a la fecha de inicio.';return false;}applied=f;indicator='';termIndicator='';summaryRows=filter(f);updateRows();q('[data-msg]').textContent='';return true;}
function updateRows(){q('.hb-scroll').scrollTop=0;filtered=summaryRows.filter(r=>(!indicator||r.bucket===indicator)&&(!termIndicator||r.condition===termIndicator));page=0;render();}
function counts(rows,key){
 const map=new Map();
 for(const row of rows)map.set(row[key],(map.get(row[key])||0)+1);
 return map;
}
function cardset(host,keys,key,selected,callback){const totals=counts(summaryRows,key);host.replaceChildren();host.style.removeProperty('grid-template-columns');host.dataset.kind=key;for(const label of keys){const b=el('button');b.type='button';b.style.setProperty('--hb-color',color(label));b.style.setProperty('--hb-bg',({'#1555a8':'#e8eff9','#23784a':'#e5f4ea','#bd3030':'#fceaea','#95671b':'#fff5e0','#d97706':'#fff0df','#64748b':'#eff2f6'}[color(label)]||'#f0f5fb'));const top=el('div');top.className='hb-kpi-top';const i=el('i');i.className='fa-solid fa-'+(!label?'layer-group':key==='condition'?'calendar-check':'clipboard-check');top.append(i,el('b',label?(totals.get(label)||0):summaryRows.length));b.append(top,el('span',label||'Total'));b.setAttribute('aria-pressed',String(selected===label));b.disabled=busy||consulting;b.onclick=()=>{callback(label);updateRows();};host.append(b);}}
function styleTable(){const table=q('.hb-scroll table'),doc=source==='Documentos';table.dataset.layout=doc?'doc':'insp';const widths=doc?[55,120,155,220,145,165,130,125,105,85]:[55,120,95,125,115,190,115,135,115,105,165,85];let group=table.querySelector('colgroup');if(!group){group=el('colgroup');table.prepend(group);}group.replaceChildren(...widths.map(w=>{const c=el('col');c.style.width=w+'px';return c;}));}
function render(){const doc=source==='Documentos',columns=cols();styleTable();q('[data-summary-label]').textContent=doc?'03 · Resumen de Documentos':'03 · Control de plazos';cardset(q('[data-kpi]'),doc?metrics():['',...plazosVisibles],doc?'bucket':'condition',doc?indicator:termIndicator,v=>{if(doc)indicator=v;else termIndicator=v;});q('[data-heading]').textContent=source==='Documentos'?'04 · Detalle de documentos asignados':'04 · Detalle de inspecciones asignadas';q('[data-head]').replaceChildren(...['Ítem',...columns.map(x=>x[1]),'Consultar'].map(x=>el('th',x)));const tbody=q('[data-rows]');tbody.replaceChildren();filtered.slice(page*size,(page+1)*size).forEach((r,i)=>{const tr=el('tr');const item=el('td',page*size+i+1);item.className='hb-center';tr.append(item);for(const [k] of columns){const val=r[k],td=el('td');if(['assigned','due','present','days','state','condition','mode'].includes(k))td.classList.add('hb-center');if(dateKeys.includes(k))td.classList.add('hb-date');if(k==='inspection'&&r.canInspect){const b=el('button',val||'Consultar');b.type='button';b.disabled=busy||consulting;b.style.color=color(val);b.onclick=()=>openRecord({...r,module:'Inspecciones OM5'});td.append(b);}else{td.textContent=dateKeys.includes(k)?fmt(val):k==='days'?val==null?'—':val>0?'+'+val:String(val):val||'—';if(k==='days'){td.style.color=val==null?'#64748b':val>0?'#23784a':val<0?'#bd3030':'#d97706';td.style.fontWeight='bold';}else if(['state','review','inspection','mount','clients','condition','registration'].includes(k)){td.style.color=color(val||'');td.style.fontWeight='bold';}if(k==='state'){const label=el('span',td.textContent);label.className='hb-state';const tone=color(val||'');label.style.background=({'#23784a':'#e5f4ea','#bd3030':'#fceaea','#95671b':'#fff5e0','#7651a0':'#f0eafa','#64748b':'#eff2f6'}[tone]||'#e8eff9');td.replaceChildren(label);}}tr.append(td);}const act=el('td'),b=el('button');act.className='hb-center';b.type='button';const processing=consulting&&consultingRow===r;b.innerHTML=processing?'<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i><span style="display:block;font-size:9px;white-space:nowrap">Procesando...</span>':'<i class="fa-solid fa-eye" aria-hidden="true"></i>';b.title=processing?'Procesando...':'Consultar';b.setAttribute('aria-label',processing?'Procesando... '+r.title:'Consultar '+r.title);if(processing){b.setAttribute('aria-busy','true');b.style.opacity='1';b.style.background='#1555a8';b.style.color='#fff';}b.disabled=busy||consulting;b.onclick=()=>openRecord(r);act.append(b);tr.append(act);tbody.append(tr);});if(!filtered.length){const tr=el('tr'),td=el('td',!queried?'Pulsa Consultar para cargar las actividades.':'No existen actividades para los filtros seleccionados.');td.colSpan=columns.length+2;td.className='hb-empty';tr.append(td);tbody.append(tr);}q('[data-count]').textContent=source+' · '+(indicator||'Total')+(termIndicator?' · '+termIndicator:'')+' · '+filtered.length+' registros';q('[data-page]').textContent=filtered.length?'Mostrando '+(page*size+1)+'–'+Math.min((page+1)*size,filtered.length)+' de '+filtered.length:'0 registros';q('[data-prev]').disabled=busy||page===0;q('[data-next]').disabled=busy||(page+1)*size>=filtered.length;q('[data-export]').disabled=busy||consulting||!filtered.length;q('[data-refresh]').disabled=busy||consulting||!queried;q('[data-search]').disabled=busy||consulting;q('[data-clear]').disabled=busy||consulting;sourceControls();}
// El estado de la operación pertenece solo a esta ventana y a la fuente activa.
function begin(key){
 const button=q('[data-'+key+']');
 const controls=[...modal.querySelectorAll('main button:enabled,main input:enabled,main select:enabled')];
 operation={button,html:button.innerHTML,controls,session:token(),id:++generation,source};
 busy=true;
 for(const control of controls)control.disabled=true;
 button.setAttribute('aria-busy','true');
 button.innerHTML='<span class="hb-spinner" aria-hidden="true"></span>Procesando...';
 q('[data-msg]').textContent='';
 return operation;
}
function active(op){
 return operation===op&&op.id===generation&&op.session===owner&&owner===token()&&op.source===source&&!modal.hidden;
}
function finish(){
 if(!operation)return;
 const {button,html,controls}=operation;
 operation=null;busy=false;
 button.innerHTML=html;
 button.removeAttribute('aria-busy');
 for(const control of controls)control.disabled=false;
}
// Permitir que el navegador pinte el indicador antes de procesar datos locales.
function paint(){
 return new Promise(resolve=>{
  if(document.hidden||typeof requestAnimationFrame!=='function'){setTimeout(resolve,0);return;}
  const fallback=setTimeout(resolve,50);
  requestAnimationFrame(()=>{clearTimeout(fallback);setTimeout(resolve,0);});
 });
}
async function load(action,event){
 if(!event?.isTrusted||!['search','refresh'].includes(action)||modal.hidden||busy||consulting||!owner||owner!==token())return;
 if(action==='refresh'&&!queried)return;
 const f=capture();
 if(f.from&&f.to&&f.from>f.to){q('[data-msg]').textContent='La fecha de fin no puede ser anterior a la fecha de inicio.';return;}
 const op=begin(action);
 let ready=false;
 try{
  // Una lectura por fuente. Actualizar renueva la instantánea de esta ventana.
  if(action==='search'&&queried){
   await paint();
   if(!active(op))return;
  }else{
   const r=await window.postGateway({action:'hdBandeja195Read',source:op.source},120000);
   if(!active(op))return;
   if(!r?.success||r.revision!=='REV199'||!Array.isArray(r.rows))
    throw Error(r?.message||'No fue posible consultar las actividades.');
   const permitted=sources();
   authorized=(r.sources||[]).filter(x=>permitted.includes(x));
   if(!authorized.includes(source))throw Error('La sesión ya no tiene acceso a esta fuente.');
   data=r.rows.filter(x=>x.module===source&&String(x.owner||'').trim())
    .sort((a,b)=>(b.assigned||'').localeCompare(a.assigned||'')||String(a.title||'').localeCompare(String(b.title||''),'es'));
   // Solo para inspecciones. Los días y la atención ya se calcularon en el servidor.
   if(source==='Inspecciones OM5')for(const row of data){
    if(row.condition==='Dentro de plazo')row.condition=terms[0];
    else if(row.condition==='Fuera de plazo')row.condition=terms[1];
   }
   catalogs=r.catalogs||{};
   dateLabel=r.dateLabel||cfg().date;
   q('[data-period]').textContent='Periodo de consulta: '+dateLabel;
   queried=true;
   const entry=lists.get(source);
   // Al actualizar, el catálogo de la propia consulta tiene prioridad.
   if(entry&&source==='Documentos'){
    for(const k of ['owner','origin','state'])if(Array.isArray(catalogs[k])){
     entry.opts[k]=catalogs[k].slice();entry.failed.delete(k);
    }
   }
   options();
   q('[data-warning]').textContent=(r.warnings||[]).filter(w=>w!=='La base actual registra Fecha de ingreso, no Fecha de emisión. El filtro utiliza la fecha de ingreso.').join('\n');
  }
  ready=true;
 }catch(e){
  if(active(op)){
   if(queried){authorized=sources();resetQuery();}
   q('[data-msg]').textContent=e.message||'No se pudo consultar la bandeja.';
  }
 }finally{
  if(operation===op){
   if(!active(op))close();
   else{finish();if(ready)apply();else{options();render();}}
  }
 }
}
function targetVisible(module){const id=module==='Documentos'?'visorAdjuntosModal':module==='Ampliaciones OM5'?'amplModal':'hdi145Consult',x=document.getElementById(id);return !!x&&!x.hidden&&!x.classList.contains('hidden')&&getComputedStyle(x).display!=='none';}
async function openRecord(r){if(consulting||busy||owner!==token())return;const t=token(),g=generation,scroll=modal.querySelector('main').scrollTop,tableScroll=q('.hb-scroll').scrollTop;consulting=true;consultingRow=r;render();try{await window.hdNotif191OpenRecord_(r);if(t!==token()||g!==generation)return;if(!targetVisible(r.module))throw Error('No se pudo abrir la consulta.');modal.hidden=true;const restore=()=>{if(t!==token()||g!==generation){disconnect();return;}if(!targetVisible(r.module)){disconnect();modal.hidden=false;render();modal.querySelector('main').scrollTop=scroll;q('.hb-scroll').scrollTop=tableScroll;}};observer=new MutationObserver(restore);observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','style']});restore();}catch(e){if(t===token()&&g===generation){disconnect();modal.hidden=false;render();q('[data-msg]').textContent=e.message||'No se pudo abrir la consulta.';}}}
launch.onclick=()=>{checkSession();if(!sources().length||owner)return;owner=token();q('[data-session]').textContent=hdExcelUsuario_()+' · '+new Date().toLocaleDateString('es-PE',{timeZone:'America/Lima'});authorized=sources();source=authorized[0];if(typeof hdCloseMenu==='function')hdCloseMenu();modal.hidden=false;resetQuery();};q('[data-close]').onclick=close;q('[data-search]').onclick=event=>load('search',event);q('[data-refresh]').onclick=event=>{if(queried)load('refresh',event);};q('[data-clear]').onclick=()=>{clearFilters();if(queried)apply();else render();};q('[data-prev]').onclick=()=>{if(page){page--;render();}};q('[data-next]').onclick=()=>{if((page+1)*size<filtered.length){page++;render();}};
q('[data-export]').onclick=async()=>{
 if(busy||consulting||modal.hidden||!queried||!filtered.length||!owner||owner!==token())return;
 const op=begin('export');
 try{
  await paint();
  if(!active(op))return;
  const snapshot=filtered,columns=cols(),totals=counts(snapshot,source==='Documentos'?'bucket':'condition');
  if(!window.XLSX||!window.JSZip)throw Error('No fue posible generar el archivo Excel. Intente nuevamente.');const book=XLSX.utils.book_new(),specs=[[source==='Documentos'?'Resumen':'Control de plazos',[source==='Documentos'?'Estado':'Condición','Cantidad'],metrics().map(x=>[x||'Total',x?(totals.get(x)||0):snapshot.length])],['Detalle',['Ítem',...columns.map(x=>x[1])],snapshot.map((r,i)=>[i+1,...columns.map(([k])=>dateKeys.includes(k)?(r[k]||''):r[k]??'')])]];for(const [name,heads,rows] of specs){const widths=hdExcelAnchos_(heads,rows),ws=XLSX.utils.aoa_to_sheet([['HIDRANDINA S.A. — '+name+' / Mi bandeja de trabajo'],[],heads,...rows,[],['Usuario: '+hdExcelUsuario_()],['Generado: '+hdExcelFecha_()],['Fuente: '+source]]);ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:heads.length-1}}];ws['!cols']=widths.map(w=>({wch:w}));ws['!rows']=[{hpt:34},{hpt:10},{hpt:40},...rows.map(r=>({hpt:hdExcelAlto_(r,widths)}))];ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:2,c:0},e:{r:rows.length+2,c:heads.length-1}})};XLSX.utils.book_append_sheet(book,ws,name);}const zip=await JSZip.loadAsync(XLSX.write(book,{bookType:'xlsx',type:'array'}));let styles=hdExcelStylesXml_().replace('<fills count="3">','<fills count="4">').replace('</fills>','<fill><patternFill patternType="solid"><fgColor rgb="FFEDF3FA"/><bgColor indexed="64"/></patternFill></fill></fills>').replace('<cellXfs count="5">','<cellXfs count="6">').replace('</cellXfs>','<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs>');zip.file('xl/styles.xml',styles);for(let i=0;i<specs.length;i++){const path='xl/worksheets/sheet'+(i+1)+'.xml',n=specs[i][2].length;let xml=await zip.file(path).async('string');xml=xml.replace(/<c\b([^>]*?)>/g,(tag,a)=>{const m=/\br="[A-Z]+(\d+)"/.exec(a);if(!m)return tag;const r=+m[1],style=r===1?1:r===3?3:r>=4&&r<=n+3?(r%2?5:4):2;return '<c'+a.replace(/\s+s="[^"]*"/g,'')+' s="'+style+'">';});const view='<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/></sheetView></sheetViews>';xml=/<sheetViews\b/.test(xml)?xml.replace(/<sheetViews\b[^>]*>[\s\S]*?<\/sheetViews>/,view):xml.replace(/<sheetFormatPr\b/,view+'<sheetFormatPr');zip.file(path,xml);}const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});if(!active(op))return;const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='Bandeja_'+cfg().file+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){
  if(active(op))q('[data-msg]').textContent=e.message||'No se pudo exportar a Excel.';
 }finally{
  if(operation===op){if(active(op))finish();else close();}
 }
};
})();
