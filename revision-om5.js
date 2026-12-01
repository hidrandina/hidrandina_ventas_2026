/* HIDRANDINA — Revisión de expedientes OM5.
   REV223: abrir la ficha sobre la pantalla de revisión, sin navegar a Gestión OM5. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const token=()=>window.hidraSessionToken;
  const allowed=()=>window.HDMenu214?.canTab('revision-om5');
  let seq=0;

  function node(tag,text,cls){
    const e=document.createElement(tag);
    if(text!==undefined)e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }
  function button(text,fn){
    const b=node('button',text,'hdr221-button');
    b.type='button';
    b.onclick=fn;
    return b;
  }

  // La ficha de Ampliaciones se usa como formulario modal, pero la navegación
  // principal permanece en Revisión de expedientes. No ejecutar switchTab('om5').
  async function open(id){
    if(!allowed())throw Error('Sin permiso de revisión.');
    const t=token();
    if(!window.Ampliaciones)throw Error('El módulo de expedientes OM5 no está disponible.');
    await window.Ampliaciones.refresh('OM5');
    if(t!==token())throw Error('La sesión cambió. Vuelve a ingresar al sistema.');
    const data=window.Ampliaciones.getData('OM5');
    if(!data?.registros?.some(r=>String(r.__HD_ID)===String(id)))
      throw Error('Expediente no disponible.');
    // activeAmplModule() identifica el contenedor OM5 por su posición en el DOM;
    // no requiere que la pestaña OM5 esté visible. El modal queda sobre Revisión.
    window.Ampliaciones.openList212(String(id),1,true);
    if($('amplModal')?.hidden)throw Error('No se pudo abrir la ficha del expediente.');
  }

  async function load(){
    const el=$('tab-revision-om5');
    if(!el||!allowed())return;
    const t=token(),n=++seq;
    el.replaceChildren();
    const header=node('header',undefined,'hdr221-header');
    header.append(node('h2','Revisión de expedientes OM5'),button('Actualizar',load));
    el.append(header);
    const status=node('p','Consultando expedientes…');
    el.append(status);
    try{
      const r=await window.postGateway({action:'hdRevisionOM5List'},60000);
      if(n!==seq||t!==token()||!allowed())return;
      if(!Array.isArray(r.rows))throw Error('Respuesta inválida.');
      status.remove();
      const summary=node('div',undefined,'hdr221-summary');
      for(const state of ['Pendiente','Observado']){
        const c=node('div',undefined,'hdr221-card');
        c.append(node('span',state==='Pendiente'?'Pendientes':'Observados'),
                 node('strong',String(r.rows.filter(x=>x.state===state).length)));
        summary.append(c);
      }
      el.append(summary);
      const q=node('input');
      q.type='search';
      q.placeholder='Buscar sector, solicitante o UUEE';
      q.setAttribute('aria-label','Buscar expediente');
      el.append(q);
      const list=node('div',undefined,'hdr221-list');
      el.append(list);
      function render(){
        list.replaceChildren();
        const rows=r.rows.filter(x=>[x.sector,x.applicant,x.unit,x.state].join(' ').toLowerCase().includes(q.value.toLowerCase()));
        for(const x of rows){
          const card=node('article',undefined,'hdr221-row'),body=node('div');
          body.append(node('strong',x.sector||'Expediente OM5'),
                      node('p',x.applicant+' · '+x.unit),
                      node('span',x.state,'hdr221-state'));
          card.append(body,button('Revisar',async()=>{
            try{await open(x.id);}
            catch(e){status.textContent=e.message;el.append(status);}
          }));
          list.append(card);
        }
        if(!rows.length)list.append(node('p','No existen expedientes para esta consulta.'));
      }
      q.oninput=render;
      render();
    }catch(e){
      if(n===seq&&t===token())status.textContent='No se pudo consultar: '+e.message;
    }
  }

  window.HDRevisionOM5={load,open};
})();
