// Datos de sector compartidos por la ficha, consultas y generadores de informes.
window.DukeGeo=(()=>{
 'use strict';
 const title='Georreferenciación del sector';
 function sheetLinks(zip,index,data,headers,first,col){
  const j=headers.indexOf('Google Maps');if(j<0)return '';
  const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  let links='',rels='';
  data.forEach((row,i)=>{
   const target=String(row[j]||'');
   if(!/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=-?\d+\.\d+,-?\d+\.\d+$/.test(target))return;
   links+='<hyperlink ref="'+col(j)+(first+i)+'" r:id="geo'+i+'"/>';
   rels+='<Relationship Id="geo'+i+'" Type="'+ns+'/hyperlink" Target="'+target.replace('&','&amp;')+'" TargetMode="External"/>';
  });
  if(!links)return '';
  zip.file('xl/worksheets/_rels/sheet'+index+'.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels+'</Relationships>');
  return '<hyperlinks xmlns:r="'+ns+'">'+links+'</hyperlinks>';
 }
 const valid=g=>!!g&&Number.isFinite(g.lat)&&Number.isFinite(g.lon)&&Math.abs(g.lat)<=90&&Math.abs(g.lon)<=180;
 const url=g=>valid(g)?'https://www.google.com/maps/search/?api=1&query='+g.lat.toFixed(7)+','+g.lon.toFixed(7):'';
 const precision=g=>Number.isFinite(g?.accuracy)?'±'+g.accuracy+' m':'Manual';
 const text=g=>valid(g)?g.lat.toFixed(7)+', '+g.lon.toFixed(7)+' · '+precision(g):'Sin registrar';
 const link=g=>valid(g)?'<a href="'+url(g)+'" rel="noopener noreferrer" target="_blank" style="color:#155aaa;text-decoration:underline;font-weight:650">Ver en Google Maps ↗</a>':'';
 const summary=g=>'<h4 style="margin:12px 0 5px;font-weight:700">'+title+'</h4>'+text(g)+' '+link(g);
 const cols=g=>valid(g)?[g.lat.toFixed(7),g.lon.toFixed(7),precision(g),url(g)]:['','','',''];
 function field(g,edit,changed){
   const btn=(op,icon,label)=>'<button class="hdi-btn '+(op==='gps'?'':'hdi-outline')+'" data-hdi-act="geo-'+op+'" type="button"><i class="fa-solid fa-'+icon+'"></i> '+label+'</button>';
   return '<div data-geo-sector data-value="'+encodeURIComponent(JSON.stringify(g||null))+'" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">'+
    [['Latitud',valid(g)?g.lat.toFixed(7):'—'],['Longitud',valid(g)?g.lon.toFixed(7):'—'],['Precisión GPS',valid(g)?precision(g):'—']].map(([k,v])=>'<div style="min-width:90px;flex:1 1 110px"><b style="display:block;font-size:13px">'+k+'</b>'+v+'</div>').join('')+
    link(g)+(edit?'<div class="hdi-actions" style="margin:0;flex-wrap:wrap">'+btn('gps','location-crosshairs','Capturar GPS')+btn('edit','pen',valid(g)?'Editar':'Ingresar coordenadas')+(valid(g)?btn('delete','trash','Eliminar'):'')+'</div>':'')+
    '<small style="flex-basis:100%;color:#45617a" role="status">'+(changed?'Cambio pendiente. Pulse Guardar avance.':valid(g)?'Coordenadas del sector en grados decimales.':edit?'Opcional. Capture la ubicación cuando se encuentre en el sector.':'Sin ubicación registrada.')+'</small></div>';
 }
 function number(s,max){
   const v=s.trim().replace(',','.');
   return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)&&Math.abs(Number(v))<=max?+Number(v).toFixed(7):NaN;
 }
 function edit(g,capture){
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');
   dialog.className='dg-edit';
   dialog.setAttribute('aria-label',title);
   dialog.innerHTML='<form><h3>'+title+'</h3><div><p>Use grados decimales (WGS 84). En Perú, ambas coordenadas son negativas.</p>'+
    '<label>Latitud<input name="lat" placeholder="Ej. -8.115832" autocomplete="off" required></label>'+
    '<label>Longitud<input name="lon" placeholder="Ej. -79.029975" autocomplete="off" required></label>'+
    '<p role="status" aria-live="polite"></p><div class="dg-tools"><button type="button">Cancelar</button><button class="dg-blue">Aplicar</button></div></div></form>';
   document.body.append(dialog);
   const form=dialog.querySelector('form'),msg=form.querySelector('[role=status]'),apply=form.querySelector('.dg-blue');
   let result,acc=null;
   function display(p){
    form.lat.value=p.lat.toFixed(7);form.lon.value=p.lon.toFixed(7);acc=p.accuracy??null;
    msg.innerHTML=precision(p)+' · '+link(p);
   }
   if(valid(g)&&!capture)display(g);
   form.oninput=()=>{acc=null;msg.textContent='Edición manual. Verifique el signo de las coordenadas.'};
   form.querySelector('button').onclick=()=>dialog.close();
   dialog.onclose=()=>{dialog.remove();resolve(result)};
   form.onsubmit=e=>{
    e.preventDefault();if(apply.disabled)return;
    const p={lat:number(form.lat.value,90),lon:number(form.lon.value,180),accuracy:acc};
    if(!valid(p)){msg.textContent='Latitud entre −90 y 90. Longitud entre −180 y 180.';return}
    result=p;dialog.close();
   };
   dialog.showModal();
   if(!capture)return;
   const lock=v=>{form.lat.disabled=form.lon.disabled=apply.disabled=v};
   lock(true);msg.innerHTML='<i class="fa-solid fa-circle-notch fa-spin"></i> Obteniendo ubicación…';
   const fail=err=>{
    if(!dialog.open)return;
    lock(false);msg.textContent=(err?.code===1?'Permiso de ubicación denegado.':'No se pudo obtener la ubicación.')+' Puede ingresar las coordenadas manualmente o cancelar.';
   };
   try{
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
     if(!dialog.open)return;
     const p={lat:c.latitude,lon:c.longitude,accuracy:Number.isFinite(c.accuracy)?+c.accuracy.toFixed(1):null};
     if(!valid(p))return fail();
     lock(false);display(p);
     if(p.accuracy>100)msg.append(' · Precisión baja. Verifique el punto antes de aplicar.');
    },fail,{enableHighAccuracy:true,timeout:18000,maximumAge:0});
   }catch(e){fail(e)}
  })
 }
 return Object.freeze({sheetLinks,title,valid,url,precision,text,link,summary,cols,field,edit,number});
})();
