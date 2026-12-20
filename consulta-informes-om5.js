// DUKE OM5 · Consulta de documentos aprobados. Sin consultas al cargar la página.
(()=>{
'use strict';
const titles={campo:'Informe de campo',habitabilidad:'Informe de habitabilidad',tecnico:'Informe técnico'};
const formats={pdf:'PDF',docx:'Word',xlsx:'Excel'};
async function exportar(id,assignment,key,format,token){
 const res=await fetch('./elaboracion-om5.html?v=REV300',{cache:'no-store'});
 const html=res.ok?await res.text():'';
 if(!html.includes('content="REV300"')||!html.includes('exportarAprobado300'))throw Error('El generador de informes no está disponible. Actualice la página.');
 if(token!==window.hidraSessionToken)throw Error('La sesión cambió.');
 const frame=document.createElement('iframe');
 frame.name='consultaOM5300';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
 frame.style.cssText='position:fixed;left:-5000px;top:0;width:1000px;height:1100px;border:0;pointer-events:none';
 let timer;
 try{
  await new Promise((ok,fail)=>{
   timer=setTimeout(()=>fail(Error('No se pudo iniciar el generador.')),15000);
   frame.onload=()=>{if(frame.contentWindow?.exportarAprobado300)ok()};
   frame.srcdoc=html;document.body.appendChild(frame)
  });
  if(token!==window.hidraSessionToken)throw Error('La sesión cambió.');
  await frame.contentWindow.exportarAprobado300(id,assignment,key,format)
 }finally{clearTimeout(timer);setTimeout(()=>frame.remove(),1500)}
}
window.HDConsulta300=async(id,trigger,status,start)=>{
 if(document.getElementById('hdSmartReportModal'))return;
 const token=window.hidraSessionToken;
 if(!token||!window.HDInspecciones?.allowed())throw Error('Su perfil no tiene acceso a la consulta de informes OM5.');
 const data=await window.postGateway({action:'informesOM5279',op:'available300',id},95000);
 if(token!==window.hidraSessionToken||!trigger.isConnected)return;
 if(!data?.success||!Array.isArray(data.available))throw Error(data?.message||'No se pudo verificar la aprobación de los informes.');
 const keys=Object.keys(titles).filter(k=>data.available.includes(k));
 const modal=document.createElement('dialog');
 modal.id='hdSmartReportModal';modal.setAttribute('aria-labelledby','hdSmartReportTitle');
 const radios=(arr,name,options)=>arr.map((k,j)=>'<label><input type="radio" name="'+name+'" value="'+k+'" '+(j?'':'checked')+'>'+options[k]+'</label>').join('');
 modal.innerHTML=`<style>
 #hdSmartReportModal{width:min(480px,94vw);max-height:91dvh;padding:0;border:0;border-radius:14px;background:white;color:#17396f;margin:auto;box-shadow:0 14px 50px #071c3c55}
 #hdSmartReportModal::backdrop{background:rgba(7,28,60,.58)}
 #hdSmartReportModal .hd-smart-report-dialog{width:100%;box-sizing:border-box}
 #hdSmartReportModal label{display:flex;align-items:center;gap:8px;padding:11px;border:1px solid #cdd9e8;border-radius:8px;cursor:pointer;background:#f8fbff;font-weight:600}
 #hdSmartReportModal label:has(:checked){background:#e7f2ff;border-color:#155ab2;color:#104a90}
 #hdSmartReportModal input{margin:0;width:16px;height:16px}
 #hdSmartReportModal .formats300{display:flex;gap:7px;flex-wrap:wrap;margin-top:8px}
 #hdSmartReportModal .formats300 label{justify-content:center;flex:1;padding:10px 6px}
 #hdSmartReportModal button{cursor:pointer}
 </style><section class="hd-smart-report-dialog"><header><strong id="hdSmartReportTitle">Generar informe</strong><button type="button" aria-label="Cerrar" data-close>×</button></header><div class="hd-smart-report-content">
 ${keys.length?`<p>1. Seleccione el informe</p>${radios(keys,'doc300',titles)}
 <p style="margin:18px 0 4px;font-weight:700">2. Seleccione el formato</p><div class="formats300">${radios(Object.keys(formats),'fmt300',formats)}</div>
 <p class="hd-smart-report-hint">Solo se muestran informes finalizados y aprobados por supervisión.</p>`:'<p>No hay informes finalizados y aprobados disponibles para su consulta en este expediente.</p>'}
 <div role="status" class="hd-smart-report-status"></div>
 <footer><button type="button" data-close>${keys.length?'Cancelar':'Aceptar'}</button>${keys.length?'<button type="button" data-report-generate>Generar PDF</button>':''}</footer></div></section>`;
 document.body.appendChild(modal);
 const get=n=>modal.querySelector('input[name="'+n+'"]:checked').value;
 const btn=modal.querySelector('[data-report-generate]'),note=modal.querySelector('[role=status]');
 let busy=false;
 modal.oncancel=e=>{if(busy)e.preventDefault()};
 modal.onclose=()=>{modal.remove();trigger.focus()};
 modal.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(!busy)modal.close()});
 modal.onchange=()=>{btn.textContent='Generar '+formats[get('fmt300')];note.textContent=''};
 modal.showModal();modal.querySelector('input:checked')?.focus();
 if(!btn)return;
 btn.onclick=async()=>{
  if(busy)return;
  if(token!==window.hidraSessionToken){modal.close();return}
  const key=get('doc300'),fmt=get('fmt300');
  let popup=null;
  if(key==='campo'&&fmt==='pdf'){
   popup=window.open('about:blank','_blank');
   if(!popup){note.textContent='Permita las ventanas emergentes para generar el PDF.';return}
   popup.document.body.textContent='Preparando informe de campo…'
  }
  const finish=start(btn);if(!finish){popup?.close();return}
  busy=true;
  const lock=v=>modal.querySelectorAll('input,[data-close]').forEach(c=>c.disabled=v);
  lock(true);note.textContent='Verificando la conformidad y preparando el documento…';
  try{
   if(key==='campo'){
    const fresh=await window.postGateway({action:'informesOM5279',op:'available300',id},95000);
    if(token!==window.hidraSessionToken||!fresh?.success||fresh.assignment!==data.assignment||!fresh.available?.includes('campo'))throw Error('La inspección cambió. Cierre esta ventana y vuelva a consultar el expediente.');
    await window.HDInspecciones.generateReportFromSearch(id,fmt,popup,data.assignment);
   }
   else await exportar(id,data.assignment,key,fmt,token);
   status(titles[key]+' · '+formats[fmt]+' preparado.');modal.close()
  }catch(err){
   if(popup&&!popup.closed)popup.close();
   note.textContent=err.message||'No se pudo preparar el documento.';status(note.textContent,true)
  }finally{lock(false);finish();busy=false}
 }
};
})();
