/* HIDRANDINA_VENTAS — Jerarquía visual del menú REV222.
   Capa independiente: conserva IDs, permisos, callbacks y navegación existentes. */
(function(){
  'use strict';
  function init(){
    const nav=document.getElementById('hdExecutiveSidebar');
    const parent=document.getElementById('hdOM5Group197');
    if(!nav||!parent||nav.dataset.hdUi222==='1')return;
    nav.dataset.hdUi222='1';
    const ids=['tab-btn-om5','tab-btn-revision-om5','tab-btn-inspecciones-om5','hdObs193Launch','hdMemoLaunch'];
    ids.forEach(id=>{
      const el=document.getElementById(id);
      if(el)el.classList.add('hd-ui222-child');
    });
    parent.setAttribute('aria-controls','hdOM5Children');
    parent.setAttribute('aria-expanded','false');
    const syncIcon=()=>{
      const icon=parent.lastElementChild;
      if(icon){icon.className='fa-solid fa-chevron-'+(nav.classList.contains('hd197-collapsed')?'right':'down');}
    };
    nav.classList.add('hd197-collapsed');
    parent.onclick=function(){
      const collapsed=nav.classList.toggle('hd197-collapsed');
      parent.setAttribute('aria-expanded',String(!collapsed));
      syncIcon();
    };
    syncIcon();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
