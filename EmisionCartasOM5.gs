/**
 * HIDRANDINA_VENTAS — Emisión de Cartas OM5 (módulo independiente)
 * Solo lectura de expedientes/catálogos/evidencias. La generación Word usa un
 * Google Doc temporal y lo envía como DOCX; el documento temporal se envía a papelera.
 * No crea hojas, no modifica expedientes y no registra historial de cartas.
 */
function hdCartasCanon_(v){return amplCanon_(v);}
function hdCartasValue_(row,key){var k=hdCartasCanon_(key),h=Object.keys(row||{}).find(function(x){return hdCartasCanon_(x)===k;});return h?row[h]:'';}
function hdCartasSeries_(row,prefix,max){var out=[];for(var i=1;i<=max;i++){var v=String(hdCartasValue_(row,prefix+i)||'').trim();if(v)out.push(v);}return out;}
function hdCartasObservations_(row,prefix,max){var out=[];for(var i=1;i<=max;i++){var v=String(hdCartasValue_(row,prefix+i)||'').trim();if(v)out.push({texto:v,fotos:0,requisito:''});}return out;}
function hdCartasRead_(u){
  amplPermiso_(u,'OM5','read');
  var data=amplLeer_({modulo:'OM5'},u),ss=amplLibro_(),menu=ss.getSheetByName('Menu')||ss.getSheetByName('menu');
  var modalidades=menu&&menu.getLastRow()>1?menu.getRange(2,1,menu.getLastRow()-1,1).getDisplayValues().map(function(r){return String(r[0]||'').trim();}).filter(Boolean):[];
  modalidades=[...new Set(modalidades)];
  var ctx=hdi139Context_(false),assignByExp={};
  ctx.rows.OM5_Derivaciones.forEach(function(a){var exp=String(a[1]||'');if(!exp||String(a[13])==='Anulado')return;if(!assignByExp[exp]||String(a[18]||'')>String(assignByExp[exp][18]||''))assignByExp[exp]=a;});
  var registros=(data.registros||[]).map(function(row){
    var id=String(row.__HD_ID||'').trim();if(!id)return null;
    var solicitudes=hdCartasSeries_(row,'NroSolicitud',6).join(', ');
    var state=String(hdCartasValue_(row,'EstadoExpVentas')||'').trim();
    var fieldObs=hdCartasObservations_(row,'ObsInspecciones',3);
    var assignment=assignByExp[id],checks=[];
    if(assignment){var did=String(assignment[0]);checks=(ctx.checkIndex.get(did)||[]).map(function(x){var result=String(x.r[4]||'').trim(),obs=String(hdi139Parse_(x.r[5])||'').trim();return {id:String(x.r[1]),resultado:result,observacion:obs};}).filter(function(x){return hdCartasCanon_(x.resultado)==='o'&&x.observacion;});}
    var evidences=[];
    if(assignment){var did2=String(assignment[0]);evidences=(ctx.evidenceIndex.get(did2)||[]).map(function(x){return x.r;}).filter(function(r){return !r[8];}).map(function(r){return {requisito:String(r[2]),fileId:String(r[5]),mime:String(r[4]),nombre:String(hdi139Parse_(r[3])||'Fotografía')};});}
    checks.forEach(function(c){var photos=evidences.filter(function(e){return e.requisito===c.id;}),existing=fieldObs.find(function(o){return hdCartasCanon_(o.texto)===hdCartasCanon_(c.observacion);});if(existing){existing.fotos=photos.length;existing.requisito=c.id;}else fieldObs.push({texto:c.observacion,fotos:photos.length,requisito:c.id});});
    return {id:id,item:String(hdCartasValue_(row,'Item')||''),solicitante:String(hdCartasValue_(row,'Solicitante')||''),sector:String(hdCartasValue_(row,'NombreSector')||''),direccion:String(hdCartasValue_(row,'ObservacionesObras')||''),solicitudes:solicitudes,modalidad:String(hdCartasValue_(row,'Modalidad')||''),clientes:Number(hdCartasValue_(row,'ClientesCaptar'))||0,estado:state,observacionesExpediente:hdCartasObservations_(row,'ObsExpediente',3),observacionesCampo:fieldObs};
  }).filter(Boolean);
  return {success:true,registros:registros,modalidades:modalidades};
}
function hdCartasSelected_(p,u){var ids;try{ids=JSON.parse(String(p.expedientes||'[]'));}catch(e){throw Error('Selección de expedientes inválida.');}if(!Array.isArray(ids)||!ids.length||ids.length>250)throw Error('Seleccione entre 1 y 250 expedientes.');ids=ids.map(String);if(new Set(ids).size!==ids.length)throw Error('La selección contiene expedientes repetidos.');var data=hdCartasRead_(u),by=new Map(data.registros.map(function(r){return [r.id,r];}));var rows=ids.map(function(id){var r=by.get(id);if(!r)throw Error('Un expediente seleccionado ya no está disponible. Actualice la consulta.');return r;});var type=String(p.tipo||'');if(!['1','2','3','4','5'].includes(type))throw Error('Tipo de carta inválido.');if(type!=='5'&&rows.length!==1)throw Error('Las cartas individuales requieren un solo expediente.');if(['3','4','5'].includes(type)&&rows.some(function(r){return hdCartasCanon_(r.estado)!=='conforme';}))throw Error('Solo se pueden emitir cartas de conformidad o derivación para expedientes conformes.');if(type==='1'&&rows.some(function(r){return !r.observacionesExpediente.length;}))throw Error('El expediente seleccionado no registra observaciones documentales.');if(type==='2'&&rows.some(function(r){return !r.observacionesCampo.length;}))throw Error('El expediente seleccionado no registra observaciones de campo.');if(type==='5'){var mode=String(p.modalidad||'').trim();if(!mode||rows.some(function(r){return r.modalidad!==mode;}))throw Error('La modalidad seleccionada no coincide con todos los expedientes.');if(!data.modalidades.some(function(m){return hdCartasCanon_(m)===hdCartasCanon_(mode);}))throw Error('La modalidad ya no existe en el catálogo A de la hoja Menu.');}return {type:type,rows:rows};}
function hdCartasNextNumber_(){var props=PropertiesService.getScriptProperties(),year=Utilities.formatDate(new Date(),'America/Lima','yyyy'),key='HD_CARTAS_CORRELATIVO_'+year,lock=LockService.getScriptLock();lock.waitLock(30000);try{var n=(Number(props.getProperty(key))||0)+1;props.setProperty(key,String(n));return 'GC-'+String(n).padStart(4,'0')+'-'+year;}finally{lock.releaseLock();}}
/**
 * La numeración se conserva en ScriptProperties. El servidor solo valida y
 * entrega datos; el archivo DOCX se construye en el navegador con JSZip.
 * No usa DocumentApp ni DriveApp, por lo que no requiere autorización de Docs
 * en cada equipo cliente.
 */
function hdCartasWord_(p,u){
  amplPermiso_(u,'OM5','read');
  var selected=hdCartasSelected_(p,u);
  var now=new Date();
  var date=Utilities.formatDate(now,'America/Lima','dd/MM/yyyy');
  var number=hdCartasNextNumber_();
  return {success:true,numero:number,fecha:date,registros:selected.rows};
}
function hdCartasRoute_(p,u){var action=String(p.action||'');if(action==='hdCartasRead')return hdCartasRead_(u);if(action==='hdCartasWord')return hdCartasWord_(p,u);throw Error('Acción de Emisión de Cartas desconocida.');}
