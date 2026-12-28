/* DUKE · Reportes gerenciales. Lectura bajo demanda, sin modificar los registros ni la sesión. */
(() => {
'use strict';
const root = document.getElementById('hdNumMount');
if (!root) return;
const $ = id => document.getElementById(id);
const text = v => String(v ?? '').trim();
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = v => text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const missing='Sin registro', NA='—', collator=new Intl.Collator('es-PE',{numeric:true,sensitivity:'base'});
const pretty = n => n.toLocaleString('es-PE',{maximumFractionDigits:1});
const labels = {
 Documentos:'Gestión de Documentos', OM5:'Ampliaciones OM5', UIA:'Ampliaciones UIA'
};
const backup={
 Documentos:'N.º de documento|Origen / Tipo|Asunto|Fecha de ingreso|Fecha de vencimiento|Días transcurridos|Días de exceso|Responsable|Estado|Observaciones',
 OM5:'Ítem|Solicitante|Nombre del sector|Solicitudes|Fechas de solicitudes|Resoluciones|Fechas de resoluciones|Suministro|Tipo de suministro|Iniciativa de obra|Dirección de notificación|UUEE|Departamento|Provincia|Distrito|Alimentador|Clientes a captar|Observaciones del expediente|Memorandos del expediente|Estado del expediente|Observaciones de inspección|Memorandos de inspección|Redes MT (m)|Postes MT|SED|Postes BT|Redes BT (m)|Memorando de respuesta GC|Estado de campo|Memorando individual a GT|Memorando masivo a GT|Modalidad|Fecha programada UMD|Tipo de OM|N.º de OM|Fecha de ejecución UMD|Estado UMD|Clientes captados|Observaciones de captación|Estado de gestión del cliente|Fechas de memorandos del expediente|Fechas de memorandos de inspección|Fecha de respuesta GC|Fecha de memorando individual a GT|Fecha de memorando masivo a GT',
 UIA:'Ítem|Nombre|Dirección|Solicitudes|Fechas de solicitudes|Departamento|Provincia|Distrito|SED de referencia|N.º de clientes|Memorandos GC|Tipo de OM|N.º de OM|Fecha de ejecución UMD|Estado actual|Clientes captados|Estado de captación|Observación de captación'
};
const docFields=['Numero_Documento','Origen_Tipo','Asunto','Fecha_Ingreso','Fecha_Vencimiento','Dias_Trancurridos','Dias_Exceso','Responsable','Estado','Observaciones'];
const geo={dep:'Departamento',prov:'Provincia',dist:'Distrito'};
const docTerms=['Vencido','Vence hoy','Próximos 7 días','Más de 7 días','Sin fecha límite','Atendido'];
const files=['Sustento y respuesta','Solo sustento','Solo respuesta','Sin archivos'];
const work=['Sin OM','OM sin fecha','Con fecha UMD'];
const std=['Pendiente','En proceso','Terminado'];
const config={
 Documentos:{
  title:'Resumen gerencial de gestión documental',period:'ingreso',filters:{owner:'Responsable',origin:'Origen / Tipo'},
  group:{owner:'Responsable',origin:'Origen / Tipo',month:'Mes de ingreso',status:'Estado',term:'Situación de plazo'},
  names:['Estado del documento','Situación de plazo','Archivos adjuntos'],
  options:[['Pendiente','En proceso','Atendido'],docTerms,files],
  example:'Vencidos sin respuesta adjunta',preset:[[],[docTerms[0]],[files[1],files[3]]],
  jump:{0:'Identificación',3:'Fechas y plazos',7:'Responsable y estado',9:'Observaciones'},
  note:'El plazo corresponde a documentos abiertos. Los próximos 7 días empiezan mañana. Un documento puede tener sustento y respuesta.'
 },
 OM5:{
  title:'Resumen gerencial de ampliaciones OM5',period:'solicitud',filters:{mode:'Modalidad',...geo},group:{mode:'Modalidad',...geo},
  names:['Estado del expediente','Estado de campo','Estado de ejecución UMD','Estado de gestión del cliente'],
  titles:['Expediente','Campo','Ejecución UMD','Gestión del cliente'],
  options:[['Pendiente','Observado','Conforme'],['Pendiente','En proceso','Observado','Conforme'],std,std],
  example:'Listos para agrupar',preset:[['Conforme'],['Conforme'],['Pendiente'],[]],
  jump:{0:'Identificación',7:'Suministro',11:'Ubicación',17:'Revisión documental',20:'Inspección y metrados',29:'Derivación y modalidad',32:'Ejecución UMD',37:'Gestión del cliente'},
  note:'Cada expediente se cuenta una vez en cada etapa. Los campos vacíos de Meta y Captados cuentan como cero. El avance se calcula sobre la meta total. Si ambas cifras son cero, se muestra 0 %.'
 },
 UIA:{
  title:'Resumen gerencial de ampliaciones UIA',period:'solicitud',filters:{mode:'Tipo de OM',...geo},
  group:{dist:'Distrito',mode:'Tipo de OM',dep:'Departamento',prov:'Provincia',term:'Situación de OM'},
  names:['Estado actual del expediente','Situación de la orden de mantenimiento','Estado de captación de clientes'],
  titles:['Estado actual','Situación de OM','Captación'],
  options:[['Pendiente','Atendido',missing],work,['Pendiente','Atendido',missing]],
  example:'Ejecutados con captación pendiente',preset:[[],[work[2]],['Pendiente']],
  jump:{0:'Identificación',3:'Solicitudes',5:'Ubicación y SED',10:'Memorandos y OM',13:'Ejecución y captación'},
  note:'La fecha de ejecución UMD y el estado actual son datos independientes. «OM sin fecha» indica una orden sin fecha de ejecución registrada.'
 }
};
const units=m=>m==='Documentos'?'documentos':'expedientes';
const unique = a => Array.from(new Set(a)).sort(collator.compare);
const choices = (m,source) => config[m].options.map((values,i)=>{
 const extras=unique(source.map(r=>r.states[i])).filter(v=>!values.includes(v));
 return [...values,...extras];
});
function number(v){
 const s=text(v).replace(/\s/g,'').replace(',','.');
 if(!/^\d+(\.\d+)?$/.test(s))return null;
 const n=Number(s);
 return Number.isFinite(n)?n:null;
}
function day(v){
 const s=text(v),iso=s.match(/^(\d{4})-(\d\d)-(\d\d)(?:$|[T ])/),local=s.match(/^(\d\d?)\/(\d\d?)\/(\d{4})(?:$| )/);
 const d=iso?iso[0].slice(0,10):local?[local[3],local[2].padStart(2,'0'),local[1].padStart(2,'0')].join('-'):'';
 return d&&d!=='1899-12-30'&&d!=='1899-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:'';
}
const dateLabel=d=>day(d)?day(d).split('-').reverse().join('/'):
 ['0','00:00:00','1899-12-30','1899-12-31','30/12/1899','31/12/1899'].includes(text(d))?'':text(d);
const today=()=>day(new Date().toLocaleDateString('en-GB',{timeZone:'America/Lima'}));
function state(value,valid){
 const k=norm(value);
 return !k||k==='sinregistro'?missing:valid.find(x=>norm(x)===k)||text(value);
}
function lookup(row){
 const map=Object.create(null);
 for(const k of Object.keys(row))if(!/^\d+$/.test(k))map[norm(k)]=row[k];
 return (...keys)=>{for(const k of keys)if(text(map[norm(k)]))return map[norm(k)];return ''};
}
function attachments(items){
 const out=new Map();
 for(const item of items){
  const get=lookup(item),id=text(get('Numero_Documento')).toLowerCase(),t=norm(get('Tipo_Sustento'));
  if(!id)continue;
  const mask=['ingreso','sustento','sustentos'].includes(t)?1:['respuesta','atencion','descargo'].includes(t)?2:0;
  out.set(id,(out.get(id)||0)|mask);
 }
 return out;
}
function documentRow(get,att,now){
 const date=day(get('Fecha_Ingreso')),due=day(get('Fecha_Vencimiento'));
 const status=state(get('Estado'),config.Documentos.options[0]);
 const done=['atendido','atendida','terminado','terminada','concluido','concluida','finalizado','finalizada','cerrado','cerrada','resuelto','resuelta'].includes(norm(status));
 const days=(Date.parse(due)-Date.parse(now))/86400000;
 const term=docTerms[done?5:!due?4:days<0?0:days===0?1:days<=7?2:3];
 const mask=att.get(text(get('Numero_Documento')).toLowerCase())||0;
 const cells=docFields.map(k=>get(k));
 cells[3]=dateLabel(cells[3]);cells[4]=dateLabel(cells[4]);
 if(!text(cells[5]))cells[5]=get('Dias_Transcurridos');
 return {date,month:date.slice(0,7)||'Sin fecha',term,owner:text(get('Responsable'))||'Sin responsable',
  origin:text(get('Origen_Tipo'))||'Sin origen',status,done,mask,states:[status,term,files[3-mask]],cells};
}
// La sustitución de vacíos es exclusiva de la presentación y los cálculos de OM5 y UIA.
function clientNumber(m,value){
 return (m==='OM5'||m==='UIA')&&!text(value)?0:number(value);
}
function expansionRow(m,get,raw){
 const om=m==='OM5',mode=text(get(om?'Modalidad':'Tipo de OM'))||missing,options=config[m].options;
 // Mismo criterio de período de los reportes originales. Una solicitud inicial por expediente.
 let date='';
 for(let i=1;i<=(om?6:3)&&!date;i++)if(text(get('NroSolicitud'+i)))date=day(get('FechaSolicitud'+i));
 const term=om?'':day(get('FechaEjecutadoUMD'))?work[2]:text(get('Nro OM'))?work[1]:work[0];
 const states=(om?[get('EstadoExpVentas'),get('EstadoInspeccionVentas'),get('EstadoUMD'),get('EstadoCaptacionClientes')]:
 [get('Estado Actual'),term,get('Estado Captación Clientes')]).map((v,i)=>state(v,options[i]));
 return {raw,date,mode,term,states,dep:text(get('Departamento'))||missing,prov:text(get('Provincia'))||missing,dist:text(get('Distrito'))||missing,
  goal:clientNumber(m,get(om?'ClientesCaptar':'N° Clientes','NroClientes')),won:clientNumber(m,get('ClientesCaptados','Clentes Captados'))};
}
function parse(m,response){
 const doc=m==='Documentos',raw=doc?response.Registros:response.registros,headers=response.headers;
 if(!Array.isArray(raw)||(!doc&&!Array.isArray(headers)))throw Error('La consulta no devolvió el formato esperado.');
 if(doc&&!Array.isArray(response.Adjuntos))throw Error('No se recibió la lista de archivos adjuntos.');
 const att=doc?attachments(response.Adjuntos):null,now=today(),rows=[];
 for(let r of raw){
  if(!doc&&Array.isArray(r))r=Object.fromEntries(headers.map((h,i)=>[h,r[i]??'']));
  const get=lookup(r);
  const status=get(doc?'Estado':m==='OM5'?'EstadoExpVentas':'Estado Actual');
  if(['anulado','anulada'].includes(norm(status)))continue;
  rows.push(doc?documentRow(get,att,now):expansionRow(m,get,r));
 }
 return {rows,headers,now,options:choices(m,rows)};
}
const sum=(rs,key)=>rs.some(r=>r[key]===null)?null:rs.reduce((v,r)=>v+r[key],0);
function clientStats(rs){
 const goal=sum(rs,'goal'),won=sum(rs,'won');
 const complete=goal!==null&&won!==null;
 return {goal,won,left:complete?Math.max(0,goal-won):null,rate:complete&&goal?won/goal:null};
}
function summary(m,list,options,group){
 const cfg=config[m],doc=m==='Documentos',groups=new Map(),blocks=[];
 for(const r of list){const k=r[group];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 const block=(name,columns)=>blocks.push({name,columns});
 if(doc){
  block('Atención documental',['Atendidos','Abiertos','% atención']);
  block('Plazo de los abiertos',['Vencidos','Vencen hoy','Próximos 7 días','Más de 7 días','Sin fecha']);
  block('Archivos adjuntos',['Con sustento','Con respuesta','Sin archivos']);
 }else{
  cfg.titles.forEach((name,i)=>block(name,options[i]));
  block('Clientes',[m==='OM5'?'Meta':'Previstos','Captados','Faltan','Avance']);
 }
 const columns=[cfg.group[group],doc?'Total':'Expedientes',...blocks.flatMap(b=>b.columns.map(k=>b.name+' · '+k))];
 function line(title,rs,total){
  const cells=[];
  function value(v,records,tone='',percent=false){cells.push({v,records,tone,percent})}
  function count(filter,tone){const part=rs.filter(filter);value(part.length,part,tone);return part.length}
  value(rs.length,rs,'total');
  if(doc){
   const n=count(r=>r.done,'good');count(r=>!r.done);value(n/rs.length,rs,'',true);
   docTerms.slice(0,5).forEach((t,i)=>count(r=>r.term===t,i<2?'bad':''));
   count(r=>r.mask&1);count(r=>r.mask&2);count(r=>!r.mask);
  }else{
   options.forEach((opts,i)=>opts.forEach(s=>count(r=>r.states[i]===s,['Atendido','Terminado','Conforme'].includes(s)?'good':['Vencido','Observado'].includes(s)?'bad':'')));
   const {goal,won,left,rate}=clientStats(rs);
   value(goal,rs);value(won,won===null?rs:rs.filter(r=>r.won>0),'good');
   value(left,left===null?rs:rs.filter(r=>r.goal>r.won));value(goal===0&&won===0?0:rate,rs,'',true);
  }
  return {title,cells,total};
 }
 const order=group==='term'?cfg.options[1]:null;
 const lines=Array.from(groups).sort(([a],[b])=>order?order.indexOf(a)-order.indexOf(b):collator.compare(a,b)).map(([k,v])=>line(k,v,false));
 if(list.length)lines.push(line('Total',list,true));
 return {blocks,columns,lines};
}
function detailRows(m,headers,records){
 if(m==='Documentos')return records.map(r=>r.cells);
 const converter=window['HDReporte'+m];
 if(!converter||converter.headers.length!==backup[m].split('|').length)throw Error('Verifica la versión de ampliaciones-ui.js para el detalle de '+m+'.');
 const numeric=m==='OM5'?[16,22,23,24,25,26,37]:[9,15];
 const result=converter.convert({headers,registros:records.map(r=>r.raw)});
 return result.map((row,i)=>converter.headers.map((key,j)=>{
  if(!j)return i+1;
  const v=row[key]??'';
  if(m==='OM5'&&(j===16||j===37))return clientNumber(m,v)??v;
  if(m==='UIA'&&(j===9||j===15))return (j===9?records[i].goal:records[i].won)??v;
  if(numeric.includes(j))return number(v)??v;
  return /^fecha/i.test(key)?String(v).split('\n').map(dateLabel).join('\n'):v;
 }));
}

// El estado vive únicamente durante la consulta del módulo autenticado.
let page=null;
const allowed=()=>Object.keys(labels).filter(m=>window.hidraSessionToken&&hdPuedeModulo_(m)
 &&window.HDMenu214?.canTab('reportes')&&window.HDMenu214.canTab(m.toLowerCase()));
const active=p=>!!p&&p===page&&p.token===window.hidraSessionToken&&allowed().includes(p.m);
function clearOutput(){page=null;root.innerHTML='';root.removeAttribute('aria-busy')}
function sync(){
 if(!page)return;
 const keys=allowed();
 if(!active(page)||page.allowed!==keys.join()){
  clearOutput();
  if(keys.length&&!$('tab-reportes').classList.contains('hidden'))open();
 }
}
const entries=(obj,selected)=>Object.entries(obj).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===selected?' selected':'')+'>'+esc(v)+'</option>').join('');
const icon=id=>'<i class="fa-solid fa-'+id+'" aria-hidden="true"></i>';
const btn=(action,ico,label,style='')=>'<button type="button" data-rg="'+action+'" class="rg-btn '+style+'">'+icon(ico)+esc(label)+'</button>';
function message(msg,err=false,id='rgNotice'){
 const e=$(id);if(!e)return;
 e.classList.toggle('rg-error',err);e.textContent=msg;
}
function open(preferred){
 const modules=allowed(),m=modules.includes(preferred)?preferred:modules.includes(page?.m)?page.m:modules[0];
 if(active(page)&&m===page.m&&modules.join()===page.allowed)return;
 clearOutput();
 if(!m){root.textContent='Tu perfil no tiene acceso a las fuentes de este reporte.';return}
 const cfg=config[m],doc=m==='Documentos';
 page={m,cfg,allowed:modules.join(),token:window.hidraSessionToken,data:null,busy:false,group:Object.keys(cfg.group)[0]};
 root.innerHTML='<div class="rg-panel"><div class="rg-banner"><div><div class="rg-cap">'+icon('table-list')+'Reportes gerenciales</div>'+
  '<h2>'+cfg.title+'</h2></div><label>Módulo<select id="hdNumMod">'+entries(Object.fromEntries(modules.map(k=>[k,labels[k]])),m)+'</select></label></div>'+
  '<form id="rgFilters"><div class="rg-row"><h3>Filtros de consulta</h3><div id="rgLoad">'+btn('load','rotate','Cargar opciones')+'</div></div>'+
  '<div class="rg-grid rg-'+m+'"><label>Fecha inicial de '+cfg.period+'<input type="date" id="rgStart"></label>'+
  '<label>Fecha final de '+cfg.period+'<input type="date" id="rgEnd"></label>'+
  Object.entries(cfg.filters).map(([k,v])=>'<label>'+v+'<select id="rg_'+k+'"></select></label>').join('')+'</div>'+
  '<div id="rgHint" class="rg-muted"></div><div class="rg-row"><h3>'+(doc?'Estado, plazos y archivos':'Estados por etapa')+
  '</h3>'+btn('preset','filter',cfg.example,'rg-link')+'</div>'+
  '<div class="rg-muted">Puedes marcar varias opciones por grupo. Se aplicarán todos los grupos seleccionados.</div>'+
  '<div id="rgStates" class="rg-grid rg-checks"></div><div class="rg-row rg-actions">'+
  '<span id="rgNotice" role="status" class="rg-muted"></span><div class="rg-tools">'+btn('clean','eraser','Limpiar')+
  '<button type="submit" class="rg-btn rg-primary" data-rg="search">'+icon('magnifying-glass')+'Consultar</button></div></div></form></div>'+
  '<div id="rgSummary" class="rg-panel" hidden></div><div id="rgDetail" class="rg-panel" hidden></div>';
 $('rgFilters').addEventListener('submit',event=>{event.preventDefault();run('search',root.querySelector('[data-rg="search"]'))});
 resetFilters();
}
function readFilters(){
 const p=page;
 const filters=Object.fromEntries(Object.keys(p.cfg.filters).map(k=>[k,$('rg_'+k).value]));
 const sets=p.cfg.names.map((_,i)=>Array.from($('rgSet'+i).querySelectorAll('input:checked')).map(el=>el.value).filter(Boolean));
 return {from:$('rgStart').value,to:$('rgEnd').value,filters,sets};
}
function fillFilters(values={},onlyGeo=false){
 const p=page,data=p.data;
 for(const k of Object.keys(p.cfg.filters)){
  if(onlyGeo&&!['prov','dist'].includes(k))continue;
  const el=$('rg_'+k),val=values[k]||'';
  const items=unique((data?.rows||[]).filter(r=>{
   if((k==='prov'||k==='dist')&&values.dep&&r.dep!==values.dep)return false;
   return k!=='dist'||!values.prov||r.prov===values.prov;
  }).map(r=>r[k]));
  if(val&&!items.includes(val))items.push(val);
  el.innerHTML='<option value="">Todos</option>'+items.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
  el.value=val;el.disabled=!data;
 }
}
function fillStates(sets=[]){
 const p=page;
 $('rgStates').innerHTML=(p.data?.options||p.cfg.options).map((options,i)=>{
  const selected=sets[i]||[],all=Array.from(new Set(['',...options,...selected]));
  return '<fieldset id="rgSet'+i+'"><legend>'+p.cfg.names[i]+'</legend>'+all.map(v=>'<label><input type="checkbox" value="'+esc(v)+'"'+
   ((v?selected.includes(v):!selected.length)?' checked':'')+'><span>'+esc(v||'Todos')+'</span></label>').join('')+'</fieldset>';
 }).join('');
}
function invalidate(){
 page.report=null;page.detail=null;page.list=null;page.ready=null;
 for(const id of ['rgSummary','rgDetail']){$(id).hidden=true;$(id).innerHTML=''}
}
function hint(){
 const p=page,undated=p.data?.rows.filter(r=>!r.date).length;
 const period=p.m==='Documentos'?'La fecha corresponde al ingreso del documento.':'El período usa la primera solicitud con fecha válida.';
 $('rgHint').textContent=!p.data?'Pulsa «Cargar opciones» para elegir los valores de la base o «Consultar» para obtener el cuadro directamente.':
  period+(undated?' Registros sin fecha válida ('+undated+'). Se incluyen al dejar ambas fechas en blanco.':'');
}
function resetFilters(){
 $('rgStart').value='';$('rgEnd').value='';
 fillFilters();fillStates();hint();invalidate();
 message('Selecciona tus filtros y pulsa Consultar.');
}
function filterRows(rows,f){
 return rows.filter(r=>(!f.from||r.date>=f.from)&&(!f.to||(r.date&&r.date<=f.to))&&
  Object.entries(f.filters).every(([key,v])=>!v||r[key]===v)&&
  f.sets.every((list,i)=>!list.length||list.includes(r.states[i])));
}
function describe(p,f){
 const a=[];
 if(f.from)a.push('Desde '+dateLabel(f.from));if(f.to)a.push('Hasta '+dateLabel(f.to));
 for(const [k,v] of Object.entries(f.filters))if(v)a.push(p.cfg.filters[k]+' · '+v);
 f.sets.forEach((s,i)=>{if(s.length)a.push(p.cfg.names[i]+' · '+s.join(', '))});
 return a.join('  /  ')||'Todos los registros vigentes';
}
function preset(p){
 resetFilters();
 if(p.m==='OM5'){
  const modes=unique(p.data.rows.map(r=>r.mode));
  const chosen=['independiente','independientes','sinmodalidad'].map(n=>modes.find(v=>norm(v)===n)).find(Boolean);
  if(!chosen)throw Error('No hay una modalidad «Independiente» o «Sin modalidad» para aplicar este filtro.');
  $('rg_mode').value=chosen;
 }
 fillStates(p.cfg.preset);
}
function go(el){el.scrollIntoView({block:'start',behavior:'auto'})}
const metricText=c=>c.v===null?NA:pretty(c.v*(c.percent?100:1))+(c.percent?' %':'');
function draw(p){
 const out=$('rgSummary');
 p.detail=null;p.ready=null;
 $('rgDetail').hidden=true;$('rgDetail').innerHTML='';
 const r=p.report=summary(p.m,p.list,p.data.options,p.group);
 const unavailable=p.m==='Documentos'?'':p.list.filter(r=>r.goal===null||r.won===null).length;
 const explanation=unavailable?' Expedientes con datos de clientes incompletos ('+unavailable+'). Pulsa el guion para revisar el grupo.':'';
 out.hidden=false;
 if(!r.lines.length){
  out.innerHTML='<div class="rg-pad"><h3>Sin resultados</h3><p class="rg-muted">Cambia los filtros o pulsa Limpiar para realizar otra consulta.</p></div>';
  return;
 }
 const titles='<thead><tr><th rowspan="2" scope="col">'+esc(r.columns[0])+'</th><th rowspan="2" scope="col">'+r.columns[1]+'</th>'+
  r.blocks.map(b=>'<th scope="colgroup" colspan="'+b.columns.length+'">'+esc(b.name)+'</th>').join('')+'</tr><tr>'+
  r.blocks.map(b=>b.columns.map((k,j)=>'<th scope="col"'+(!j?' class="rg-edge"':'')+'>'+esc(k)+'</th>').join('')).join('')+'</tr></thead>';
 const edges=new Set();let idx=1;
 for(const b of r.blocks){edges.add(idx);idx+=b.columns.length}
 const body=r.lines.map((row,i)=>'<tr'+(row.total?' class="rg-total"':'')+'><th scope="row">'+esc(row.title)+'</th>'+
  row.cells.map((c,j)=>{
   const val=metricText(c),title=row.title+' · '+r.columns[j+1]+' · '+(c.v===null?'Datos incompletos':val);
   return '<td'+(edges.has(j)?' class="rg-edge"':'')+'><button type="button" class="rg-num '+c.tone+'" data-cell="'+i+','+j+
    '" aria-pressed="false" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+val+'</button></td>';
  }).join('')+'</tr>').join('');
 out.innerHTML='<div class="rg-pad"><div class="rg-row"><div><h3>Cuadro consolidado</h3><p class="rg-muted">'+p.list.length+' '+units(p.m)+' · '+esc(p.caption)+
  '</p></div><label class="rg-inline">Agrupar por<select id="rgGroup">'+entries(p.cfg.group,p.group)+'</select></label></div>'+
  '<div class="rg-row rg-excel">'+btn('summary','file-excel','Exportar resumen a Excel','rg-green')+
  '<div class="rg-tools">'+btn('mail','envelope','Correo')+btn('whatsapp','share-nodes','WhatsApp')+'</div></div>'+
  '<div id="rgShare" role="status" class="rg-muted"></div><p class="rg-muted">Pulsa una cifra para ver el detalle debajo del cuadro. Desliza hacia los lados para recorrer las columnas.</p></div>'+
  '<div class="rg-scroll" tabindex="0" role="region" aria-label="Cuadro consolidado"><table class="rg-matrix" aria-label="'+p.cfg.title+'">'+titles+'<tbody>'+body+'</tbody></table></div>'+
  '<div class="rg-foot">'+p.cfg.note+(p.m==='Documentos'?'':p.m==='OM5'?explanation+(p.list.some(r=>r.goal===0&&r.won>0)?' El avance queda sin calcular cuando hay captados sin meta.':''):' Los campos vacíos de Previstos y Captados cuentan como cero. El avance se calcula sobre el total previsto. Si ambos totales son cero, se muestra 0 %. Si hay captados sin una meta prevista, se muestra un guion.'+explanation)+'</div>';
}
function showDetail(button){
 const p=page,[i,j]=button.dataset.cell.split(',').map(Number);
 const row=p.report.lines[i],cell=row.cells[j],title=row.title+' · '+p.report.columns[j+1];
 const headers=backup[p.m].split('|'),rows=detailRows(p.m,p.data.headers,cell.records);
 root.querySelector('.rg-num[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
 button.setAttribute('aria-pressed','true');
 p.detail={title,headers,rows,button};
 const out=$('rgDetail');
 out.innerHTML='<div class="rg-pad"><div class="rg-row"><div><div class="rg-cap">Detalle de '+units(p.m)+' · '+p.m+'</div><h3>'+esc(title)+'</h3></div>'+
  '<div class="rg-tools">'+btn('back','arrow-up','Volver al cuadro')+(rows.length?btn('detail','file-excel','Exportar detalle a Excel','rg-green'):'')+'</div></div>'+
  '<div id="rgDetailNotice" role="status" class="rg-muted"></div>'+
  (rows.length?'<div class="rg-row rg-jump"><span>'+rows.length+' '+units(p.m)+' · '+headers.length+' campos del respaldo</span>'+
  '<label class="rg-inline">Ir a campos de<select id="rgJump">'+entries(p.cfg.jump,'0')+'</select></label></div>':
  '<p class="rg-muted">No hay registros asociados a esta cifra.</p>')+'</div>'+
  (rows.length?'<div class="rg-scroll" id="rgWide" role="region" tabindex="0" aria-label="Detalle"><table class="rg-data" aria-label="'+esc(title)+'"><thead><tr>'+
  headers.map(k=>'<th scope="col">'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map((v,k)=>'<td'+(/observ|direcc|sector|asunto|solicitante|memorando/i.test(headers[k])?' class="rg-long"':'')+'>'+esc(v)+'</td>').join('')+'</tr>').join('')+
  '</tbody></table></div>':'');
 out.hidden=false;go(out);
}

// Libro nativo con los mismos estilos de la copia profesional. Los identificadores y
// textos se guardan como cadenas literales. Las cantidades y porcentajes son numéricos.
const xml=s=>esc(String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,''));
function col(n){
 let a='';for(n++;n;n=Math.floor((n-1)/26))a=String.fromCharCode(65+(n-1)%26)+a;
 return a;
}
function sheets(p,detail){
 if(!detail){
  const r=p.report;
  return [{name:'Resumen',headers:r.columns,rows:r.lines.map(line=>[line.title,...line.cells.map(c=>c.v??NA)]),
   percentages:r.lines[0].cells.map((c,i)=>c.percent?i+1:-1),total:true}];
 }
 const {headers,rows}=p.detail;
 if(p.m!=='OM5')return [{name:p.m,headers,rows}];
 const groups=new Map();
 for(const row of rows){
  const mode=text(row[31])||missing;
  if(!groups.has(mode))groups.set(mode,[]);
  const group=groups.get(mode);
  group.push([group.length+1,...row.slice(1)]);
 }
 return Array.from(groups,([name,rows])=>({name,headers,rows}));
}
async function workbook(p,detail){
 if(!window.JSZip)throw Error('No se cargó el generador de Excel. Verifica la conexión y actualiza la página.');
 const list=sheets(p,detail),zip=new window.JSZip(),seen=new Set();
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 const link=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
 const part=(target,type)=>'<Override PartName="/xl/'+target+'" ContentType="'+mime+type+'+xml"/>';
 const put=(path,body)=>zip.file(path,decl+body);
 let books='',rels=link(1,'styles','styles.xml'),types=part('workbook.xml','sheet.main')+part('styles.xml','styles');
 const style=(font,fmt,align)=>'<xf numFmtId="'+fmt+'" fontId="'+font+'" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="'+align+'" vertical="center" wrapText="1"/></xf>';
 const extra=style(0,10,'right')+style(0,0,'right')+style(2,0,'left')+style(2,10,'right')+style(2,0,'right');
 const styles=hdExcelStylesXml_().replace('<cellXfs count="5">','<cellXfs count="10">').replace('</cellXfs>',extra+'</cellXfs>');
 zip.file('xl/styles.xml',styles);
 put('_rels/.rels','<Relationships xmlns="'+pkg+'">'+link(1,'officeDocument','xl/workbook.xml')+'</Relationships>');
 const note=hdExcelFecha_()+'  ·  '+hdExcelUsuario_()+'  ·  '+p.caption;
 list.forEach((sheet,i)=>{
  const id=i+2,path='worksheets/sheet'+(i+1)+'.xml';
  let name=hdBNombreHoja_(sheet.name,seen);
  if(/^history$/i.test(name)||/^'|'$/.test(name))name=hdBNombreHoja_('Grupo '+(i+1),seen);
  books+='<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+id+'"/>';
  rels+=link(id,'worksheet',path);types+=part(path,'worksheet');
  const {headers,rows}=sheet,last=col(headers.length-1),widths=hdExcelAnchos_(headers,rows);
  if(!detail)headers.forEach((_,j)=>{widths[j]=j===0?Math.max(25,widths[j]):Math.min(23,widths[j])});
  const cols=widths.map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join('');
  const make=(n,values,h,base,total=false)=>'<row r="'+n+'" ht="'+h+'" customHeight="1">'+values.map((v,k)=>{
   const isNum=typeof v==='number'&&Number.isFinite(v);
   if(String(v??'').length>32767)throw Error('Una celda supera los 32 767 caracteres permitidos por Excel. Revisa el registro '+(n-3)+'.');
   const s=base??((total?3:0)+(isNum?(sheet.percentages?.includes(k)?5:6):4));
   const start='<c r="'+col(k)+n+'" s="'+s+'"';
   return start+(isNum?'><v>'+v+'</v>':' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is>')+'</c>';
  }).join('')+'</row>';
  const heading='HIDRANDINA  /  '+(detail?labels[p.m]+'  ·  '+p.detail.title+(p.m==='OM5'?'  ·  '+sheet.name:''):p.cfg.title);
  const body=make(1,[heading],32,1)+make(2,[note],25,2)+make(3,headers,detail?46:65,3)+
    rows.map((r,j)=>make(j+4,r,hdExcelAlto_(r,widths),null,sheet.total&&j===rows.length-1)).join('');
  put('xl/'+path,'<worksheet xmlns="'+main+'"><dimension ref="A1:'+last+(rows.length+3)+'"/>'+
   '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="1" ySplit="3" topLeftCell="B4" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'+
   '<cols>'+cols+'</cols><sheetData>'+body+'</sheetData>'+
   (detail?'<autoFilter ref="A3:'+last+(rows.length+3)+'"/>':'')+
   '<mergeCells count="2"><mergeCell ref="A1:'+last+'1"/><mergeCell ref="A2:'+last+'2"/></mergeCells>'+
   '<pageSetup orientation="landscape" paperSize="9"/></worksheet>');
 });
 put('xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+books+'</sheets></workbook>');
 put('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'">'+rels+'</Relationships>');
 put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+types+'</Types>');
 return zip.generateAsync({type:'blob',mimeType:mime+'sheet',compression:'DEFLATE'});
}
async function exportFile(p,action){
 const detail=action==='detail',share=action==='mail'||action==='whatsapp',id=detail?'rgDetailNotice':'rgShare';
 if(!p.report?.lines.length||(detail&&!p.detail?.rows.length))return;
 const name='DUKE_'+p.m+'_'+(detail?'Detalle':'Resumen')+'_'+today()+'.xlsx';
 const blob=detail||!p.ready?await workbook(p,detail):p.ready;
 if(!active(p))return;
 if(!detail)p.ready=blob;
 message('',false,id);
 if(!share)return hdBGuardar_(blob,name,null);
 const title=p.cfg.title;
 if(navigator.canShare&&navigator.share&&window.File){
  const payload={title,files:[new File([blob],name,{type:blob.type})]};
  if(navigator.canShare(payload)){
   if(navigator.userActivation&&!navigator.userActivation.isActive){
    message('Excel listo. Pulsa de nuevo para elegir la aplicación y enviar el archivo.',false,id);return;
   }
   try{await navigator.share(payload);return}catch(e){if(e.name==='AbortError')return}
  }
 }
 const mail=action==='mail',target=mail?'mailto:?subject='+encodeURIComponent(title):'https://web.whatsapp.com/';
 window.open(target,'_blank','noopener,noreferrer');
 await hdBGuardar_(blob,name,null);
 if(active(p))message('Adjunta el archivo descargado '+name+' en '+(mail?'tu correo':'WhatsApp')+'. Si no se abrió la aplicación, ábrela manualmente.',false,id);
}
function loading(p,button){
 p.busy=true;
 const controls=Array.from(root.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled)'));
 controls.forEach(c=>c.disabled=true);root.setAttribute('aria-busy','true');
 const label=button.innerHTML;button.classList.add('rg-busy');
 button.innerHTML='<span aria-hidden="true" class="rg-spin"></span>Procesando…';
 return ()=>{
  p.busy=false;root.removeAttribute('aria-busy');
  for(const c of controls)if(c.isConnected)c.disabled=false;
  button.innerHTML=label;button.classList.remove('rg-busy');
 };
}
async function run(action,button){
 const p=page;if(!active(p)){sync();return}
 if(p.busy)return;
 const exporting=['summary','detail','mail','whatsapp'].includes(action);
 if(!exporting&&action!=='preset'&&!$('rgFilters').reportValidity())return;
 let f=readFilters();
 if(!exporting&&action!=='preset'&&f.from&&f.to&&f.from>f.to){
  invalidate();message('La fecha inicial debe ser anterior o igual a la fecha final.',true);return;
 }
 const finish=loading(p,button);
 try{
  if(exporting){await exportFile(p,action);return}
  invalidate();message('');
  if(!p.data||p.reload||action==='load'||action==='refresh'||(p.m==='Documentos'&&p.data.now!==today())){
   p.reload=true;
   const params=p.m==='Documentos'?{action:'read'}:{action:'amplRead',modulo:p.m,vista:'lista',...(p.m==='OM5'?{incluirGT:'1'}:{})};
   const response=await window.postGateway(params,110000,{sessionToken:p.token});
   if(!active(p))return;
   if(response.modulo&&response.modulo!==p.m)throw Error('La respuesta pertenece a otro módulo. Vuelve a consultar.');
   if(response.success===false)throw Error(response.error||'No se pudo consultar el módulo.');
   p.data=parse(p.m,response);p.reload=false;
   fillFilters(f.filters);fillStates(f.sets);hint();
   $('rgLoad').innerHTML=btn('refresh','rotate','Actualizar');
   if(action==='load'){message('Opciones actualizadas. Elige los filtros y pulsa Consultar.');return}
  }
  if(action==='preset'){preset(p);f=readFilters()}
  p.caption=describe(p,f);
  p.list=filterRows(p.data.rows,f);
  draw(p);
  message(p.list.length+' de '+p.data.rows.length+' '+units(p.m)+' · Pulsa Actualizar para volver a leer la base.');
  go($('rgSummary'));
 }catch(e){
  if(active(p))message(e.message||'No se pudo completar la operación.',true,exporting?(action==='detail'?'rgDetailNotice':'rgShare'):'rgNotice');
 }finally{
  if(p===page){finish();sync()}
 }
}
root.addEventListener('change',e=>{
 const el=e.target,p=page;
 if(!active(p)){sync();return}
 if(p.busy)return;
 if(el.id==='hdNumMod'){open(el.value);return}
 if(el.id==='rgGroup'){p.group=el.value;draw(p);return}
 if(el.id==='rgJump'){
  const frame=$('rgWide'),heads=frame.querySelectorAll('thead th');
  frame.scrollLeft=Number(el.value)?heads[Number(el.value)].offsetLeft-heads[0].offsetLeft-heads[0].offsetWidth:0;
  return;
 }
 if(el.type==='checkbox'){
  const [all,...rest]=el.closest('fieldset').querySelectorAll('input');
  if(el===all)rest.forEach(x=>x.checked=false);
  all.checked=!rest.some(c=>c.checked);
 }
 if(el.id==='rg_dep'||el.id==='rg_prov'){
  const f=readFilters().filters;f.dist='';if(el.id==='rg_dep')f.prov='';
  fillFilters(f,true);
 }
 invalidate();message('Pulsa Consultar para aplicar los filtros.');
});
root.addEventListener('input',e=>{
 if(active(page)&&!page.busy&&e.target.type==='date'){invalidate();message('Pulsa Consultar para aplicar las fechas.')}
});
root.addEventListener('click',e=>{
 const b=e.target.closest('button'),p=page;if(!b)return;
 if(!active(p)){sync();return}
 if(p.busy)return;
 if(b.dataset.cell){
  try{showDetail(b)}catch(err){message(err.message,true,'rgShare')}
  return;
 }
 const action=b.dataset.rg;
 if(action==='clean'){resetFilters();return}
 if(action==='back'){go($('rgSummary'));p.detail.button.focus({preventScroll:true});return}
 if(action&&action!=='search')run(action,b);
});
window.HDNumReports=Object.freeze({open,sync,clearOutput});
})();
