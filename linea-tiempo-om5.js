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
 let owner='',seq=0,busy=false,rows=[],selected=-1,all=null,map,group,resize,leaflet;
 const markers=new Map(),cache=new Map();
 const allowed=()=>window.hidraSessionToken&&window.HDMenu214?.canTab('geo-om5')&&window.HDInspecciones?.allowed();
 const current=t=>t===seq&&owner&&owner===window.hidraSessionToken&&allowed()&&!root.classList.contains('hidden');
 function clear(){
   ++seq;owner='';busy=false;all=null;rows=[];selected=-1;cache.clear();markers.clear();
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
  root.innerHTML=`<div class="dg-heading"><h2>Línea de tiempo y georreferenciación</h2><span>Solo consulta</span></div>
   <form data-dg="form" class="dg-tools">
    <label>Expediente<input data-dg="q" type="search" placeholder="Sector, distrito, solicitante o solicitud"></label>
    <label>Estado del expediente<select data-dg="state"><option value="">Todos los estados</option></select></label>
    <button class="dg-blue" data-dg="search"><i class="fa-solid fa-magnifying-glass"></i> Consultar</button>
    <button type="button" data-dg="reset">Limpiar</button></form>
   <p data-dg="status" role="status">Pulse Consultar para cargar los expedientes a los que tiene acceso.</p>
   <dialog data-dg="wide" aria-label="Mapa de expedientes ampliado"></dialog>
   <div class="dg-layout">
    <div data-dg="dock">
    <div class="dg-card dg-map" data-dg="mapPanel" role="region" aria-label="Mapa de expedientes">
     <div data-dg="actions" hidden>
      <button type="button" data-dg="fit" disabled>Ver todos</button>
      <button type="button" data-dg="expand" aria-label="Ampliar mapa" aria-expanded="false" aria-haspopup="dialog"><i class="fa-solid fa-expand" aria-hidden="true"></i> Ampliar</button>
     </div>
     <div data-dg="canvas" aria-label="Mapa de sectores"></div>
     <p data-dg="notice" role="status">El mapa mostrará los sectores con ubicación registrada.</p>
     <div data-dg="list" aria-label="Sectores"></div>
    </div>
    </div>
    <div class="dg-card dg-right" data-dg="detail" tabindex="-1" aria-live="polite"></div>
   </div>`;
  $('state').insertAdjacentHTML('beforeend',['Registrado','Pendiente','Asignado','En proceso','Por revisar','Conforme','Observado','Subsanación documental'].map(s=>'<option>'+s+'</option>').join(''));
  $('form').onsubmit=e=>{e.preventDefault();query()};
  $('reset').onclick=()=>{if(!busy){clear();open()}};
  $('fit').onclick=fit;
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
 function hideMap(){
  if($('wide').open)setWide(false);
  $('actions').hidden=true;$('fit').disabled=true;$('canvas').style.display='none';
 }
 function empty(){
  $('detail').innerHTML='<h3>Línea de tiempo</h3><p>Seleccione un marcador o una fila de la lista para consultar las fechas, los responsables y los cambios de estado.</p>';
 }
 function lock(v){
  busy=v;
  for(const el of $('form').elements)el.disabled=v;
  $('list').inert=v;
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
  selected=-1;rows=[];all=null;cache.clear();markers.clear();group?.clearLayers();hideMap();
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
   draw(t);
  }catch(e){if(current(t))$('status').textContent=e.message}
  finally{if(current(t))lock(false)}
  if(current(t)&&rows.length===1)select(0,false);
 }
 function renderList(){
   const count=rows.filter(r=>DukeGeo.valid(r.geoSector)).length;
   $('status').textContent=rows.length+' de '+all.length+' expedientes · '+count+' con ubicación · '+(rows.length-count)+' sin ubicación';
   $('list').innerHTML=rows.map((r,i)=>{
     const title=[r.distrito,r.solicitud,r.estado,DukeGeo.valid(r.geoSector)?'':'Sin ubicación'].filter(Boolean).join(' · ');
     const name=esc(r.sector||'Sector sin nombre');
     return `<button type="button" data-index="${i}" aria-pressed="${selected===i}" title="${esc(title)}" aria-label="${i+1}. ${name} · ${esc(title)}">
       <span class="dg-number" style="background:${color(r.estado)}">${i+1}</span><b>${name}</b></button>`;
   }).join('')||'<p>Sin coincidencias. Revise los filtros.</p>';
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
 function highlight(i,center){
  for(const [n,m] of markers){
   m.getElement()?.classList.toggle('dg-active',n===i);
   m.setZIndexOffset(n===i?1000:0);
  }
  if(center&&!markers.has(i))fit();
  if(center&&markers.has(i))map.setView(markers.get(i).getLatLng(),Math.max(15,map.getZoom()),{animate:false});
 }
 async function draw(t){
  if(!rows.some(r=>DukeGeo.valid(r.geoSector))){
    markers.clear();group?.clearLayers();hideMap();
    $('notice').textContent=rows.length?'Estos expedientes aún no tienen coordenadas. Puede consultar su línea de tiempo desde la lista.':'Sin puntos para mostrar.';return;
  }
  $('notice').textContent='Cargando cartografía…';
  try{
   const L=await library();
   if(!current(t))return;
   if(!rows.some(r=>DukeGeo.valid(r.geoSector)))return;
   const node=$('canvas');node.style.display='block';
   if(!map){
    map=L.map(node,{scrollWheelZoom:false,maxZoom:19,minZoom:2});
    const active=map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'})
     .on('tileerror',()=>{if(map===active&&markers.size)$('notice').textContent='Cartografía incompleta. Consulte la lista o el enlace a Google Maps.'}).addTo(map);
    group=L.layerGroup().addTo(map);
    if(window.ResizeObserver){resize=new ResizeObserver(()=>{if(map===active&&node.clientWidth)map.invalidateSize({animate:false})});resize.observe(node)}
   }
   map.invalidateSize();group.clearLayers();markers.clear();
   rows.forEach((r,i)=>{
    const p=r.geoSector;if(!DukeGeo.valid(p))return;
    const icon=L.divIcon({className:'dg-pin',iconSize:[32,32],iconAnchor:[16,16],html:'<span style="background:'+color(r.estado)+'">'+(i+1)+'</span>'});
    const m=L.marker([p.lat,p.lon],{icon,title:r.sector,keyboard:true}).on('click',()=>select(i)).addTo(group);
    m.bindTooltip(esc(r.sector)+' · '+esc(r.estado),{direction:'top',offset:[0,-15]});
    markers.set(i,m);
   });
   $('fit').disabled=false;$('fit').textContent=markers.size===1?'Centrar':'Ver todos';
   $('notice').textContent='';$('actions').hidden=false;
   fit();highlight(selected,selected>=0);
  }catch(e){
   if(current(t)){hideMap();$('notice').textContent='Mapa no disponible. Seleccione una fila para ver sus coordenadas y su línea de tiempo.'}
  }
 }
 function heading(r){
  return `<div class="dg-bar"><small>SOLICITUD · ${esc(r.solicitud||'Sin número')}</small>${badge(r.estado)}</div>
   <p>${esc([r.distrito,r.etapa].filter(Boolean).join(' · '))}</p>
   <div class="dg-location"><b>GPS del sector</b><br>${DukeGeo.text(r.geoSector)} ${DukeGeo.link(r.geoSector)}</div>`;
 }
 async function select(i,focus=true){
   if(busy||!current(seq)||!rows[i])return;
   const t=seq,r=rows[i],panel=$('detail');
   selected=i;highlight(i,focus);
   $('list').querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k?'true':'false'));
   const line=$('list').querySelector('[data-index="'+i+'"]');
   if(line)$('list').scrollTop=line.offsetTop;
   panel.innerHTML=heading(r)+'<p role="status"><i class="fa-solid fa-circle-notch fa-spin"></i> Consultando recorrido…</p>';
   if(focus&&!$('wide').open&&window.innerWidth<960)$('list').scrollIntoView({block:'start'});
   lock(true);
   try{
    const d=cache.get(r.id)||await fetchData(r.id,t);
    if(!current(t))return;
    if(String(d.expediente?.id)!==String(r.id)||!Array.isArray(d.eventos))throw Error('No se recibió el detalle del expediente seleccionado.');
    const redraw=DukeGeo.text(d.expediente.geoSector)!==DukeGeo.text(r.geoSector)||d.expediente.estado!==r.estado;
    if(redraw||['sector','solicitud','distrito'].some(k=>d.expediente[k]!==r[k])){
     rows[i]=d.expediente;renderList();
     if(redraw||d.expediente.sector!==r.sector)draw(t);
    }
    cache.set(r.id,d);
    const events=d.eventos;
    panel.innerHTML=heading(d.expediente)+'<div class="dg-bar"><h3>Línea de tiempo</h3>'+(events.length?'<button data-dg="toggle">Ver detalles</button>':'')+'</div>'+
      '<div class="dg-events">'+(events.map((e,j)=>{
        const info=Object.entries(e.detalle||{}).map(([k,v])=>'<div><b>'+esc(k)+'</b> · '+esc(v)+'</div>').join('');
        return `<details style="--dot:${color(e.estado)}" ${j===events.length-1?'open':''}><summary>${esc(e.etapa)}<small>${esc(date(e.fecha)||'Sin fecha')}${e.estado?' · '+esc(e.estado):''}</small></summary>
         <div><b>Responsable</b> · ${esc(e.usuario||'Sin registro')}${info}</div></details>`
      }).join('')||'<p>Sin movimientos registrados para este expediente.</p>')+'</div>';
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
