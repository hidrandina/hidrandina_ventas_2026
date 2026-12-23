/* REV215: catálogo de roles y matriz persistente. Exclusivo del Administrador general. */
(function(){'use strict';
const launch=document.getElementById('hdRoles208Launch');if(!launch)return;
const modal=document.createElement('div');modal.id='hdRoles215';modal.hidden=true;
modal.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="hdR215Title"><header><div><strong id="hdR215Title"><i class="fa-solid fa-user-shield"></i> Gestión de roles y permisos</strong><small>Administración de perfiles de acceso</small></div><button type="button" data-close>Cerrar ×</button></header><main><div class="r215-tabs"><button data-tab="catalog">Catálogo de roles</button><button data-tab="profiles">Perfiles de acceso</button></div><p data-status role="status"></p><div data-content></div><div data-confirm hidden><p>¿Desea guardar la configuración de los perfiles de acceso?</p><button data-cancel>Cancelar</button> <button data-commit class="primary">Confirmar y guardar</button></div></main><footer><span data-count></span><div><button data-refresh>Actualizar</button> <button data-reset>Restablecer</button> <button data-save class="primary">Guardar perfiles</button></div></footer></section>`;
document.body.appendChild(modal);
const style=document.createElement('style');style.textContent=`#hdRoles215[hidden],#hdRoles215 [hidden]{display:none!important}#hdRoles215{position:fixed;top:0;right:0;bottom:0;left:0;background:#10233ba6;z-index:190;display:flex;align-items:center;justify-content:center;padding:14px;color:#17396f;font-family:inherit}#hdRoles215 section{width:min(1180px,100%);max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;background:#fff;border-radius:15px;overflow:hidden;box-shadow:0 18px 55px #0003}#hdRoles215 header{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#17396f;color:#fff;padding:18px 22px}#hdRoles215 header strong{font-size:20px}#hdRoles215 header small{display:block;font-size:13px;margin-top:4px;color:#d5e4fa}#hdRoles215 main{padding:18px;overflow:auto;font-size:13px;min-height:0}#hdRoles215 footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;padding:12px 18px;border-top:1px solid #d9e4f1;background:#f7f9fc;font-size:13px}#hdRoles215 button{border:1px solid #b6cbe6;border-radius:8px;padding:9px 12px;font-weight:700;background:white;color:#1555a8;font-size:13px}#hdRoles215 button.primary,#hdRoles215 button.active{background:#1555a8;color:white;border-color:#1555a8}#hdRoles215 header button{background:#254b7c;color:white;border-color:#6586b1;white-space:nowrap}#hdRoles215 button:disabled{opacity:.48;cursor:not-allowed}#hdRoles215 .r215-tabs,#hdRoles215 .r215-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px}#hdRoles215 select{border:1px solid #b6cbe6;border-radius:7px;padding:8px;background:white;max-width:100%}#hdRoles215 .r215-scroll{overflow:auto;max-height:48vh;border:1px solid #d9e4f1;border-radius:8px}#hdRoles215 table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}#hdRoles215 th{position:sticky;top:0;background:#17396f;color:white;text-align:center;padding:10px;z-index:2;white-space:nowrap}#hdRoles215 td{padding:8px;border-bottom:1px solid #d9e4f1;text-align:center;vertical-align:middle}#hdRoles215 td:first-child{text-align:left;min-width:230px;font-weight:600}#hdRoles215 tbody tr:nth-child(even){background:#f4f7fb}#hdRoles215 tr.group td{background:#e2eaf5;font-weight:750;color:#17396f;text-align:left;padding:9px}#hdRoles215 input[type=checkbox]{width:17px;height:17px;accent-color:#1555a8;cursor:pointer}#hdRoles215 input:disabled{cursor:not-allowed}#hdRoles215 [data-status]{min-height:20px;margin-bottom:8px;color:#315780}#hdRoles215 [data-confirm]{background:#eef4fc;padding:12px;margin-top:12px;border-radius:8px}#hdRoles215 .r215-preview{background:#0b2143;color:white;padding:14px;border-radius:9px;margin-top:14px;max-width:360px}#hdRoles215 .r215-preview p{padding:5px 0;margin:0}#hdRoles215 .r215-preview strong{display:block;color:#b5d1f4;font-size:11px;margin-top:10px}#hdRoles215 .r215-note{font-size:12px;color:#536d8e;margin:10px 0} @media(max-width:600px){#hdRoles215 header strong{font-size:16px}#hdRoles215 main{padding:10px}#hdRoles215 footer{padding:8px}#hdRoles215 td{padding:6px}}`;document.head.appendChild(style);
const q=s=>modal.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=null,draft=null,tab='profiles',mode='profile',profile=0,session='',seq=0,busy=false;
const admin=()=>typeof currentUser!=='undefined'&&!!currentUser&&hdCanonRolJS_(currentUser.tipo)==='Administrador'&&!!window.hidraSessionToken;
const dirty=()=>!!data&&JSON.stringify(draft)!==JSON.stringify(data.matrix);
const label=r=>typeof hdEtiquetaRol_==='function'?hdEtiquetaRol_(r):r;
const clone=m=>m.map(r=>r.slice());
const locked=(j,i)=>j===0||data.items[i].id==='salir'||data.choices[j][i].length===1;
function status(s){q('[data-status]').textContent=s||'';}
function update(){q('[data-content]').inert=busy;q('[data-count]').textContent=dirty()?'Cambios pendientes de guardar':'Sin cambios pendientes';q('[data-save]').disabled=busy||!dirty();q('[data-reset]').disabled=busy||!dirty();q('[data-refresh]').disabled=busy; q('[data-commit]').disabled=busy;}
function close(force=false){if(!force&&(busy||dirty()&&!window.confirm('¿Descartar los cambios pendientes?')))return;seq++;session='';data=null;draft=null;busy=false;modal.hidden=true;q('[data-confirm]').hidden=true;q('[data-content]').replaceChildren();}
const labels={G:'Gestión',E:'Registro y edición',T:'Campo asignado',C:'Consulta',M:'Solo montaje',A:'Atención asignada',D:'Documentos',O:'OM5 y UIA',P:'Personal','':'Sin acceso'};
function scope(j,id,v){
 if(!v)return labels[''];
 if(id==='salir')return 'Obligatorio';
 if(id==='firma')return 'Firma propia';
 if(id==='calculo-caida-tension')return 'Usar herramienta';
 if(id==='inspecciones-om5'&&v==='G')return 'Gestión y supervisión';
 if(id==='informes279'&&v==='C')return 'Solo aprobados';
 if(id==='cartas-om5'&&v==='C')return 'Archivos registrados';
 if(['ocr','reportes'].includes(id))return [0,8,9].includes(j)?'Todas las fuentes':j<5?'Documentos':[7,11].includes(j)?'Solo OM5':'OM5 y UIA';
 if(id==='tray'&&v==='E')return 'Trabajo asignado';
 return labels[v];
}
const rules=document.createElement('style');
rules.textContent=`#hdRoles215 .r215-scroll{max-height:51vh;overflow:auto}
#hdRoles215 footer,#hdRoles215 header{flex-shrink:0}
#hdRoles215 .r215-tools label{display:flex;align-items:center;gap:8px;margin-left:4px;max-width:100%}
#hdRoles215 .r215-tools label select{min-width:0}
#hdRoles215 .r215-scroll select[data-row]:disabled{background-image:none!important;-webkit-appearance:none!important}
#hdRoles215 .r215-scroll select[data-row][data-level="T"],#hdRoles215 .r215-scroll select[data-row][data-level="M"],#hdRoles215 .r215-scroll select[data-row][data-level="A"]{background-color:#fff5e4;color:#895014}
#hdRoles215 .r215-scroll select[data-row]{display:inline-block;width:auto;min-width:54px;height:32px;padding:3px 5px;font-weight:650;border:1px solid #c8d9ec;border-radius:7px;background:#eff5ff;color:#135294;opacity:1;cursor:pointer}
#hdRoles215 .r215-scroll select[data-row][data-level="C"]{color:#226a63;background:#e7f7f3}
#hdRoles215 .r215-scroll select[data-row][data-level=""]{color:#637489;background:#f4f6fa}
#hdRoles215 .r215-scroll select[data-row]:disabled{cursor:default;appearance:none;text-align:center;border-color:transparent}
#hdRoles215 .r215-scroll th:first-child,#hdRoles215 .r215-scroll tr:not(.group) td:first-child{position:sticky;left:0;min-width:215px;z-index:1}
#hdRoles215 .r215-scroll tr:not(.group) td:first-child{background:white}
#hdRoles215 .r215-scroll th:first-child{z-index:4}
#hdRoles215 .r215-scroll th:not(:first-child),#hdRoles215 .r215-scroll tr:not(.group) td:not(:first-child){padding:5px;text-align:center}
#hdRoles215 .r215-preview p{margin:6px 0}
#hdRoles215 [data-status]:empty{display:none}`;
document.head.appendChild(rules);
function checkbox(j,i){
 const v=draft[j][i],item=data.items[i],hint=label(data.roles[j])+' · '+item.label;
 const options=data.choices[j][i].map(x=>`<option value="${x}" ${v===x?'selected':''}>${mode==='matrix'?(x||'—'):scope(j,item.id,x)}</option>`).join('');
 return `<select title="${esc(hint+' · '+scope(j,item.id,v))}" data-level="${v}" data-row="${j}" data-col="${i}" aria-label="${esc(hint)}" ${locked(j,i)||busy?'disabled':''}>${options}</select>`;
}
const perfilVisible215=(x,i)=>!!draft[profile][i];
function preview(){
 let last='';
 return '<div class="r215-preview"><b>'+esc(label(data.roles[profile]))+'</b>'+data.items.map((x,i)=>{
  const v=draft[profile][i];if(!v)return '';
  const heading=last===x.group?'':'<strong>'+esc(x.group)+'</strong>';last=x.group;
  return heading+'<p>'+esc(x.label)+' · '+esc(scope(profile,x.id,v))+'</p>';
 }).join('')+'</div>';
}
function render(){if(!data)return;for(const b of modal.querySelectorAll('[data-tab]'))b.classList.toggle('active',b.dataset.tab===tab);const host=q('[data-content]');if(tab==='catalog'){host.innerHTML=`<div class="r215-scroll"><table><thead><tr><th>N.º / Rol</th><th>Acceso</th></tr></thead><tbody>${data.roles.map((r,j)=>`<tr><td>R${String(j+1).padStart(2,'0')} · ${esc(label(r))}</td><td><button data-profile="${j}">${j===0?'Consultar':'Configurar'}</button></td></tr>`).join('')}</tbody></table></div>`;}else{const cols=mode==='matrix'?data.roles.map((r,j)=>j):[profile];let last='';host.innerHTML=`<div class="r215-tools"><button data-mode="profile" class="${mode==='profile'?'active':''}">Por perfil</button><button data-mode="matrix" class="${mode==='matrix'?'active':''}">Matriz general</button><label>Perfil <select data-select>${data.roles.map((r,j)=>`<option value="${j}" ${j===profile?'selected':''}>R${String(j+1).padStart(2,'0')} · ${esc(label(r))}</option>`).join('')}</select></label></div><p class="r215-note">G Gestión · E Registro y edición · C Consulta · T Campo asignado · M Montaje · A Atención asignada · D Documentos · O OM5 y UIA · P Personal · — Sin acceso. Cada perfil admite solo los niveles autorizados.</p><div class="r215-scroll"><table><thead><tr><th>Opción del menú</th>${cols.map(j=>`<th title="${esc(label(data.roles[j]))}">${mode==='matrix'?'R'+String(j+1).padStart(2,'0'):'Nivel de acceso'}</th>`).join('')}</tr></thead><tbody>${data.items.map((x,i)=>{let g='';if(x.group!==last){last=x.group;g=`<tr class="group"><td colspan="${cols.length+1}">${esc(last)}</td></tr>`;}return g+`<tr><td>${esc(x.label)}${x.id==='salir'?' · Obligatorio':''}</td>${cols.map(j=>`<td>${checkbox(j,i)}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div><p class="r215-note">Vista previa · ${data.items.filter(perfilVisible215).length} opciones visibles</p><div data-preview>${preview()}</div>`;}update();}
async function load(){if(!admin()||busy)return;if(dirty()&&!window.confirm('¿Descartar los cambios pendientes y actualizar?'))return;const n=++seq,t=session;busy=true;update();status('Consultando perfiles…');try{const r=await window.postGateway({action:'hdProfile215Read'});if(n!==seq||t!==window.hidraSessionToken)return;if(!Array.isArray(r.choices))throw Error('Actualiza Apps Script para consultar los niveles de acceso.');data=r;draft=clone(r.matrix);status('Perfiles de acceso disponibles.');}catch(e){if(n===seq)status(e.message||'No se pudo consultar.');}finally{if(n===seq){busy=false;render();update();}}}
async function commit(){if(!admin()||busy||!dirty())return;const n=++seq,t=session;busy=true;update();status('Guardando perfiles…');try{const r=await window.postGateway({action:'hdProfile215Save',revision:data.revision,matrix:JSON.stringify(draft)});if(n!==seq||t!==window.hidraSessionToken)return;if(!Array.isArray(r.choices))throw Error('Actualiza Apps Script para consultar los niveles de acceso.');data=r;draft=clone(r.matrix);q('[data-confirm]').hidden=true;status('Perfiles guardados correctamente. Se aplicarán al sincronizar o volver a ingresar.');}catch(e){if(n===seq)status(e.message||'No se pudo confirmar el guardado.');}finally{if(n===seq){busy=false;render();update();}}}
launch.addEventListener('click',()=>{if(!admin()||!modal.hidden)return;session=window.hidraSessionToken;modal.hidden=false;tab='profiles';mode='profile';profile=0;try{hdCloseMenu();}catch(e){}load();});
q('[data-close]').onclick=()=>close();q('[data-refresh]').onclick=load;q('[data-reset]').onclick=()=>{if(!busy&&data){draft=clone(data.matrix);q('[data-confirm]').hidden=true;render();status('Cambios descartados.');}};q('[data-save]').onclick=()=>{if(dirty())q('[data-confirm]').hidden=false;};q('[data-cancel]').onclick=()=>q('[data-confirm]').hidden=true;q('[data-commit]').onclick=commit;
modal.addEventListener('click',e=>{if(busy||!data)return;const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){tab=b.dataset.tab;render();}if(b.dataset.mode){mode=b.dataset.mode;render();}if(b.dataset.profile!==undefined){profile=Number(b.dataset.profile);tab='profiles';mode='profile';render();}});
modal.addEventListener('change',e=>{if(!data||busy)return;const b=e.target;if(b.hasAttribute('data-select')){profile=Number(b.value);render();}else if(b.hasAttribute('data-row')){const j=Number(b.dataset.row),i=Number(b.dataset.col);if(!locked(j,i)){draft[j][i]=b.value;b.dataset.level=b.value;b.title=label(data.roles[j])+' · '+data.items[i].label+' · '+scope(j,data.items[i].id,b.value);
const pv=q('[data-preview]');if(pv){pv.innerHTML=preview();pv.previousElementSibling.textContent='Vista previa · '+data.items.filter(perfilVisible215).length+' opciones visibles';}q('[data-confirm]').hidden=true;update();}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close();});setInterval(()=>{if(!modal.hidden&&(!admin()||session!==window.hidraSessionToken))close(true);},500);
})();
