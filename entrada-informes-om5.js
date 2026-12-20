// REV303. Sin llamadas al servidor al arrancar. La vista se crea solo al abrirla.
(()=>{
  'use strict';
  const byId=id=>document.getElementById(id);
  const button=byId('tab-btn-informes279'),area=byId('tab-informes279');
  let frame=null,session='',seq=0;
  function loading291(active){
    button.disabled=active;
    if(active)button.setAttribute?.('aria-busy','true');
    else button.removeAttribute?.('aria-busy')
  }
  function clear(){
    seq++;frame=null;session='';area.replaceChildren();loading291(false);
  }
  function sync(){
    const ok=!!window.hidraSessionToken&&!!window.HDMenu214?.canTab('inspecciones-om5')&&!!window.HDInspecciones?.allowed();
    button.hidden=!ok;
    if(session&&(!ok||session!==window.hidraSessionToken))clear();
  }
  const observer=new MutationObserver(sync);
  for(const n of [document.body,byId('tab-btn-inspecciones-om5'),byId('hdCartasOM5Launch')])if(n)observer.observe(n,{attributes:true,attributeFilter:['class','hidden','data-hd-auth-state','data-hd214-denied','style']});
  sync();
  window.hdSalirInformes279=async(vigente=()=>true)=>{
    if(area.classList.contains('hidden'))return true;
    const actual=frame;
    if(actual?.contentWindow?.puedeSalir279&&!(await actual.contentWindow.puedeSalir279()))return false;
    if(!vigente()||actual!==frame)return false;
    clear();return true;
  };
  button.onclick=async()=>{
    sync();
    if(button.hidden||button.disabled)return;
    await window.switchTab('informes279');
    if(frame||button.disabled||area.classList.contains('hidden'))return;
    const ticket=++seq;session=window.hidraSessionToken;
    loading291(true);area.innerHTML='<div role="status" aria-label="Abriendo informes"><i class="fa-solid fa-circle-notch fa-spin"></i></div>';
    try{
      const route='./elaboracion-om5.html?v=GEO304';
      const marker='<meta name="duke-informes" content="GEO304">';
      let page='';
      // Un service worker anterior puede conservar HTML aun con cache: no-store.
      // Solo si la publicación está incompleta, realizar un segundo intento.
      for(let attempt=0;attempt<2;attempt++){
        const url=attempt===0?route:route+'&retry='+Date.now();
        const res=await fetch(url,{cache:'no-store'});
        page=res.ok?await res.text():'';
        if(seq!==ticket||session!==window.hidraSessionToken)return;
        if(page.includes(marker)&&page.includes('puedeSalir279'))break;
        if(attempt===1){
          area.textContent='El sitio aún no entrega el formulario de informes con georreferenciación. Comprueba que los archivos web de la actualización estén publicados juntos y vuelve a abrir Elaboración de informes.';
          return;
        }
      }
      frame=document.createElement('iframe');frame.title='Elaboración de informes OM5';
      frame.style.cssText='display:block;border:0;width:100%;height:calc(100dvh - 146px);min-height:480px';
      frame.srcdoc=page;area.replaceChildren(frame);
    }catch(_){
      if(ticket===seq){frame=null;area.textContent='No se pudo cargar el formulario. Comprueba la publicación de elaboracion-om5.html y vuelve a abrir el módulo.'}
    }finally{if(ticket===seq)loading291(false)}
  };
})();
