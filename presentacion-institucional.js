/* REV222: presentation only; never changes event handlers, labels, disabled state or permissions. */
(()=>{'use strict';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^[+×✕↻⌕▤←→‹›\s]+|[×✕\s]+$/g,'').replace(/\s+/g,' ').trim();
const rules=[
 ['danger','trash',/^(eliminar|borrar)(?: |$)/],['danger','close',/^anular(?: |$)/],
 ['mail','mail',/^(enviar por correo|abrir correo|correo)(?: |$)/],['success','chat',/whatsapp/],
 ['danger','pdf',/^(exportar|descargar)(?: a)? pdf$/],['primary','print',/^imprimir/],['success','excel',/^(exportar|descargar)(?: a)? excel(?: |$)/],
 ['secondary','close',/^(cerrar|cancelar)(?: |$)/],['secondary','refresh',/^(actualizar|refrescar|reintentar)(?: |$)/],['secondary','filter',/^(limpiar|restablecer|quitar seleccion)(?: |$)/],['secondary','eye',/^(ver|vista previa|historial)(?: |$)/],['secondary','back',/^(volver|anterior)(?: |$)/],
 ['warning','warning',/^(observar|revertir)(?: |$)/],['success','save',/^(guardar|grabar|confirmar y guardar)(?: |$)/],['success','check',/^(aprobar|autorizar)(?: |$)/],
 ['primary','plus',/^(nuevo|nueva|registrar|anadir|agregar)(?: |$)/],['primary','search',/^(consultar|buscar|aplicar)(?: |$)/],['primary','edit',/^(editar|modificar)(?: |$)/],['primary','user',/^(derivar|reasignar)(?: |$)/],['primary','send',/^presentar(?: |$)/],['primary','clip',/^adjuntar(?: |$)/],['primary','download',/^descargar(?: |$)/],['primary','check',/^(aceptar|confirmar|ingresar|siguiente|ampliar plazo)(?: |$)/]];
function apply(b){/* REV223: preserve the original top-bar refresh button styling. */
 if(b instanceof HTMLButtonElement && b.matches('button[onclick="fetchData()"][title="Refrescar Datos"]')){delete b.dataset.hd217Action;delete b.dataset.hd217Icon;delete b.dataset.hd222Compact;return;}
 if(!(b instanceof HTMLButtonElement)||b.closest('nav,.hd-side-item,.hd-kpi,[role=tablist]')||b.matches('[aria-pressed],[aria-expanded],[role=tab],[data-tab],.tab-btn,.hd-menu-toggle')||/^hdCat(?:Doc|Ampl)Tab$/.test(b.id)||b.closest('#hd171Notice')&&b.closest('header'))return;
 const raw=b.textContent.trim(),text=normalize(raw), label=text||normalize(b.getAttribute('aria-label')||b.title);if(!label||/^(cerrar sesion|cancelar descarga|ver clave|ver contrasena|verificar administrador)/.test(label))return;
 const r=rules.find(x=>x[2].test(label));if(!r){delete b.dataset.hd217Action;delete b.dataset.hd217Icon;delete b.dataset.hd222Compact;return;}
 const compact=!text||!!b.closest('td,th')||b.classList.contains('hd210-close');
 if(b.dataset.hd217Action!==r[0])b.dataset.hd217Action=r[0];if(compact)b.dataset.hd222Compact='1';else delete b.dataset.hd222Compact;
 if(!b.querySelector('i,svg,[class*=icon]')&&!/^[+×✕↻⌕▤←→‹›]/.test(raw)&&!compact)b.dataset.hd217Icon=r[1];else delete b.dataset.hd217Icon;
 if(b.closest('#hd171Notice')&&label==='confirmar'&&/eliminar|borrar|anular/i.test(b.closest('#hd171Notice').querySelector('#hd171Text')?.textContent||''))b.dataset.hd217Action='danger';
}
function scan(n){if(n.nodeType!==1)return;if(n.matches('button'))apply(n);n.querySelectorAll('button').forEach(apply);}
function start(){scan(document.body);new MutationObserver(rs=>{for(const r of rs){const b=(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('button');if(b)apply(b);r.addedNodes.forEach(scan);}}).observe(document.body,{childList:true,subtree:true,characterData:true});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
