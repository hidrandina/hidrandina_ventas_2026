/* REV215: menú por perfil autenticado. No sustituye las autorizaciones operativas. */
(function(){'use strict';
const $=id=>document.getElementById(id), tabs=['ejecutivo','documentos','om5','inspecciones-om5','uia','ocr','dashboard','dash-ampl','dash-insp-om5','reportes','personal','catalogos','copias'];
const extra={tray:'hdBandeja195Launch',obs:'hdObs193Launch',memo:'hdMemoLaunch',roles:'hdRoles208Launch',config:'hdMenuConfig',firma:'firma188Profile',salir:'hdMenuSalir'};
const all=[...tabs,...Object.keys(extra)];let snapshot=null,owner='';
function role(){return typeof currentUser!=='undefined'&&currentUser?hdCanonRolJS_(currentUser.tipo):'';}
function signed(){return !!role()&&!!window.hidraSessionToken&&document.body.dataset.hdAuthState==='app';}
function allowed(id){if(!signed())return false;if(id==='salir')return true;if(role()==='Administrador')return all.includes(id);return owner===window.hidraSessionToken&&snapshot?.role===role()&&snapshot.allowed.includes(id);}
function show(el,ok){if(el)el.toggleAttribute('data-hd214-denied',!ok);}
function sync(){
 for(const k of tabs){show($('tab-btn-'+k),allowed(k));document.querySelectorAll('[data-mobile-tab="'+k+'"]').forEach(e=>show(e,allowed(k)));}
 for(const [k,id] of Object.entries(extra))show($(id),allowed(k));
 show($('hdOM5Group197'),['om5','inspecciones-om5','obs','memo'].some(allowed));
 const headings=$('hdExecutiveSidebar')?.querySelectorAll('.hd-side-heading')||[];
 [['documentos','om5','inspecciones-om5','obs','memo','uia','ocr'],['dashboard','dash-ampl','dash-insp-om5','reportes'],['personal','roles','catalogos','copias','config']].forEach((keys,i)=>show(headings[i],keys.some(allowed)));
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
document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(!b)return;const entry=Object.entries(extra).find(([k,id])=>id===b.id);if(entry&&!allowed(entry[0])){e.preventDefault();e.stopImmediatePropagation();}},true);
window.HDMenu214={sync,accept,clear,canTab:allowed,openInitial,reconcile};sync();
})();
