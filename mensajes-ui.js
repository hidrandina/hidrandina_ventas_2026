/* REV171: presentación corporativa de resultados; no realiza peticiones. */
(function(){'use strict';
 const types={confirm:['Confirmar operación','Por confirmar','#1555a8','?'],prompt:['Información requerida','Por confirmar','#1555a8','i'],success:['Operación satisfactoria','Completado','#25834c','✓'],warning:['Advertencia','Parcial','#95671b','!'],error:['Operación no concluida','No concluido','#c13535','×'],uncertain:['Resultado no confirmado','Sin confirmar','#95671b','!'],info:['Información','Informativo','#1555a8','i'],cancel:['Operación cancelada','Cancelado','#64748b','–']};
 const wording=new Map([['Documento guardado en Google Sheets','Documento registrado correctamente.'],['Adjunto guardado correctamente en Google Drive','Archivo adjuntado correctamente.'],['PDF adjuntado correctamente.','Archivo adjuntado correctamente.'],['Bibliotecas Excel no disponibles.','No fue posible generar el archivo Excel. Intente nuevamente.'],['Sistema ocupado.','El sistema está ocupado. Intente nuevamente.'],['Sesión finalizada. Vuelve a ingresar.','La sesión ha finalizado. Inicie sesión nuevamente.'],['No tienes acceso a Gestión de Inspecciones OM5.','No dispone de acceso a Gestión de inspecciones OM5.']]);
 const professional=v=>wording.get(String(v??''))??String(v??'');
 let current=null, queue=[];
 function next(){if(current||!queue.length)return;const n=queue.shift(),cfg=types[n.type]||types.info;let d;
  try{d=document.createElement('dialog');d.id='hd171Notice';d.setAttribute('aria-labelledby','hd171Title');d.setAttribute('aria-describedby','hd171Text');d.style.cssText='width:min(440px,calc(100vw - 28px));max-height:85vh;overflow:auto;padding:0;border:1px solid #ccd7e5;border-radius:9px;background:#fff;color:#17396f;box-shadow:0 18px 50px #102b5455;font-family:inherit;font-size:13px;line-height:1.5;box-sizing:border-box';
   d.innerHTML='<style>#hd171Notice::backdrop{background:#102b5488}#hd171Notice button:focus-visible{outline:3px solid #8cb8ef;outline-offset:2px}</style><header style="display:flex;gap:10px;align-items:center;padding:12px 16px;color:white"><span aria-hidden="true" style="font-size:22px;font-weight:bold"></span><strong id="hd171Title" style="flex:1;font-size:16px"></strong><button type="button" aria-label="Cerrar" style="border:0;background:transparent;color:white;font-size:22px;cursor:pointer">×</button></header><section style="padding:18px;overflow-wrap:anywhere"><div id="hd171Text" style="font-weight:600;white-space:pre-wrap"></div><div data-detail style="white-space:pre-wrap;color:#52647e;margin-top:8px"></div><div style="display:flex;justify-content:space-between;gap:12px;background:#f1f5f9;padding:10px;margin-top:15px;border-radius:4px"><span>Resultado del proceso:</span><strong data-result></strong></div></section><footer style="background:#f1f5f9;padding:10px 16px;display:flex;justify-content:flex-end"><button type="button" autofocus style="background:#1555a8;color:white;border:0;border-radius:8px;padding:10px 22px;min-height:40px;font-weight:600;cursor:pointer">Aceptar</button></footer>';
   d.querySelector('header').style.background=cfg[2];d.querySelector('header span').textContent=cfg[3];d.querySelector('#hd171Title').textContent=cfg[0];d.querySelector('#hd171Text').textContent=n.message;const detail=d.querySelector('[data-detail]');detail.textContent=n.detail;detail.hidden=!n.detail;const result=d.querySelector('[data-result]');result.textContent=cfg[1];result.style.color=cfg[2];
   let answer=n.type==='prompt'?null:false;const interactive=!!n.resolve,footer=d.querySelector('footer'),ok=footer.querySelector('button');let input;
   if(interactive){const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';cancel.style.cssText='border:1px solid #b9c9df;background:white;color:#17396f;border-radius:8px;padding:10px 16px;min-height:40px;margin-right:8px;cursor:pointer';footer.prepend(cancel);cancel.addEventListener('click',()=>d.close());ok.textContent=n.type==='prompt'?'Aceptar':'Confirmar';if(n.type==='confirm'&&/eliminar|borrar|anular/i.test(n.message)){ok.style.background='#ba3038';}ok.removeAttribute('autofocus');cancel.setAttribute('autofocus','');if(n.type==='prompt'){input=document.createElement('input');input.type='text';input.value=n.initial;input.setAttribute('aria-label','Valor del catálogo');input.style.cssText='display:block;box-sizing:border-box;width:100%;margin-top:12px;padding:9px;border:1px solid #b9c9df;border-radius:5px';detail.after(input);cancel.removeAttribute('autofocus');input.setAttribute('autofocus','');input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ok.click();}});}}
   ok.addEventListener('click',()=>{answer=input?input.value:true;d.close();});d.querySelector('header button').addEventListener('click',()=>d.close());d.addEventListener('close',()=>{d.remove();if(current?.node===d){current=null;n.resolve?.(answer);next();}},{once:true});document.body.appendChild(d);current={node:d,key:n.key,n};d.showModal();
  }catch(e){if(d)d.remove();current=null;try{if(n.resolve)n.resolve(n.type==='prompt'?window.prompt(n.message,n.initial):window.confirm(n.message));else window.alert(n.message+(n.detail?'\n'+n.detail:''));}catch(_){n.resolve?.(n.type==='prompt'?null:false);}next();}}
 function show(message,type='info',detail=''){try{const m=professional(message),a=String(detail??''),key=type+'|'+m+'|'+a;if(!m||current?.key===key||queue.some(n=>n.key===key))return;queue.push({message:m,type,detail:a,key});next();}catch(e){try{window.alert(String(message));}catch(_){}}}
 function clear(){for(const n of queue)n.resolve?.(n.type==='prompt'?null:false);queue=[];const d=current?.node;const n=current?.n;current=null;n?.resolve?.(n.type==='prompt'?null:false);if(d){try{d.close();}catch(_){}d.remove();}}
 function ask(message,type,initial=''){return new Promise(resolve=>{queue.push({message:professional(message),type,detail:'',initial:String(initial),resolve,key:null});next();});}

 // Solo para errores de lectura al abrir o descargar un adjunto de OM5 / UIA.
 // No consultar Drive, no modificar el vínculo ni inferir que fue eliminado.
 types.adjunto=['Archivo no disponible','No disponible','#955809','!'];
 types.accesoAdjunto=['Acceso restringido','Sin permiso','#955809','!'];
 function avisoAdjunto(error){
  const m=String(error?.message||error||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .toLowerCase().replace(/\s+/g,' ').trim();
  const historial='La información histórica del expediente se mantiene disponible para su consulta.';
  // Drive puede dar la misma respuesta al faltar el archivo o el acceso.
  const idAusente=/no item with (?:the )?(?:given |specified )?id|no se (?:ha )?(?:encontro|encontrado|encuentra|pudo encontrar|podido encontrar) (?:ningun |un |el )?(?:elemento|archivo|objeto) con (?:(?:el|la|ese|este|dicho) )?(?:id|identificador)|no existe ningun elemento con/.test(m);
  const permiso=/sin acceso|acceso (?:denegado|restringido)|no (?:tienes?|dispone de|cuenta con) (?:los )?(?:permisos?|acceso)|permisos insuficientes|access denied|permission denied|insufficient permissions|do not have permission/.test(m);
  if(permiso&&!idAusente&&!/not found|does not exist|no existe|no se (?:ha )?encontr/.test(m)){
   show('No dispone de permiso para abrir este archivo.','accesoAdjunto','Solicite acceso al responsable del expediente.');
   return true;
  }
  const ausente=/(?:archivo|adjunto|documento|imagen|evidencia) (?:(?:esta )?en la papelera|(?:ya )?no (?:esta )?disponible|no registrado|eliminado|no encontrado|ya no esta vinculada)|no se (?:ha )?(?:encontro|encontrado|encuentra|pudo encontrar|podido encontrar) (?:(?:el|la) )?(?:archivo|adjunto|imagen)|file (?:not found|does not exist|was not found|has been deleted|is in the trash)|requested entity was not found|cannot find file/.test(m);
  if(idAusente||ausente){
   const texto=idAusente||permiso?'No fue posible localizar el archivo o acceder a él en el repositorio digital.'
    :'El archivo solicitado ya no se encuentra disponible en el repositorio digital.';
   show(texto,'adjunto',
    (idAusente||permiso?'Si el archivo sigue en Drive, verifique los permisos de acceso.\n\n':'')+historial);
   return true;
  }
  // Un fallo interno de Drive es indeterminado. Mantener aparte red, sesión y validaciones.
  if(/getfilebyid|service (?:error|unavailable): drive|error de(?:l)? servicio: drive/.test(m)){
   show('No fue posible acceder al archivo en Google Drive. Intente nuevamente más tarde.','adjunto',historial);
   return true;
  }
  return false;
 }
 window.HDMensajes={show,clear,avisoAdjunto,confirm:message=>ask(message,'confirm'),prompt:(message,initial)=>ask(message,'prompt',initial)};
})();
