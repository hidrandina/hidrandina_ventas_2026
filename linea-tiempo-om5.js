// DUKE OM5 · Consulta integrada. Nunca se envían expedientes al proveedor de mapas.
window.DukeTimeline=(()=>{
 'use strict';
 const root=document.getElementById('tab-geo-om5');
 const $=id=>root.querySelector('[data-dg="'+id+'"]');
 const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const date=v=>String(v||'').replace(/^(\d{4})-(\d\d)-(\d\d)/,'$3/$2/$1').replace('T',' ');
 const color=s=>/observ|subsan/.test(norm(s))?'#b34320':/conforme|finalizada/.test(norm(s))?'#087358':/anulad/.test(norm(s))?'#64748b':'#155baa';
 const badge=s=>'<span class="dg-state" style="color:'+color(s)+'">'+esc(s||'Sin estado')+'</span>';
 let owner='',seq=0,mapRev=0,busy=false,rows=[],selected=-1,all=null,map,group,resize,leaflet;
 const markers=new Map(),cache=new Map();
 const allowed=()=>window.hidraSessionToken&&window.HDMenu214?.canTab('geo-om5')&&window.HDInspecciones?.allowed();
 const current=t=>t===seq&&owner&&owner===window.hidraSessionToken&&allowed()&&!root.classList.contains('hidden');
 function clear(){
   ++seq;++mapRev;owner='';busy=false;all=null;rows=[];selected=-1;cache.clear();markers.clear();
   const dialog=$('wide');
   if(dialog?.open)dialog.close();
   resize?.disconnect();resize=null;map?.remove();map=group=null;root.replaceChildren();
 }
 new MutationObserver(()=>{if(owner&&!current(seq))clear()}).observe(root,{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{if(owner&&!current(seq))clear()}).observe(document.body,{attributes:true,attributeFilter:['data-hd-auth-state']});
 new MutationObserver(()=>{if(owner&&!current(seq))clear()}).observe(document.getElementById('tab-btn-geo-om5'),{attributes:true,attributeFilter:['data-hd214-denied']});
 function open(){
  if(!allowed())return;
  if(current(seq))return;
  clear();owner=window.hidraSessionToken;
  root.innerHTML=`<header class="dg-heading">
    <div class="dg-title"><i aria-hidden="true" class="fa-solid fa-map-location-dot"></i><h2>Línea de tiempo y georreferenciación</h2></div>
    <span><i class="fa-solid fa-eye" aria-hidden="true"></i> Solo consulta</span>
   </header>
   <form data-dg="form" class="dg-tools">
    <label>Expediente<input data-dg="q" type="search" placeholder="Sector, distrito, solicitante o solicitud"></label>
    <label>Estado del expediente<select data-dg="state"><option value="">Todos los estados</option></select></label>
    <button class="dg-blue" data-dg="search"><i class="fa-solid fa-magnifying-glass"></i> Consultar</button>
    <button type="button" data-dg="reset"><i class="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i> Limpiar</button>
   </form>
   <div class="dg-summary">
    <p data-dg="status" role="status">Pulse Consultar para ver los expedientes disponibles.</p>
    <button data-dg="overview" type="button" hidden><i class="fa-solid fa-layer-group" aria-hidden="true"></i> Vista general</button>
   </div>
   <dialog data-dg="wide" aria-label="Mapa de expedientes ampliado"></dialog>
   <div class="dg-layout" data-dg="layout" hidden>
    <div data-dg="dock">
    <div class="dg-card dg-map" data-dg="mapPanel" role="region" aria-label="Sectores de la consulta">
     <div data-dg="actions" hidden>
      <button type="button" data-dg="fit" disabled>Ver todos</button>
      <button type="button" data-dg="expand" aria-label="Ampliar mapa" aria-expanded="false" aria-haspopup="dialog"><i class="fa-solid fa-expand" aria-hidden="true"></i> Ampliar</button>
     </div>
     <div data-dg="canvas" aria-label="Mapa de sectores"></div>
     <p data-dg="notice" role="status"></p>
     <div data-dg="list" aria-label="Sectores"></div>
    </div>
    </div>
    <div class="dg-card dg-right" data-dg="detail" tabindex="-1" aria-live="polite"></div>
   </div>`;
  $('state').insertAdjacentHTML('beforeend',['Registrado','Pendiente','Asignado','En proceso','Por revisar','Conforme','Observado','Subsanación documental'].map(s=>'<option>'+s+'</option>').join(''));
  $('form').onsubmit=e=>{e.preventDefault();query()};
  $('reset').onclick=()=>{if(!busy){clear();open()}};
  $('fit').onclick=fit;
  $('overview').onclick=()=>{
   if(busy||!current(seq)||selected<0)return;
   selected=-1;empty();renderList();draw(seq);
  };
  const wide=$('wide'),expand=$('expand');
  expand.onclick=()=>setWide(!wide.open);
  wide.oncancel=e=>{e.preventDefault();setWide(false)};
  $('list').onclick=e=>{const b=e.target.closest('[data-index]');if(b)select(+b.dataset.index)};
  empty();
 }
 // Mantener una única instancia de Leaflet y la selección al cambiar de tamaño.
 function setWide(on){
  const wide=$('wide'), card=$('mapPanel'), btn=$('expand'), dock=$('dock');
  if(on===wide.open||!map||!current(seq))return;
  if(on){
   if(!markers.size)return;
   dock.style.height=card.offsetHeight+'px';
   wide.append(card);
   try{wide.showModal()}catch(e){
    dock.append(card);dock.style.height='';
    $('notice').textContent='Este navegador no pudo ampliar el mapa.';
    return;
   }
  }else{
   wide.close();
   dock.append(card);dock.style.height='';
  }
  btn.setAttribute('aria-expanded',String(on));
  btn.setAttribute('aria-label',on?'Volver a la línea de tiempo':'Ampliar mapa');
  btn.innerHTML=on?'<i class="fa-solid fa-compress" aria-hidden="true"></i> Volver':'<i class="fa-solid fa-expand" aria-hidden="true"></i> Ampliar';
  btn.focus({preventScroll:true});
  const active=map;
  requestAnimationFrame(()=>{
   if(map!==active||!current(seq))return;
   active.invalidateSize({animate:false});
   const line=$('list').querySelector('[aria-pressed="true"]');
   if(line)$('list').scrollTop=line.offsetTop;
  });
 }
 // Un expediente sin coordenadas nunca hereda capas ni cargas en curso de otro.
 function hideMap(){
  ++mapRev;
  if($('wide').open)setWide(false);
  $('actions').hidden=true;$('fit').disabled=true;$('expand').disabled=true;
  $('canvas').style.display='none';
  $('layout').dataset.view='list';
  resize?.disconnect();resize=null;
  markers.clear();group?.clearLayers();map?.remove();map=group=null;
  $('canvas').replaceChildren();
 }
 function empty(){
  $('detail').innerHTML='<div class="dg-intro"><h3>Línea de tiempo</h3><p>Seleccione un expediente para consultar sus fechas, responsables y cambios de estado.</p></div>';
 }
 function lock(v){
  busy=v;
  for(const el of $('form').elements)el.disabled=v;
  $('list').inert=v;$('overview').disabled=v;
  $('search').innerHTML=v?'<i class="fa-solid fa-circle-notch fa-spin"></i> Procesando…':'<i class="fa-solid fa-magnifying-glass"></i> Consultar';
 }
 async function fetchData(id,t){
   const result=await window.postGateway({action:'hdTraceOM5',geoOM5:'1',expedienteId:id||''},120000);
   if(!current(t))throw Error('Sesión finalizada.');
   if(!result?.success)throw Error(result?.message||'No se pudo consultar.');
   if(!result.geoOM5)throw Error('Se requiere publicar la actualización de Apps Script para consultar el mapa.');
   return result;
 }
 async function query(){
  if(!current(seq)||busy)return;
  const t=++seq,query=norm($('q').value),state=$('state').value;
  lock(true);$('status').textContent='Consultando expedientes…';
  selected=-1;rows=[];all=null;cache.clear();hideMap();
  $('overview').hidden=true;$('layout').hidden=true;
  $('list').replaceChildren();empty();$('notice').textContent='';
  try{
   const res=await fetchData('',t);
   if(!current(t))return;
   all=res.registros;
   for(const s of new Set(all.map(x=>x.estado).filter(Boolean))){
    if(!Array.from($('state').options).some(opt=>opt.value===s))$('state').add(new Option(s,s));
   }
   rows=all.filter(r=>(!state||r.estado===state)&&norm([r.solicitud,r.sector,r.solicitante,r.distrito].join(' ')).includes(query));
   renderList();
   if(rows.length>1)draw(t);
  }catch(e){if(current(t))$('status').textContent=e.message}
  finally{if(current(t))lock(false)}
  if(current(t)&&rows.length===1)select(0,false);
 }
 function updateOverview(){
   $('overview').hidden=selected<0||rows.length<2;
 }
 function renderList(){
   const count=rows.filter(r=>DukeGeo.valid(r.geoSector)).length;
   $('layout').hidden=!rows.length;
   updateOverview();
   $('status').innerHTML=rows.length?
     '<span><b>'+rows.length+'</b> de '+all.length+(all.length===1?' expediente':' expedientes')+'</span>'+
     '<span class="dg-count"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> '+count+' con GPS</span>'+
     '<span class="dg-count dg-neutral">'+(rows.length-count)+' sin GPS</span>':
     'No se encontraron expedientes. Revise los filtros de búsqueda.';
   $('list').innerHTML=rows.map((r,i)=>{
     const located=DukeGeo.valid(r.geoSector);
     const title=[r.distrito,r.solicitud,r.estado,located?'GPS registrado':'GPS sin registrar'].filter(Boolean).join(' · ');
     const name=esc(r.sector||'Sector sin nombre');
     return `<button type="button" data-index="${i}" aria-pressed="${selected===i}" title="${esc(title)}" aria-label="${i+1}. ${name} · ${esc(title)}">
       <span class="dg-number" style="background:${color(r.estado)}">${i+1}</span><b>${name}</b>
       <i aria-hidden="true" class="fa-solid ${located?'fa-location-dot':'fa-minus'}"></i></button>`;
   }).join('');
 }
 // Leaflet solo se descarga con ubicaciones para representar. Integridad fijada a 1.9.4.
 function library(){
  if(!leaflet){
   const load=css=>new Promise((ok,fail)=>{
    const el=document.createElement(css?'link':'script'),base='https://unpkg.com/leaflet@1.9.4/dist/leaflet.';
    el.crossOrigin='anonymous';
    el.integrity=css?'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=':'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
    if(css){el.rel='stylesheet';el.href=base+'css'}else el.src=base+'js';
    const timer=setTimeout(()=>el.onerror(),18000);
    el.onload=()=>{clearTimeout(timer);ok()};
    el.onerror=()=>{clearTimeout(timer);el.remove();fail(Error('Mapa no disponible'))};
    document.head.appendChild(el);
   });
   leaflet=Promise.all([load(true),load(false)]).then(()=>window.L).catch(e=>{leaflet=null;throw e});
  }
  return leaflet;
 }
 function fit(){
  if(map&&markers.size)map.fitBounds(Array.from(markers.values(),m=>m.getLatLng()),{paddingTopLeft:[36,68],paddingBottomRight:[36,36],maxZoom:16,animate:false});
 }
 function revealSelection(){
  if($('wide').open)return;
  const dock=$('dock'),bounds=dock.getBoundingClientRect();
  if(bounds.bottom<40||bounds.top<0||window.innerWidth<960){
   dock.scrollIntoView({block:bounds.top<0?'start':'nearest',behavior:'instant'});
  }
 }
 // La vista general abarca los puntos de la consulta y la individual solo su propia fila.
 async function draw(t,focus=false){
  if(!current(t))return;
  const rev=++mapRev,index=selected;
  const currentMap=()=>current(t)&&rev===mapRev&&index===selected;
  const targets=(index<0?rows.map((_,i)=>i):[index]).filter(i=>DukeGeo.valid(rows[i]?.geoSector));
  if(!targets.length){
   hideMap();
   $('notice').textContent=index<0?'Los sectores consultados no tienen coordenadas registradas.':'El sector seleccionado no tiene coordenadas registradas.';
   if(focus)revealSelection();
   return;
  }
  const node=$('canvas');
  $('layout').dataset.view='map';
  $('notice').textContent=map?'':'Cargando cartografía…';
  try{
   const L=await library();
   if(!currentMap())return;
   node.style.display='block';
   if(map)map.stop?.();
   if(!map){
    map=L.map(node,{scrollWheelZoom:false,maxZoom:19,minZoom:2,zoomAnimation:false,fadeAnimation:false});
    const active=map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'})
     .on('tileerror',()=>{if(map===active&&markers.size&&current(t))$('notice').textContent='Cartografía incompleta. Consulte la lista o el enlace a Google Maps.'}).addTo(map);
    group=L.layerGroup().addTo(map);
    if(window.ResizeObserver){resize=new ResizeObserver(()=>{if(map===active&&node.clientWidth)map.invalidateSize({animate:false})});resize.observe(node)}
   }
   map.invalidateSize({animate:false});group.clearLayers();markers.clear();
   targets.forEach(i=>{
    const r=rows[i],p=r.geoSector;
    const icon=L.divIcon({className:index===i?'dg-pin dg-active':'dg-pin',iconSize:[32,32],iconAnchor:[16,16],html:'<span style="background:'+color(r.estado)+'">'+(i+1)+'</span>'});
    const m=L.marker([p.lat,p.lon],{icon,title:r.sector,keyboard:true}).on('click',()=>currentMap()&&select(i)).addTo(group);
    m.bindTooltip(esc(r.sector)+' · '+esc(r.estado),{direction:'top',offset:[0,-15]});
    markers.set(i,m);
   });
   $('fit').disabled=false;$('expand').disabled=false;$('fit').textContent=markers.size===1?'Centrar':'Ver todos';
   $('notice').textContent='';$('actions').hidden=false;
   if(index<0)fit();
   else map.setView(markers.get(index).getLatLng(),16,{animate:false});
   if(focus)revealSelection();
  }catch(e){
   if(currentMap()){
    hideMap();
    $('notice').textContent='No se pudo cargar el mapa. Las coordenadas y el historial siguen disponibles en el detalle.';
   }
  }
 }
 function heading(r){
  const gps=DukeGeo.valid(r.geoSector);
  return `<div class="dg-record">
    <div class="dg-bar">
     <div class="dg-id"><span class="dg-number" style="background:${color(r.estado)}">${selected+1}</span>
      <div><small>Solicitud</small><strong>${esc(r.solicitud||'Sin número')}</strong></div></div>
     ${badge(r.estado)}
    </div>
    <dl class="dg-meta"><div><dt>Distrito</dt><dd>${esc(r.distrito||'Sin registrar')}</dd></div>
     <div><dt>Etapa</dt><dd>${esc(r.etapa||'Sin registrar')}</dd></div></dl>
    <div class="dg-location ${gps?'dg-known':'dg-unknown'}">
     <i class="fa-solid ${gps?'fa-location-dot':'fa-circle-info'}" aria-hidden="true"></i>
     <div><b>GPS del sector</b><span>${esc(DukeGeo.text(r.geoSector))}</span>${gps?DukeGeo.link(r.geoSector):''}</div>
    </div>
   </div>`;
 }
 function timeline(events){
  const entries=events.map((e,j)=>{
   const fields=[['Responsable',e.usuario||'Sin registro'],...Object.entries(e.detalle||{})];
   const info=fields.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('');
   return `<details style="--dot:${color(e.estado)}" ${j===events.length-1?'open':''}>
    <summary>${esc(e.etapa)}<small>${esc(date(e.fecha)||'Sin fecha')}${e.estado?' · '+esc(e.estado):''}</small></summary>
    <dl>${info}</dl></details>`;
  }).join('');
  return '<div class="dg-bar dg-history"><h3>Línea de tiempo</h3>'+
   (events.length?'<button type="button" data-dg="toggle">Ver detalles</button>':'')+'</div>'+
   '<div class="dg-events">'+(entries||'<p>Sin movimientos registrados para este expediente.</p>')+'</div>';
 }
 async function select(i,focus=true){
   if(busy||!current(seq)||!rows[i])return;
   const t=seq,r=rows[i],panel=$('detail');
   selected=i;updateOverview();draw(t,focus);
   panel.scrollTop=0;
   $('list').querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k?'true':'false'));
   const line=$('list').querySelector('[data-index="'+i+'"]');
   if(line)$('list').scrollTop=line.offsetTop;
   panel.innerHTML=heading(r)+'<p role="status"><i class="fa-solid fa-circle-notch fa-spin"></i> Consultando recorrido…</p>';
   lock(true);
   try{
    const d=cache.get(r.id)||await fetchData(r.id,t);
    if(!current(t))return;
    if(String(d.expediente?.id)!==String(r.id)||!Array.isArray(d.eventos))throw Error('No se recibió el detalle del expediente seleccionado.');
    const redraw=DukeGeo.text(d.expediente.geoSector)!==DukeGeo.text(r.geoSector)||d.expediente.estado!==r.estado;
    if(redraw||['sector','solicitud','distrito'].some(k=>d.expediente[k]!==r[k])){
     rows[i]=d.expediente;renderList();
     if(redraw||d.expediente.sector!==r.sector)draw(t,focus);
    }
    cache.set(r.id,d);
    panel.innerHTML=heading(d.expediente)+timeline(d.eventos);
    panel.scrollTop=0;
    if($('toggle'))$('toggle').onclick=()=>{
     const list=[...panel.querySelectorAll('details')],show=$('toggle').textContent==='Ver detalles';
     list.forEach(el=>el.open=show);$('toggle').textContent=show?'Resumir':'Ver detalles';
    };
   }catch(e){if(current(t))panel.innerHTML=heading(r)+'<p role="alert">'+esc(e.message)+'</p>'}
   finally{if(current(t))lock(false)}
 }
 return Object.freeze({open,clear});
})();
