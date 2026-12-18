/* SIGVEN · OM5 · REV274. Tipos de plano del expediente.
 * Solo se usan los metadatos ya recibidos. El visor lee el contenido bajo demanda.
 */
window.HDPlanosOM5=(()=>{
 'use strict';
 const catalog=Object.freeze([
  ['PlanoManzaneoLotizacion','Plano de manzaneo y lotización'],
  ['PlanoCortesVias','Plano de cortes de vías'],
  ['PlanoLotizacion','Plano de lotización']
 ].map(Object.freeze));
 const names=new Map(catalog);
 const isPlan=field=>names.has(field);
 function section(editable,render,files){
  const node=document.createElement('section');
  node.className='hd-ampl-doc-group hd-planos-om5';
  node.innerHTML='<h4><i class="fa-solid fa-map" aria-hidden="true"></i> Planos</h4><div class="hd-ampl-doc-list">'+
   catalog.map(([field,label],index)=>{
    const controls=editable||files(field).length?render(field,editable):'<span class="hd-plan-empty">Sin archivo</span>';
    return '<div class="hd-ampl-doc" role="group" aria-label="'+label+'"><span class="hd-ampl-doc-cell">'+
     (index+1)+'. '+label+(editable?'<small class="hd-plan-name" aria-live="polite"></small>':'')+'</span>'+controls+'</div>';
   }).join('')+'</div>';
  return node;
 }
 function inspection(record,renderList){
  const files=(record?.documentos||[]).filter(a=>isPlan(a.campo));
  if(!files.length)return '';
  const display=[];
  for(const [field,label] of catalog){
   for(const file of files)if(file.campo===field)display.push({...file,campo:label});
  }
  return '<details class="hdi-details hd-planos-consulta"><summary>Planos ('+display.length+')</summary>'+
   renderList(display,'original',true)+'</details>';
 }
 function sync(container,file,saved){
  const name=container.closest('.hd-planos-om5 .hd-ampl-doc')?.querySelector('.hd-plan-name');
  if(!name)return;
  name.textContent=file?'Pendiente de guardar · '+file.name:saved?saved.nombre:'Sin archivo';
  name.title=name.textContent;
  const present=!!(file||saved);
  const picker=container.querySelector('.hd-ampl-choose-file');
  if(picker)picker.title=present?'Reemplazar plano':'Adjuntar plano en PDF o imagen';
  const icon=picker?.querySelector('i');
  if(icon){icon.classList.toggle('fa-arrows-rotate',present);icon.classList.toggle('fa-file-arrow-up',!present);}
 }
 return Object.freeze({catalog,isPlan,section,inspection,sync});
})();
