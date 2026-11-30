/* REV224 — módulo autónomo. No guarda contraseñas en almacenamiento local. */
(()=>{'use strict';
const launch=document.getElementById('hd224ChangeKey');if(!launch)return;
const dialog=document.createElement('dialog');dialog.id='hd224Dialog';dialog.setAttribute('aria-labelledby','hd224Title');
dialog.innerHTML=`<div class="hd224Head" id="hd224Title"><i class="fa-solid fa-key" aria-hidden="true"></i> Cambiar mi contraseña</div>
<form id="hd224Form" autocomplete="off">
<label for="hd224Current">Contraseña actual</label><input id="hd224Current" type="password" autocomplete="current-password" maxlength="256" required>
<label for="hd224New">Nueva contraseña</label><input id="hd224New" type="password" autocomplete="new-password" maxlength="20" required>
<label for="hd224Confirm">Confirmar nueva contraseña</label><input id="hd224Confirm" type="password" autocomplete="new-password" maxlength="20" required>
<label class="hd224Show"><input id="hd224Show" type="checkbox"> Mostrar contraseñas</label>
<div class="hd224Rules"><strong>Requisitos de seguridad</strong><div id="hd224Rules"></div></div>
<div id="hd224Status" role="status" aria-live="polite"></div>
<div class="hd224Actions"><button type="button" id="hd224Cancel"><i class="fa-solid fa-xmark" aria-hidden="true"></i> Cancelar</button><button type="submit" id="hd224Submit" disabled><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Guardar contraseña</button></div></form>`;
document.body.appendChild(dialog);
const $=id=>document.getElementById(id), form=$('hd224Form'),actual=$('hd224Current'),nueva=$('hd224New'),conf=$('hd224Confirm'),show=$('hd224Show'),submit=$('hd224Submit'),cancel=$('hd224Cancel'),status=$('hd224Status'),rules=$('hd224Rules');
let busy=false,tokenAtOpen=null;
const checks=()=>[[nueva.value.length>=4&&nueva.value.length<=20&&!/\s/.test(nueva.value),'Entre 4 y 20 caracteres, sin espacios'],[/[A-Z]/.test(nueva.value),'Una letra mayúscula'],[/[a-z]/.test(nueva.value),'Una letra minúscula'],[/\d/.test(nueva.value),'Un número'],[/[^A-Za-z0-9\s]/.test(nueva.value),'Un carácter especial'],[!!nueva.value&&nueva.value===conf.value,'Las nuevas contraseñas coinciden'],[!!actual.value&&!!nueva.value&&actual.value!==nueva.value,'Diferente de la contraseña actual']];
function validate(){const c=checks();rules.replaceChildren(...c.map(([ok,label])=>{const d=document.createElement('div');d.dataset.ok=String(ok);d.textContent=(ok?'✓ ':'○ ')+label;return d;}));submit.disabled=busy||!actual.value||!c.every(x=>x[0]);return !submit.disabled;}
function reset(){form.reset();for(const input of [actual,nueva,conf])input.type='password';status.textContent='';validate();}
function setBusy(v){busy=v;for(const x of [actual,nueva,conf,show,cancel])x.disabled=v;validate();}
function sync(){const on=document.body.dataset.hdAuthState==='app'&&!!window.hidraSessionToken;launch.hidden=!on;if(dialog.open&&!busy&&(!on||tokenAtOpen!==window.hidraSessionToken)){dialog.close();reset();}}
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-hd-auth-state']});sync();
launch.addEventListener('click',()=>{if(!window.hidraSessionToken||document.body.dataset.hdAuthState!=='app'||dialog.open)return;tokenAtOpen=window.hidraSessionToken;reset();dialog.showModal();actual.focus();});
form.addEventListener('input',()=>{if(!busy){status.textContent='';validate();}});
show.addEventListener('change',()=>{for(const x of [actual,nueva,conf])x.type=show.checked?'text':'password';});
cancel.addEventListener('click',()=>{if(!busy){dialog.close();reset();}});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>{if(!busy)reset();});
form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!validate()||tokenAtOpen!==window.hidraSessionToken)return;setBusy(true);status.textContent='Verificando y actualizando la contraseña…';try{
 await window.postGateway({action:'hdChangeOwnPassword224',claveActual:actual.value,claveNueva:nueva.value,confirmacion:conf.value},95000,{sessionToken:tokenAtOpen});
 reset();dialog.close();if(tokenAtOpen===window.hidraSessionToken){await logoutSession();hdAviso171_('Contraseña actualizada. Inicie sesión con su nueva contraseña.','success');}
 }catch(err){if(tokenAtOpen!==window.hidraSessionToken){dialog.close();reset();}else if(!err?.respuestaServidor){status.textContent='No se pudo confirmar el cambio. Cierre sesión y pruebe primero la nueva contraseña antes de repetir la operación.';actual.value='';nueva.value='';conf.value='';}else{status.textContent=String(err.message||'No se pudo actualizar la contraseña.');actual.value='';}}
 finally{setBusy(false);sync();}
});
})();
