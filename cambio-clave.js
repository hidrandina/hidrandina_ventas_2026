/* HIDRANDINA REV216 — Cambio de contraseña de la cuenta autenticada.
 * Usa la sesión, el transporte POST y los mensajes institucionales existentes.
 * No persiste contraseñas ni interviene en módulos documentales/OM5/UIA.
 */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const token=()=>window.hidraSessionToken||'';
  const signed=()=>!!token()&&document.body.dataset.hdAuthState==='app';
  const policy=/^(?=.{4,20}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/;

  const style=document.createElement('style');
  style.id='hd216CambioClaveStyle';
  style.textContent=`
  #hd216Change[hidden],#hd216Change [hidden],#hdCambioClaveLaunch[hidden]{display:none!important}
  #hd216Change{position:fixed;inset:0;z-index:240;background:#071b3dcc;display:flex;align-items:center;justify-content:center;padding:14px;color:#17396f;font-family:inherit}
  #hd216Change .hd216-dialog{width:min(510px,100%);max-height:92dvh;overflow:auto;background:linear-gradient(145deg,#fff,#f8fbff);border:1px solid #d4e3fa;border-radius:18px;box-shadow:0 24px 70px #071b3d66}
  #hd216Change .hd216-head{display:flex;align-items:center;gap:12px;padding:17px 20px;background:linear-gradient(112deg,#08183f,#0a3c86 65%,#0756af);color:#fff}
  #hd216Change .hd216-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:#ffffff1c;border:1px solid #ffffff35;font-size:18px}
  #hd216Change h2{font-size:18px;font-weight:800;line-height:1.25;margin:0;color:white}
  #hd216Change .hd216-sub{font-size:11px;color:#d5e4fa;margin-top:4px}
  #hd216Change .hd216-close{margin-left:auto;border:1px solid #ffffff55;background:#ffffff15;color:white;border-radius:8px;padding:7px 10px;font-weight:700}
  #hd216Change .hd216-body{padding:20px;display:flex;flex-direction:column;gap:13px;font-size:13px}
  #hd216Change .hd216-field{display:flex;flex-direction:column;gap:6px;font-weight:700;color:#24456f}
  #hd216Change .hd216-inputwrap{display:flex;gap:7px}
  #hd216Change input{box-sizing:border-box;width:100%;min-width:0;border:1px solid #bfd1e8;border-radius:9px;background:#fff;color:#17396f;padding:11px 12px;min-height:43px;font:inherit;font-size:14px}
  #hd216Change input:focus-visible,#hd216Change button:focus-visible{outline:2px solid #347ac8;outline-offset:2px}
  #hd216Change .hd216-eye{flex:none;border:1px solid #bfd1e8;border-radius:9px;background:#f1f6fd;color:#1555a8;padding:0 13px}
  #hd216Change .hd216-policy{border:1px solid #d5e1ef;border-radius:9px;background:#f2f7fd;padding:11px 13px;color:#526984;font-size:12px;line-height:1.55}
  #hd216Change .hd216-policy strong{color:#17396f}
  #hd216Change .hd216-status{min-height:18px;color:#b93030;font-size:12px;white-space:pre-wrap}
  #hd216Change .hd216-actions{display:flex;justify-content:flex-end;gap:8px;padding-top:3px}
  #hd216Change .hd216-actions button{min-height:40px;border-radius:9px;padding:9px 15px;font:inherit;font-weight:700}
  #hd216Change .hd216-cancel{border:1px solid #b9cbe3;background:#fff;color:#17396f}
  #hd216Change .hd216-save{border:1px solid #1555a8;background:#1555a8;color:#fff}
  #hd216Change button:disabled{opacity:.55;cursor:not-allowed}
  #hd216Change .hd216-foot{border-top:1px solid #dce6f3;padding:11px 20px;color:#64748b;font-size:10px}
  @media(max-width:480px){#hd216Change{padding:8px}#hd216Change .hd216-body{padding:15px}#hd216Change .hd216-head{padding:14px}#hd216Change h2{font-size:16px}}
  `;
  document.head.appendChild(style);

  const modal=document.createElement('div');
  modal.id='hd216Change';
  modal.hidden=true;
  modal.innerHTML=`
   <section class="hd216-dialog" role="dialog" aria-modal="true" aria-labelledby="hd216Title">
    <header class="hd216-head">
     <span class="hd216-icon"><i class="fa-solid fa-key" aria-hidden="true"></i></span>
     <div><h2 id="hd216Title">Cambiar contraseña</h2><p class="hd216-sub">Seguridad de la cuenta HIDRANDINA</p></div>
     <button type="button" class="hd216-close" data-close>Cerrar ×</button>
    </header>
    <form class="hd216-body" autocomplete="off">
     <label class="hd216-field">Contraseña actual
      <div class="hd216-inputwrap"><input data-current type="password" autocomplete="current-password" maxlength="256" required><button type="button" class="hd216-eye" data-eye="current" aria-label="Mostrar contraseña actual"><i class="fa-solid fa-eye"></i></button></div>
     </label>
     <label class="hd216-field">Nueva contraseña
      <div class="hd216-inputwrap"><input data-new type="password" autocomplete="new-password" maxlength="20" required><button type="button" class="hd216-eye" data-eye="new" aria-label="Mostrar nueva contraseña"><i class="fa-solid fa-eye"></i></button></div>
     </label>
     <label class="hd216-field">Confirmar nueva contraseña
      <div class="hd216-inputwrap"><input data-confirm type="password" autocomplete="new-password" maxlength="20" required><button type="button" class="hd216-eye" data-eye="confirm" aria-label="Mostrar confirmación"><i class="fa-solid fa-eye"></i></button></div>
     </label>
     <div class="hd216-policy"><strong>La contraseña debe cumplir:</strong><br>• Entre 4 y 20 caracteres<br>• Una letra mayúscula y una minúscula<br>• Un número y un carácter especial<br>• Sin espacios</div>
     <p class="hd216-status" data-status role="status" aria-live="polite"></p>
     <div class="hd216-actions"><button type="button" class="hd216-cancel" data-cancel>Cancelar</button><button type="submit" class="hd216-save">Actualizar contraseña</button></div>
    </form>
    <footer class="hd216-foot"><i class="fa-solid fa-shield-halved"></i> La validación y actualización se realizan en el servidor.</footer>
   </section>`;
  document.body.appendChild(modal);

  const q=s=>modal.querySelector(s),form=q('form');
  let busy=false,owner='';
  function clearFields(){
    ['[data-current]','[data-new]','[data-confirm]'].forEach(s=>{const el=q(s);if(el)el.value='';});
    q('[data-status]').textContent='';
    modal.querySelectorAll('[data-eye]').forEach(b=>{
      const input=q('[data-'+b.dataset.eye+']');
      if(input)input.type='password';
      const icon=b.querySelector('i');if(icon)icon.className='fa-solid fa-eye';
    });
  }
  function close(){
    if(busy)return;
    clearFields();modal.hidden=true;owner='';
  }
  function open(){
    if(!signed()||busy)return;
    owner=token();clearFields();modal.hidden=false;
    setTimeout(()=>q('[data-current]').focus(),0);
  }

  window.HDCambioClave = Object.freeze({open});
  q('[data-close]').addEventListener('click',close);
  q('[data-cancel]').addEventListener('click',close);
  modal.addEventListener('click',e=>{if(e.target===modal)close();});
  modal.querySelectorAll('[data-eye]').forEach(b=>b.addEventListener('click',()=>{
    const input=q('[data-'+b.dataset.eye+']');
    input.type=input.type==='password'?'text':'password';
    b.setAttribute('aria-label',input.type==='text'?'Ocultar contraseña':'Mostrar contraseña');
    b.querySelector('i').className=input.type==='text'?'fa-solid fa-eye-slash':'fa-solid fa-eye';
  }));

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy)return;
    if(!signed()||owner!==token()){
      q('[data-status]').textContent='La sesión ya no está vigente. Vuelve a ingresar.';
      return;
    }
    const claveActual=q('[data-current]').value;
    const claveNueva=q('[data-new]').value;
    const confirmarClave=q('[data-confirm]').value;
    if(!claveActual||!claveNueva||!confirmarClave){
      q('[data-status]').textContent='Completa todos los campos.';return;
    }
    if(!policy.test(claveNueva)){
      q('[data-status]').textContent='La nueva contraseña no cumple la política indicada.';return;
    }
    if(claveNueva!==confirmarClave){
      q('[data-status]').textContent='La confirmación no coincide con la nueva contraseña.';return;
    }
    if(claveActual===claveNueva){
      q('[data-status]').textContent='La nueva contraseña debe ser diferente de la actual.';return;
    }
    if(typeof window.postGateway!=='function'||typeof window.logoutSession!=='function'){
      q('[data-status]').textContent='No está disponible el servicio de autenticación. Recarga la aplicación.';return;
    }

    busy=true;
    const submit=q('[type=submit]');
    submit.disabled=true;submit.textContent='Actualizando…';
    q('[data-status]').textContent='Verificando y actualizando la contraseña…';
    try{
      const result=await window.postGateway(
        {action:'hdCambioClave',claveActual,claveNueva,confirmarClave},
        60000
      );
      if(owner!==token())return;
      if(!result||!result.success)throw new Error(result?.message||'No se pudo actualizar la contraseña.');

      // Cerrar la sesión local después de la confirmación del servidor.
      // El servidor ya invalida la huella de las sesiones anteriores.
      modal.hidden=true;
      clearFields();
      busy=false;
      await window.logoutSession();
      const status=$('estadoLoginConexion');
      if(status)status.textContent='Contraseña actualizada. Ingresa con tu nueva contraseña.';
      if(typeof window.hdAviso171_==='function')
        window.hdAviso171_(result.message||'Contraseña actualizada. Inicia sesión nuevamente.','success');
    }catch(error){
      if(owner===token())q('[data-status]').textContent=error?.message||'No se pudo actualizar la contraseña.';
    }finally{
      busy=false;submit.disabled=false;submit.textContent='Actualizar contraseña';
    }
  });

  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!modal.hidden)close();
  });
  const observer=new MutationObserver(()=>{
    if(!signed()&&!modal.hidden){busy=false;clearFields();modal.hidden=true;owner='';}
  });
  observer.observe(document.body,{attributes:true,attributeFilter:['data-hd-auth-state']});
})();
