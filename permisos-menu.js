/* REV215: menú por perfil autenticado. No sustituye las autorizaciones operativas. */
(function(){'use strict';
const $=id=>document.getElementById(id), tabs=['ejecutivo','documentos','om5','revision-om5','inspecciones-om5','cartas-om5','uia','ocr','dashboard','dash-ampl','dash-insp-om5','reportes','calculo-caida-tension','personal','catalogos','copias','geo-om5','adicionales-om5'];
const extra={tray:'hdBandeja195Launch',obs:'hdObs193Launch',memo:'hdMemoLaunch',roles:'hdRoles208Launch',config:'hdMenuConfig',firma:'firma188Profile',salir:'hdMenuSalir'};
const all=[...tabs,...Object.keys(extra)];let snapshot=null,owner='';
function role(){return typeof currentUser!=='undefined'&&currentUser?hdCanonRolJS_(currentUser.tipo):'';}
function signed(){return !!role()&&!!window.hidraSessionToken&&document.body.dataset.hdAuthState==='app';}
function allowed(id){if(!signed())return false;if(id==='salir')return true;if(id==='adicionales-om5')return allowed('om5')&&role()!=='Operador Montaje OM5';if(id==='geo-om5')return allowed('obs')&&allowed('inspecciones-om5')&&!!window.HDInspecciones?.allowed();if(id==='cartas-om5')return ['Administrador','Administrador OM5','Asistente OM5','Operador OM5','Operador Documentos/OM5/UIA','Asistente Documentos/OM5/UIA'].includes(role());if(id==='calculo-caida-tension')return true;if(id==='revision-om5')return ['Administrador','Administrador OM5','Asistente Documentos/OM5/UIA'].includes(role())&&allowed('om5');if(role()==='Administrador')return all.includes(id);return owner===window.hidraSessionToken&&snapshot?.role===role()&&snapshot.allowed.includes(id);}
/* REV216: Solo presentación y bloqueo de los botones del menú lateral.
   El servidor y HDMenu214.allowed siguen decidiendo los permisos. */
const hdMenuVisualStyle=document.createElement('style');
hdMenuVisualStyle.id='hd216-disabled-menu-only';
hdMenuVisualStyle.textContent=`
/* Se aplica exclusivamente al menú izquierdo y únicamente con sesión activa.
   Sobrescribe el display:none de hd214-menu-style sin modificar index.html. */
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied],
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied][hidden],
html body[data-hd-auth-state="app"] #hdExecutiveSidebar #tab-btn-inspecciones-om5[data-hd214-denied],
html body[data-hd-auth-state="app"] #hdExecutiveSidebar #tab-btn-dash-insp-om5[data-hd214-denied] {
 display:flex!important;visibility:visible!important;opacity:.82!important;
 background:#18283f!important;color:#94a3b8!important;
 border:1px solid #32455f!important;box-shadow:none!important;
 cursor:not-allowed!important;pointer-events:none!important;
}
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied] i,
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied] span {
 color:#94a3b8!important;
}
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied]:hover,
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item[data-hd214-denied].hd-side-active {
 background:#18283f!important;color:#94a3b8!important;box-shadow:none!important;
}
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item:not([data-hd214-denied]):not([hidden]) {
 display:flex!important;visibility:visible!important;
}
html body[data-hd-auth-state="app"] #hdExecutiveSidebar button.hd-side-item .hd216-lock {
 margin-left:auto;color:#94a3b8!important;font-size:12px;flex-shrink:0;
}
`;
document.head.appendChild(hdMenuVisualStyle);
function show(el,ok){
 if(!el)return;
 el.toggleAttribute('data-hd214-denied',!ok);
 /* Nunca alterar el estado disabled de otras pantallas ni módulos. */
 if(!el.closest?.('#hdExecutiveSidebar')||el.tagName!=='BUTTON')return;
 if(!ok){
  if(!el.disabled){el.disabled=true;el.setAttribute('data-hd216-owned-disabled','');}
  el.setAttribute('aria-disabled','true');el.setAttribute('title','Sin permiso para esta opción');
  if(!el.querySelector('.hd216-lock')){
   const icon=document.createElement('i');icon.className='fa-solid fa-lock hd216-lock';
   icon.setAttribute('aria-hidden','true');el.appendChild(icon);
  }
  el.classList.remove('hd-side-active');
 }else{
  if(el.hasAttribute('data-hd216-owned-disabled')){
   el.disabled=false;el.removeAttribute('data-hd216-owned-disabled');
  }
  el.removeAttribute('aria-disabled');
  if(el.getAttribute('title')==='Sin permiso para esta opción')el.removeAttribute('title');
  el.querySelector('.hd216-lock')?.remove();
 }
}

function sync(){
 for(const k of tabs){show($('tab-btn-'+k),allowed(k));document.querySelectorAll('[data-mobile-tab="'+k+'"]').forEach(e=>show(e,allowed(k)));}
 for(const [k,id] of Object.entries(extra))show($(id),allowed(k));
 show($('hdOM5Group197'),['om5','inspecciones-om5','obs','memo'].some(allowed));
 const headings=$('hdExecutiveSidebar')?.querySelectorAll('.hd-side-heading')||[];
 const headingRules={
  'OPERACIONES':['documentos','om5','inspecciones-om5','obs','memo','uia','ocr'],
  'ANÁLISIS':['dashboard','dash-ampl','dash-insp-om5','reportes'],
  'HERRAMIENTA':['calculo-caida-tension'],
  'ADMINISTRACIÓN':['personal','roles','catalogos','copias','config']
 };
 headings.forEach(h=>{
  const label=String(h.textContent||'').trim().toLocaleUpperCase('es-PE');
  const keys=headingRules[label];
  if(keys)show(h,keys.some(allowed));
 });
 for(const [id,k] of [['hdKpiDocCard','documentos'],['hdKpiOM5Card','om5'],['hdKpiUIACard','uia'],['hdExecBackup','copias']])show($(id),allowed(k));
 show($('hdExecDocChart')?.closest('article'),allowed('documentos'));show($('hdExecOM5Chart')?.closest('article'),allowed('om5'));
 const writable=signed()&&!['Visitante documento','Visitante OM5','Operador Montaje OM5'].includes(role());
 document.querySelectorAll('#tab-ejecutivo [data-hd-doc-action]').forEach(e=>show(e,writable&&allowed('documentos')));
 document.querySelectorAll('#tab-ejecutivo [data-hd-ampl-action]').forEach(e=>show(e,writable&&allowed(e.getAttribute('onclick')?.includes("'UIA'")?'uia':'om5')));
 for(const k of ['ocr','reportes'])show(document.querySelector('#tab-ejecutivo .hd-quick-links button[onclick="switchTab(\''+k+'\')"]'),allowed(k));
 show($('btnNuevoDocHeader'),writable&&allowed('documentos'));
 const q=document.querySelector('#tab-ejecutivo .hd-quick-links');if(q)show(q,Array.from(q.querySelectorAll('button')).some(e=>!e.hasAttribute('data-hd214-denied')));
 const status=$('hdProfile215Status');if(status){const msg=signed()&&(snapshot?.error||(!snapshot&&role()!=='Administrador'?'No se recibió el perfil de acceso. Verifique la versión del servidor.':''));status.textContent=msg||'';status.hidden=!msg;}
}
function accept(p){owner=window.hidraSessionToken||'';snapshot=p&&Array.isArray(p.allowed)&&p.role===role()?{role:p.role,allowed:p.allowed.filter(k=>all.includes(k)),error:p.error}:null;sync();}
function clear(){snapshot=null;owner='';sync();}
function openInitial(){const k=tabs.find(allowed);if(k)return switchTab(k);document.querySelectorAll('#hdMainContent > section').forEach(e=>e.classList.add('hidden'));}
function reconcile(){if(!signed())return;const active=tabs.find(k=>!$('tab-'+k)?.classList.contains('hidden')&&$('tab-'+k));if(!active||!allowed(active)){if(active)$('tab-'+active)?.classList.add('hidden');openInitial();}}
// Protect modal shortcuts as well as ordinary navigation; existing modules retain their own checks.
document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(!b)return;
 if(b.closest?.('#hdExecutiveSidebar')&&b.hasAttribute('data-hd214-denied')){
  e.preventDefault();e.stopImmediatePropagation();return;
 }
 const entry=Object.entries(extra).find(([k,id])=>id===b.id);
 if(entry&&!allowed(entry[0])){e.preventDefault();e.stopImmediatePropagation();}
},true);
window.HDMenu214={sync,accept,clear,canTab:allowed,openInitial,reconcile};sync();
})();
