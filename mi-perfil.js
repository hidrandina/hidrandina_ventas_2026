/* HIDRANDINA — Mi perfil: módulo autónomo, solo lectura. */
(function(){
'use strict';
const badge=document.getElementById('userSessionBadge'); if(!badge)return;
const signed=()=>document.body.dataset.hdAuthState==='app'&&!!window.hidraSessionToken;
const wrap=document.createElement('div'); wrap.id='hdCuentaWrap'; badge.before(wrap); wrap.append(badge);
badge.setAttribute('role','button');badge.tabIndex=0;badge.setAttribute('aria-haspopup','menu');badge.setAttribute('aria-expanded','false');badge.title='Mi cuenta';
const style=document.createElement('style');style.textContent=`
#hdCuentaWrap{position:relative;min-width:0} #hdCuentaWrap #userSessionBadge{cursor:pointer} #hdCuentaWrap #userSessionBadge:after{content:' ▾'}
#hdCuentaMenu[hidden],#hdCuentaPerfil[hidden]{display:none!important}
#hdCuentaMenu{position:absolute;right:0;top:calc(100% + 8px);width:225px;background:white;color:#142b56;border:1px solid #cbdcf5;border-radius:12px;box-shadow:0 12px 30px #081a4733;padding:8px;z-index:100}
#hdCuentaMenu button{display:block;width:100%;text-align:left;padding:11px;border-radius:8px;font-weight:700;font-size:13px}#hdCuentaMenu button:hover{background:#e9f1ff;color:#1455c8}
#hdCuentaPerfil{position:fixed;inset:0;z-index:239;background:#071b3dcc;display:grid;place-items:center;padding:14px;color:#142b56}
#hdCuentaPerfil section{width:min(480px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:18px;border:1px solid #d4e3fa;box-shadow:0 24px 70px #071b3d66}
#hdCuentaPerfil header{background:linear-gradient(112deg,#08183f,#0a3c86,#0756af);color:white;padding:18px;display:flex;align-items:center;justify-content:space-between;font-weight:800}
#hdCuentaPerfil dl{padding:18px;display:grid;grid-template-columns:1fr 1.4fr;gap:14px;font-size:13px}#hdCuentaPerfil dt{font-weight:700}#hdCuentaPerfil dd{overflow-wrap:anywhere;margin:0}
#hdCuentaPerfil footer{padding:18px;border-top:1px solid #dce6f3;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}#hdCuentaPerfil footer button{padding:10px 14px;border-radius:10px;font-weight:700;border:1px solid #cbdcf5}#hdCuentaPerfil [data-change]{background:#1455c8;color:white}
#hdCuentaPerfil [data-status]{padding:12px 18px;font-size:13px} #hdCuentaWrap button:focus-visible,#hdCuentaPerfil button:focus-visible{outline:2px solid #347ac8;outline-offset:2px}
`;document.head.append(style);
const menu=document.createElement('div');menu.id='hdCuentaMenu';menu.hidden=true;menu.innerHTML='<button type="button" data-profile><i class="fa-solid fa-user mr-2"></i> Mi perfil</button><button type="button" data-change><i class="fa-solid fa-key mr-2"></i> Cambiar contraseña</button>';wrap.append(menu);
const modal=document.createElement('div');modal.id='hdCuentaPerfil';modal.hidden=true;modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="hdCuentaTitle"><header><h2 id="hdCuentaTitle"><i class="fa-solid fa-user-shield mr-2"></i> Mi perfil</h2><button type="button" data-close aria-label="Cerrar">×</button></header><p data-status role="status"></p><dl hidden><dt>Nombre</dt><dd data-field="nombre"></dd><dt>Usuario</dt><dd data-field="usuario"></dd><dt>Perfil</dt><dd data-field="tipo"></dd><dt>Correo institucional</dt><dd data-field="correoInstitucional"></dd><dt>Estado</dt><dd data-field="estado"></dd></dl><footer><button type="button" data-close>Cerrar</button><button type="button" data-change>Cambiar contraseña</button></footer></section>';document.body.append(modal);
let seq=0;const q=s=>modal.querySelector(s);
function hideMenu(){menu.hidden=true;badge.setAttribute('aria-expanded','false');}
function close(){seq++;modal.hidden=true;q('dl').hidden=true;modal.querySelectorAll('[data-field]').forEach(el=>el.textContent='');q('[data-status]').textContent='';}
function toggle(){if(!signed())return;menu.hidden=!menu.hidden;badge.setAttribute('aria-expanded',String(!menu.hidden));}
function change(){hideMenu();close();if(signed())window.HDCambioClave.open();}
async function profile(){hideMenu();if(!signed())return;close();const n=++seq,t=window.hidraSessionToken;modal.hidden=false;q('[data-status]').textContent='Consultando perfil…';q('[data-close]').focus();try{const r=await window.postGateway({action:'hdMiPerfil'});if(n!==seq||t!==window.hidraSessionToken||!signed())return;const d=r.perfil;if(!d)throw Error('Respuesta sin perfil.');modal.querySelectorAll('[data-field]').forEach(el=>el.textContent=d[el.dataset.field]||'No registrado');q('dl').hidden=false;q('[data-status]').textContent='';}catch(e){if(n===seq&&signed())q('[data-status]').textContent=e.message||'No se pudo consultar el perfil.';}}
badge.addEventListener('click',toggle);badge.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle();}});menu.querySelector('[data-profile]').onclick=profile;menu.querySelector('[data-change]').onclick=change;q('[data-change]').onclick=change;modal.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>{close();badge.focus();});document.addEventListener('click',e=>{if(!wrap.contains(e.target))hideMenu();if(e.target===modal)close();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideMenu();if(!modal.hidden)close();}});new MutationObserver(()=>{if(!signed()){hideMenu();close();}}).observe(document.body,{attributes:true,attributeFilter:['data-hd-auth-state']});
})();
