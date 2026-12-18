/* REV275. Borrador por inspección. El único envío se realiza con Guardar avance. */
window.HDPlanoElectricoOM5=(()=>{
 'use strict';
 const tag='__PLANO_ELECTRICO_OM5__';
 const types={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',jfif:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const mime=file=>types[file.name.split('.').pop().toLowerCase()];
 const icon=(name,label)=>'<i aria-hidden="true" class="fa-solid fa-'+name+'"></i> '+label;
 function render(record,draft,edit=false){
  const saved=record.planoElectrico, change=edit?draft?.plan275:null;
  const file=change?.file, current=file||(!change&&saved);
  const title=file?.name||current?.nombre||(change?'Retiro pendiente de guardar':'Sin archivo');
  const camera=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1;
  const pick=(capture=false)=>'<label class="hdi-btn hdp275-pick">'+
   icon(capture?'camera':current?'arrows-rotate':'file-arrow-up',capture?'Tomar foto':current?'Reemplazar':'Adjuntar')+
   '<input type="file" data-plano275="'+esc(record.id)+'" '+(capture?'accept="image/*" capture="environment"':'accept=".pdf,.jpg,.jpeg,.jfif,.png,.webp,.gif"')+'></label>';
  const action=(a,label,cls,attrs='')=>'<button type="button" class="hdi-btn '+cls+'" data-hdi-act="'+a+'" '+attrs+'>'+label+'</button>';
  return '<div class="hdp275" role="group" aria-label="Plano eléctrico" '+(change?'data-plano-pendiente':'')+'>'+
   '<div class="hdp275-name" aria-live="polite"><strong>'+esc(title)+'</strong>'+
   (edit?'<small>'+(file?'Pendiente de guardar':change?'El archivo original se conserva en Drive.':saved?'Plano guardado':'PDF o imagen · máximo 10 MB')+'</small>':'')+'</div>'+
   (edit?pick()+(camera?pick(true):''):'')+
   action(file?'plano275-ver':'preview',icon('eye','Ver'),'hdi-outline',current?'data-mode="evidence" data-id="'+esc(saved?.id||'')+'"':'disabled')+
   (edit?action('plano275-quitar',icon('trash-can','Quitar'),'hdi-danger',current?'title="Quitar del formulario"':'disabled'):'')+
   (change&&saved?action('plano275-restaurar','Deshacer','hdi-outline'):'')+'</div>';
 }
 function select(draft,file){
  if(!file.size||file.size>10*1024*1024)throw Error('Selecciona un plano de hasta 10 MB que no esté vacío.');
  if(!/\.(pdf|jpg|jpeg|jfif|png|gif|webp)$/i.test(file.name)||file.name.length>230)
   throw Error('Usa un PDF o una imagen JPG, PNG, GIF o WEBP con un nombre de hasta 230 caracteres.');
  draft.plan275={file,retired:!!draft.plan275?.retired};
 }
 function remove(draft){
  const pending=draft.plan275;
  draft.plan275=draft.record.planoElectrico&&(!pending?.file||pending.retired)?{file:null,retired:true}:null;
 }
 async function payload(draft){
  const uploads=draft.uploads.slice(),deletes=draft.deletes.slice(),change=draft.plan275;
  if(!change)return {uploads,deletes};
  const current=draft.record.planoElectrico;
  if(current)deletes.push(current.id);
  if(change.file){
   const file=change.file;
   const base64=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onabort=reader.onerror=()=>reject(Error('No se pudo leer el plano eléctrico.'));
    reader.readAsDataURL(file);
   });
   uploads.push({requisito:tag,nombre:file.name,base64});
  }
  return {uploads,deletes};
 }
 return Object.freeze({render,select,remove,payload,mime});
})();
