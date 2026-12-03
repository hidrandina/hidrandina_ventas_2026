/* Módulo independiente Cartas OM5. Requiere postGateway() y sesión del sistema. */
(function(){
'use strict';
const TYPES=[
 'Observación de expediente','Observaciones de campo',
 'Conformidad de ampliación individual','Derivación individual de expediente a Área Técnica',
 'Derivación masiva de expedientes a Área Técnica'
];
let model={expedientes:[],modalidades:[],historial:[]},selected=new Set(),type=1,previousSection=null;
const $=s=>document.querySelector(s);
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function api(action,extra={}){return postGateway({action,...extra});}
function open(){
 if(!window.hidraSessionToken) throw Error('Debes iniciar sesión.');
 const host=document.getElementById('hdCartasOM5Root'); if(!host) return;
 const sections=[...document.querySelectorAll('#hdMainContent > section')];
 previousSection=sections.find(x=>!x.hidden&&!x.classList.contains('hidden'))?.id||null;
 sections.forEach(x=>{if(x!==host)x.classList.add('hidden');});
 host.hidden=false; load();
}
async function load(){
 const host=$('#hdCartasOM5Root'); host.innerHTML='<div class="hdc-loading">Consultando expedientes OM5…</div>';
 try{const r=await api('hdCartasOM5Read');if(!r||!r.success)throw Error(r?.message||r?.error||'No se pudo consultar OM5.');model=r;render();}
 catch(e){host.innerHTML='<div class="hdc-error">'+esc(e.message||e)+'</div>';}
}
function render(){
 const host=$('#hdCartasOM5Root');
 const modes=model.modalidades||[];
 host.innerHTML=`<section class="hdc-panel"><header class="hdc-head"><div><small>HIDRANDINA · SUPERVISIÓN OM5</small><h2>Emisión de cartas OM5</h2></div><button id="hdcClose" class="hdc-btn hdc-light">Cerrar</button></header>
 <label>Tipo de carta</label><select id="hdcType">${TYPES.map((x,i)=>`<option value="${i+1}" ${type===i+1?'selected':''}>${i+1}. ${esc(x)}</option>`).join('')}</select>
 <div id="hdcSelection"></div><div class="hdc-grid"><div><label>Destinatario</label><select id="hdcDest"></select></div><div><label>Referencia (opcional)</label><input id="hdcRef" maxlength="500" placeholder="Documento de referencia"></div></div>
 <label>Asunto</label><input id="hdcSubject" maxlength="500">
 <div id="hdcObsWrap"><label>Observaciones (solo texto; no se insertan fotografías)</label><textarea id="hdcObs" rows="4" maxlength="5000"></textarea></div>
 <div id="hdcMassWrap"><label>Presentación de la relación</label><select id="hdcPresentation"><option value="anexo">Relación en anexo</option><option value="tabla">Tabla en la carta</option></select></div>
 <div class="hdc-note">Firmante fijo: <strong>GERENCIA COMERCIAL</strong>. Las cartas no incluyen fotografías.</div>
 <div class="hdc-actions"><button id="hdcPreview" class="hdc-btn hdc-light">Vista previa</button><button id="hdcEmit" class="hdc-btn hdc-primary">Generar Word</button></div><div id="hdcStatus" aria-live="polite"></div></section>`;
 $('#hdcType').onchange=e=>{type=Number(e.target.value);selected.clear();renderSelection();setDefaults();};
 $('#hdcClose').onclick=()=>{host.hidden=true;document.querySelectorAll('#hdMainContent > section').forEach(x=>x.classList.add('hidden'));if(previousSection)document.getElementById(previousSection)?.classList.remove('hidden');else document.getElementById('tab-ejecutivo')?.classList.remove('hidden');};
 $('#hdcPreview').onclick=preview;
 $('#hdcEmit').onclick=emit;
 renderSelection();setDefaults();
}
function setDefaults(){
 const dest=$('#hdcDest'), defaults=type<=2?'Responsable del expediente':'Gerencia Técnica';
 dest.innerHTML=['Gerencia Técnica','Responsable del expediente'].map(x=>`<option ${x===defaults?'selected':''}>${x}</option>`).join('');
 $('#hdcSubject').value=['','Observaciones a la documentación del expediente','Observaciones identificadas durante la inspección de campo','Conformidad de expediente para ampliación de redes','Derivación de expediente para evaluación y programación','Derivación de expedientes conformes para programación'][type];
 $('#hdcObsWrap').hidden=!(type===1||type===2);$('#hdcMassWrap').hidden=type!==5;
}
function renderSelection(){
 const box=$('#hdcSelection');if(!box)return;
 if(type===5){
  const mode=model.modalidades[0]||'';
  box.innerHTML=`<label>Modalidad (catálogo OM5 dinámico)</label><select id="hdcMode">${model.modalidades.map(m=>`<option>${esc(m)}</option>`).join('')}</select><div class="hdc-list" id="hdcRows"></div>`;
  $('#hdcMode').onchange=()=>{selected.clear();drawRows();};drawRows();
 }else{
  box.innerHTML=`<label>Buscar expediente, sector o suministro</label><input id="hdcSearch" placeholder="Escriba para buscar…"><div class="hdc-list" id="hdcRows"></div><div id="hdcChosen" class="hdc-note">Seleccione un expediente.</div>`;
  $('#hdcSearch').oninput=drawRows;drawRows();
 }
}
function drawRows(){
 const box=$('#hdcRows');if(!box)return;
 if(type===5){
  const mode=$('#hdcMode').value,rows=model.expedientes.filter(x=>x.modalidad===mode&&!x.observado&&String(x.estado).toLowerCase().indexOf('observ')<0);
  if(!selected.size)rows.forEach(x=>selected.add(x.id));
  box.innerHTML=`<button type="button" class="hdc-btn hdc-light" id="hdcAll">Seleccionar todos / ninguno</button>`+rows.map(x=>`<label class="hdc-row"><input type="checkbox" data-id="${esc(x.id)}" ${selected.has(x.id)?'checked':''}><span><b>${esc(x.id)} · ${esc(x.sector)}</b><small>Suministro: ${esc(x.suministro)}</small></span></label>`).join('');
  box.querySelectorAll('[data-id]').forEach(c=>c.onchange=()=>c.checked?selected.add(c.dataset.id):selected.delete(c.dataset.id));
  $('#hdcAll').onclick=()=>{if(rows.every(x=>selected.has(x.id)))rows.forEach(x=>selected.delete(x.id));else rows.forEach(x=>selected.add(x.id));drawRows();};
 }else{
  const q=($('#hdcSearch').value||'').toLowerCase();
  const rows=model.expedientes.filter(x=>(type<=2||!x.observado)&&[x.id,x.sector,x.suministro].join(' ').toLowerCase().includes(q)).slice(0,40);
  box.innerHTML=rows.map(x=>`<button type="button" class="hdc-result" data-id="${esc(x.id)}"><b>${esc(x.id)} · ${esc(x.sector)}</b><small>Suministro ${esc(x.suministro)} · ${esc(x.estado)}</small></button>`).join('')||'<small>No hay coincidencias.</small>';
  box.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{selected=new Set([b.dataset.id]);$('#hdcChosen').textContent='Seleccionado: '+b.dataset.id;});
 }
}
function payload(){
 const ids=[...selected], mode=type===5?$('#hdcMode').value:'';
 return {action:'hdCartasOM5Emit',datos:JSON.stringify({tipo:type,destinatario:$('#hdcDest').value,referencia:$('#hdcRef').value,asunto:$('#hdcSubject').value,observaciones:$('#hdcObs')?.value||'',modalidad:mode,expedientes:ids})};
}
function preview(){
 const p=payload(),d=JSON.parse(p.datos);$('#hdcStatus').textContent=`Vista previa: ${TYPES[type-1]}. Destinatario: ${d.destinatario}. Expedientes: ${d.expedientes.length}. Firmante: GERENCIA COMERCIAL. Sin fotografías.`;
}
async function emit(){
 const btn=$('#hdcEmit'),status=$('#hdcStatus');btn.disabled=true;status.textContent='Generando documento Word…';
 try{const r=await api('hdCartasOM5Emit',{datos:payload().datos});if(!r||!r.success)throw Error(r?.message||r?.error||'No se pudo generar la carta.');status.innerHTML=`Carta ${esc(r.id)} generada. <a href="${esc(r.url)}" target="_blank" rel="noopener">Abrir Word</a>`;}
 catch(e){status.textContent=e.message;}finally{btn.disabled=false;}
}
window.HDCartasOM5={open,load};
})();
