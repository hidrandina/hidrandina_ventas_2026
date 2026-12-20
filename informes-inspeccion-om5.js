/* REV192 — Informe OM5: galería fotográfica solo con fotografías reales asociadas a requisitos. */
(function(){'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>{const x=String(v??'').trim();if(!x)return '';let m=x.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(m)return `${m[3]}/${m[2]}/${m[1]}`;if(/^\d{4}-\d{2}-\d{2}[T ]/.test(x)){const d=new Date(x);if(!Number.isNaN(d.getTime()))return new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d).replace(',', '');}return x;};
const val=v=>typeof v==='number'&&Number.isFinite(v)?v:String(v??'');
const key=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const prop=(o,k)=>o?.[Object.keys(o||{}).find(x=>key(x)===key(k))];
const entries=new Map();
let serial=0;
function controls(r,ctx){if(!r?.id)return '';const id=String(++serial);entries.set(id,{r,ctx});if(entries.size>100)entries.delete(entries.keys().next().value);return `<div class="hdi-actions"><label class="hdi-field"><span>Formato del informe</span><select data-hd179-format><option value="pdf">PDF</option><option value="docx">Word (.docx)</option><option value="xlsx">Excel (.xlsx)</option></select></label><button type="button" class="hdi-btn hdi-outline" data-hd179-report="${id}"><i class="fa-solid fa-file-export"></i> Generar informe</button></div>`;}
const geoTitle='V. Georreferenciación del sector';
const title06='IV. Suministro de referencia y punto de entrega';
const ref06=r=>String(r?.referenciaCampo??'').replace(/\r\n?/g,'\n').trim();
function verify06(button,record){
 const field=button.closest('#hdiInspectionDetail')?.querySelector('#hdiReferenciaCampo');
 if(field&&field.value.trim()!==ref06(record))throw Error('Hay cambios pendientes en el punto 06. Guarde el avance de la inspección y vuelva a generar el informe.');
}
function model(r){const e=r.expediente||{},checks=r.checklist||[],m=r.metrado||{};const who=r.nombre||r.responsable||'No registrado';const today=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
const fields=[['DE',who],['Cargo','Personal técnico responsable de la inspección'],['PARA','Jefe de Ventas y Clientes Menores'],['ASUNTO','Resultado de inspección de ampliación de redes OM5'],['FECHA',today],['Tipo de informe',r.estado==='Conforme'?'Definitivo':r.estado==='Anulado'?'Anulado – consulta histórica':'Preliminar – sin conformidad vigente']];
const general=[['Sector',prop(e,'NombreSector')],['Solicitante',prop(e,'Solicitante')],['Unidad empresarial',prop(e,'UUEE')],['Modalidad',prop(e,'Modalidad')],['Departamento',prop(e,'Departamento')],['Provincia',prop(e,'Provincia')],['Distrito',prop(e,'Distrito')],['Clientes a captar',prop(e,'ClientesCaptar')],['Fecha de derivación',date(r.inicio)],['Fecha máxima de atención',date(r.limite)],['Fecha de inspección',date(r.fechaInspeccion)],['Fecha de presentación',date(r.presentacion)],['Estado de inspección',r.estado],['Actividad',r.actividad],['Fecha de conformidad',date(r.conformidad)],['Observaciones del supervisor',r.observacion]];
const observationEvents=(c,attachments)=>{const events=[],seen=new Set();const add=(observation,when,status)=>{const text=String(observation||'').trim();if(!text)return;const fecha=date(when)||'No registrada',estado=photoState(status||c.resultado||'Sin evaluar'),sig=[text,fecha,estado].join('|');if(seen.has(sig))return;seen.add(sig);events.push({text,fecha,estado,raw:when||''});};for(const a of attachments){const ref=String(a.requisito||a.requisitoId||a.campo||'');if(ref!==String(c.id))continue;add(a.observacionFoto||a.observacion||a.comentario||a.descripcion,a.fecha||a.fechaRegistro||a.fechaCreacion||a.createdAt,a.resultadoFoto||a.estadoFoto||a.resultado||a.estado||c.resultado);}add(c.observacion,c.fecha,c.resultado);events.sort((a,b)=>{const ta=Date.parse(a.raw)||0,tb=Date.parse(b.raw)||0;return ta-tb;});return events;};
const checklist=checks.map((c,i)=>{const events=observationEvents(c,r.adjuntos||[]);const notes=events.map((e,j)=>`OBSERVACION ${j+1}: ${e.text} FECHA ${j+1}: ${e.fecha} ESTADO ${j+1}: ${e.estado}`).join(';\n');return [i+1,c.texto,c.resultado||'Sin evaluar',notes||'—'];});
const meters=[['Redes MT','m',m.RedesMT],['Postes MT','und.',m.PostesMT],['SED','und.',m.SED],['Redes BT','m',m.RedesBT],['Postes BT','und.',m.PostesBT]].map((x,i)=>[i+1,...x]);
const evidence=(r.adjuntos||[]).map(a=>{const ref=String(a.requisito||a.requisitoId||a.campo||'');const c=checks.find(x=>String(x.id)===ref);const ficha=window.HDFichasOM5?.is(a);const text=ficha?window.HDFichasOM5.description(a):c?String(c.texto||'Requisito sin descripción'):ref?'Requisito asociado no disponible':'Evidencia general de inspección';const norm=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const group=ficha?'Fichas de inspección':!ref?'Evidencias generales de inspección':/\(\s*cortes? de vias\s*\)/.test(norm)?'Corte de vías':/\(\s*ubicacion\s+(?:y\s+)?manzaneo\s*\)/.test(norm)?'Ubicación y manzaneo':'Otros requisitos';return {field:text,group,status:/\.pdf$/i.test(a.nombre||'')||a.mime==='application/pdf'?'PDF':'Pendiente',resultadoFoto:String(a.resultadoFoto||a.estadoFoto||a.resultado||a.estado||''),observacionFoto:String(a.observacionFoto||a.observacion||a.comentario||a.descripcion||''),requisitoId:ref,fecha:a.fecha||a.fechaRegistro||a.fechaCreacion||a.createdAt||'',check:c};});
const result=r.estado==='Conforme'?'Inspección conforme según aprobación registrada':`Estado registrado: ${r.estado||'No registrado'}. No constituye conformidad aprobada.`;
const reference=ref06(r)||'Sin registrar';
 // Filas de altura limitada para que Excel muestre el texto completo.
 const parts=reference.match(/[^\n]{1,72}\n?|\n/g)||[reference];
 const refRows=[[title06,'']];
 for(let i=0;i<parts.length;i+=10)refRows.push([parts.slice(i,i+10).join(''),'']);
 return {geo:r.geoSector,reference,refRows,planSources:window.HDPlanosInformeOM5.sources(r).map(p=>({...p,title:p.title.replace(/^6[.]/,"8.")})),plans:[],fields,general,checklist,checkItems:checks,evidence,meters,photos:[],attachments:r.adjuntos||[],result,who,sector:prop(e,'NombreSector')||'Sector',summary:[['Requisitos evaluados',checks.filter(c=>c.resultado).length],['Conformes',checks.filter(c=>c.resultado==='Conforme').length],['Observados',checks.filter(c=>c.resultado==='Observado').length],['Sin evaluar',checks.filter(c=>!c.resultado).length]]};}

function ensure(ctx){if(!ctx.valid()||ctx.dirty())throw Error('La consulta cambió. Abre nuevamente el expediente.');}
async function photos(m,ctx){
 const jobs=m.attachments.map((a,i)=>async()=>{
  ensure(ctx);if(m.evidence[i]?.status==='PDF')return null;
  try{
   const get=parte=>window.postGateway({action:'amplInspPreview',adjuntoId:a.id,parte},120000);
   const first=await get(0);ensure(ctx);const n=Number(first.total);
   if(!Number.isInteger(n)||n<1||n>40)throw Error('Fragmentos inválidos');
   if(first.mime==='application/pdf'){m.evidence[i].status='PDF';return null;}
   if(!/^image\/(jpeg|png|gif|webp)$/.test(first.mime))throw Error('Formato no admitido');
   const chunks=[first];
   // El servidor entrega bloques de 2 MB. Se leen en orden para no abrir
   // solicitudes simultáneas repetidas sobre el mismo archivo de Drive.
   for(let j=1;j<n;j++){chunks.push(await get(j));ensure(ctx);}
   const parts=[];let bytes=0;
   for(let j=0;j<chunks.length;j++){const f=chunks[j];if(Number(f.parte)!==j||Number(f.total)!==n||!f.base64)throw Error('Archivo incompleto');const raw=atob(f.base64);bytes+=raw.length;if(bytes>10*1024*1024)throw Error('Archivo excede límite');parts.push(Uint8Array.from(raw,c=>c.charCodeAt(0)));}
   const url=URL.createObjectURL(new Blob(parts,{type:first.mime}));
   try{const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('No se pudo decodificar la fotografía'));im.src=url;});ensure(ctx);const scale=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',0.85);const ev=m.evidence[i],item=ev.check,photoStatus=ev.resultadoFoto||item?.resultado||'',photoObservation=ev.observacionFoto||item?.observacion||'',photoDate=ev.fecha||item?.fecha||'';m.evidence[i].status='Foto';return {i:i+1,name:a.nombre,field:ev.field,group:ev.group,requisitoId:ev.requisitoId,status:photoStatus,observation:photoObservation,fecha:date(photoDate),data,b64:data.split(',')[1],w:c.width,h:c.height};}finally{URL.revokeObjectURL(url);}
  }catch(e){ensure(ctx);m.evidence[i].status='No disponible';return null;}
 });
 await window.HDPlanosInformeOM5.collect(m,jobs,()=>ensure(ctx));
}
const drawing='http://schemas.openxmlformats.org/drawingml/2006/main', xdr='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing', wpns='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', picns='http://schemas.openxmlformats.org/drawingml/2006/picture';
async function decodeSignature(f){if(!/^image\/(jpeg|png)$/.test(f.mime)||!/^[A-Za-z0-9+/=]+$/.test(f.base64||''))throw Error('Firma inválida.');const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('No se pudo leer la firma.'));im.src='data:'+f.mime+';base64,'+f.base64;});const c=document.createElement('canvas'),scale=Math.min(1,600/Math.max(im.naturalWidth,im.naturalHeight));c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',.92);return {name:'Firma autorizada del personal técnico',data,b64:data.split(',')[1],w:c.width,h:c.height};}
function dimensions(p,maxW,maxH){const z=Math.min(maxW/p.w,maxH/p.h,1);return [Math.round(p.w*z*9525),Math.round(p.h*z*9525)];}
function picture(p,id,cx,cy){return `<pic:pic xmlns:pic="${picns}"><pic:nvPicPr><pic:cNvPr id="${id}" name="${esc(p.name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>`;}
const groupOrder=['Corte de vías','Ubicación y manzaneo'];
function checklistGroup(text){const n=String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /cortes? de vias/.test(n)?'Corte de vías':/ubicacion.*manzaneo/.test(n)?'Ubicación y manzaneo':'Otros requisitos';}
function gallery(m){let serial=0;return groupOrder.map(group=>{const items=(m.checkItems||[]).filter(c=>checklistGroup(c.texto)===group).map((c,index)=>{const photos=m.photos.filter(p=>String(p.requisitoId)===String(c.id)).map(p=>({...p,status:photoState(p.status||c.resultado||'Sin clasificar'),observation:p.observation||c.observacion||'',fecha:p.fecha||date(c.fecha)||''}));const ordered=['Observado','Conforme'].flatMap(status=>photos.filter(p=>p.status===status));const validPhotos=ordered.map(p=>({...p,i:++serial}));return {id:c.id,field:String(c.texto||('Ítem '+(index+1))),result:c.resultado||'Sin evaluar',observation:c.observacion||'',fecha:date(c.fecha),photos:validPhotos};}).filter(item=>item.photos.length>0);return {group,items};}).filter(g=>g.items.length>0);}
const photoState=v=>({C:'Conforme',O:'Observado',SE:'Sin evaluar'}[String(v||'').trim().toUpperCase()]||String(v||'Sin clasificar'));
const captionPhoto=p=>'Fotografía '+p.i+' · Fecha: '+(p.fecha||'No registrada')+' · '+photoState(p.status)+' · '+(p.observation||'Sin observación registrada');
const noteEvidence=e=>(e.status==='PDF'?'Documento PDF disponible en el expediente: ':'Evidencia no incorporada; consultar el expediente: ')+e.field;
function pairs(a){const r=[];for(let i=0;i<a.length;i+=2)r.push(a.slice(i,i+2));return r;}
function wordPhotos(m,zip){let rs='',body='',id=0;const groups=gallery(m);if(!groups.length)return '';
 for(const [gi,g] of groups.entries()){
  body+=wp('7.'+(gi+1)+'. '+g.group,{bold:true,keep:true,size:22});
  for(const item of g.items){body+=wp(item.field+' — Resultado: '+item.result,{bold:true,keep:true,size:20});
   for(const status of ['Observado','Conforme']){const ps=item.photos.filter(p=>p.status===status);if(!ps.length)continue;body+=wp('Fotografías '+(status==='Observado'?'observadas':'conformes'),{bold:true,keep:true,size:18});body+='<w:tbl><w:tblPr><w:tblW w:w="10400" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="CBD5E1"/>').join('')+'</w:tblBorders><w:tblCellMar><w:top w:w="100" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="5200"/><w:gridCol w:w="5200"/></w:tblGrid>';
    for(const pair of pairs(ps)){body+='<w:tr><w:trPr><w:cantSplit/></w:trPr>';for(const p of pair){const single=pair.length===1;id++;const [cx,cy]=dimensions(p,320,270);zip.file(`word/media/evidence${id}.jpg`,p.b64,{base64:true});rs+=`<Relationship Id="rId${id}" Type="${rel}/image" Target="media/evidence${id}.jpg"/>`;body+=`<w:tc><w:tcPr><w:tcW w:w="${single?10400:5200}" w:type="dxa"/>${single?'<w:gridSpan w:val="2"/>':''}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/><w:keepNext/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="${wpns}" xmlns:a="${drawing}" xmlns:r="${rel}"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Fotografía ${p.i}"/><a:graphic><a:graphicData uri="${picns}">${picture({...p,name:'Fotografía '+p.i},id,cx,cy)}</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`+wp(captionPhoto(p),{center:true,size:18,after:40})+'</w:tc>';}body+='</w:tr>';}body+='</w:tbl>';}
  }
 }
 if(rs&&DukeGeo.valid(m.geo))rs+=geoRel(m.geo);if(rs)zip.file('word/_rels/document.xml.rels',`<Relationships xmlns="${pkg}">${rs}</Relationships>`);return body;}
function htmlPhotos(m){const groups=gallery(m);if(!groups.length)return '';return groups.map((g,i)=>`<h3 style="background:#17396f;color:white;padding:6px;font-size:10pt;break-after:avoid">7.${i+1}. ${esc(g.group)}</h3>${g.items.map(item=>`<h4>${esc(item.field)} — Resultado: ${esc(item.result)}</h4>${['Observado','Conforme'].map(status=>{const ps=item.photos.filter(p=>p.status===status);return ps.length?`<h5>Fotografías ${status==='Observado'?'observadas':'conformes'}</h5><table>${pairs(ps).map(pair=>'<tr>'+pair.map(p=>`<td ${pair.length===1?'colspan="2"':''} style="width:50%;text-align:center;vertical-align:middle"><img src="${p.data}" style="max-width:100%;width:auto;max-height:65mm;object-fit:contain"><div style="margin-top:6px">${esc(captionPhoto(p))}</div></td>`).join('')+'</tr>').join('')}</table>`:''}).join('')}`).join('')}`).join('');}
function checklistExcelRows(m){const rows=[];for(const g of groupOrder){const items=(m.checkItems||[]).filter(c=>checklistGroup(c.texto)===g);if(!items.length)continue;rows.push(['',g,'','']);let itemNumber=0;for(const c of items){const row=(m.checklist||[]).find(x=>String(x[1])===String(c.texto));rows.push([++itemNumber,c.texto,c.resultado||'Sin evaluar',row?.[3]||'—']);}}return rows;}
function galleryRows(m){const rows=[],layout=[];for(const [i,g] of gallery(m).entries()){rows.push(['7.'+(i+1)+'. '+g.group,'']);layout.push({kind:'group',row:rows.length+3,text:rows[rows.length-1][0]});for(const item of g.items){rows.push([item.field+' — Resultado: '+item.result,'']);layout.push({kind:'item',row:rows.length+3,text:rows[rows.length-1][0]});for(const status of ['Observado','Conforme']){const ps=item.photos.filter(p=>p.status===status);if(!ps.length)continue;rows.push(['Fotografías '+(status==='Observado'?'observadas':'conformes'),'']);layout.push({kind:'status',row:rows.length+3,text:rows[rows.length-1][0]});for(const pair of pairs(ps)){rows.push([' ',' ']);layout.push({kind:'photo',row:rows.length+3,pair});rows.push([captionPhoto(pair[0]),pair[1]?captionPhoto(pair[1]):'']);layout.push({kind:'caption',row:rows.length+3,pair});}}}}return {rows,layout};}
async function excelPhotos(m,zip){let anchors='',rs='',id=0;const path='xl/worksheets/sheet4.xml';let x=await zip.file(path).async('string');const {layout}=galleryRows(m),merges=[];
 x=x.replace(/<cols>[\s\S]*?<\/cols>/,'<cols><col min="1" max="2" width="58" customWidth="1"/></cols>');
 for(const l of layout){const r=l.row,single=!l.pair||l.pair.length===1;if(single)merges.push(`A${r}:B${r}`);const height=l.kind==='photo'?185:l.kind==='group'?30:l.kind==='caption'?Math.max(42,...l.pair.map(p=>Math.ceil(captionPhoto(p).length/(single?100:50))*15+12)):60;
 const style=l.kind==='group'?3:4;const texts=l.kind==='photo'?['','']:l.kind==='caption'?[captionPhoto(l.pair[0]),l.pair[1]?captionPhoto(l.pair[1]):'']:[l.text||'',''];
 const rowRx=new RegExp('<row\\b[^>]*\\br="'+r+'"[^>]*(?:/>|>[\\s\\S]*?</row>)');const match=x.match(rowRx);if(!match)throw Error('No se pudo organizar la hoja de evidencias.');let row=match[0];if(texts){row=`<row r="${r}" ht="${height}" customHeight="1">${texts.map((t,j)=>`<c r="${j?'B':'A'}${r}" s="${style}" t="inlineStr"><is><t>${xp(t)}</t></is></c>`).join('')}</row>`;}else{row=row.replace(/<row\b([^>]*?)>/,(tag,at)=>'<row'+at.replace(/\s+(?:ht|customHeight)="[^"]*"/g,'')+` ht="${height}" customHeight="1">`).replace(/ s="[45]"/g,` s="${style}"`);}x=x.replace(rowRx,()=>row);
 if(l.kind==='photo')for(const [j,p] of l.pair.entries()){id++;const [cx,cy]=dimensions(p,330,230),off=Math.max(0,Math.round(((single?816:408)-cx/9525)/2*9525));zip.file(`xl/media/evidence${id}.jpg`,p.b64,{base64:true});rs+=`<Relationship Id="rId${id}" Type="${rel}/image" Target="../media/evidence${id}.jpg"/>`;anchors+=`<xdr:oneCellAnchor><xdr:from><xdr:col>${j}</xdr:col><xdr:colOff>${off}</xdr:colOff><xdr:row>${r-1}</xdr:row><xdr:rowOff>${Math.max(0,Math.round((185*12700-cy)/2))}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="Fotografía ${p.i}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;}}
 x=x.replace(/<mergeCells count="(\d+)">([\s\S]*?)<\/mergeCells>/,(_,n,body)=>`<mergeCells count="${+n+merges.length}">${body}${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`);
 if(anchors){x=x.replace('</worksheet>',`<drawing xmlns:r="${rel}" r:id="rIdEvidence"/></worksheet>`);zip.file('xl/worksheets/_rels/sheet4.xml.rels',`<Relationships xmlns="${pkg}"><Relationship Id="rIdEvidence" Type="${rel}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);zip.file('xl/drawings/drawing1.xml',`<xdr:wsDr xmlns:xdr="${xdr}" xmlns:a="${drawing}" xmlns:r="${rel}">${anchors}</xdr:wsDr>`);zip.file('xl/drawings/_rels/drawing1.xml.rels',`<Relationships xmlns="${pkg}">${rs}</Relationships>`);let types=await zip.file('[Content_Types].xml').async('string');types=types.replace('</Types>',(types.includes('Extension="jpg"')?'':'<Default Extension="jpg" ContentType="image/jpeg"/>')+'<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');zip.file('[Content_Types].xml',types);}zip.file(path,x);
}

const headers={checklist:['Ítem','Requisito','Resultado','Observaciones, fecha y estado'],meters:['Ítem','Descripción','Unidad','Cantidad']};
const basename=m=>'Informe_OM5_'+String(m.sector).replace(/[^\p{L}\p{N}_-]+/gu,'_').slice(0,70);
function download(blob,name,ctx){if(!ctx.valid()||ctx.dirty())throw Error('La consulta cambió. Abre nuevamente el expediente.');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
const clean=v=>typeof v==='number'&&Number.isFinite(v)?v:String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').slice(0,32767);
function summary04(m){
 const rows=[...m.fields],titles=[];
 const section=(title,values)=>{
  titles.push([rows.length+4,title]);
  rows.push([title,''],...values);
 };
 section('I. Datos generales del expediente',m.general.slice(0,-1));
 section('II. Resultados del checklist',m.summary);
 section('III. Metrado de redes eléctricas',m.meters.map(([,label,unit,value])=>[label+' ('+unit+')',value]));
 const refStart=4+rows.length;
 rows.push(...m.refRows);
 const geoRow=rows.length+5;
 section(geoTitle,[['Latitud, longitud y precisión',DukeGeo.text(m.geo)],...(DukeGeo.valid(m.geo)?[['Mapa del sector','Ver en Google Maps ↗']]:[])]);
 section('VI. Observaciones del supervisor',[['Observaciones del supervisor',m.general.at(-1)[1]||'Sin registrar']]);
 section('VII. Evidencias fotográficas',[['Panel fotográfico','Véase la hoja Evidencias.']]);
 const first=4+rows.length;
 rows.push(...planRows(m));
 section(titleResult,[['Resultado de supervisión',m.result]]);
 return {rows,titles,refStart,first,geoRow};
}
function definitions(m){return [
 {nombre:'Informe',titulo:'INFORME DE INSPECCIÓN OM5',headers:['Concepto','Detalle'],filas:[...summary04(m).rows,['Firma del personal técnico',m.signature?'Firma autorizada incorporada':'Sin firma incorporada']]},
 {nombre:'Checklist',titulo:'DETALLE DEL CHECKLIST OM5',headers:headers.checklist,filas:checklistExcelRows(m)},
 {nombre:'Metrados',titulo:'METRADOS DE REDES ELÉCTRICAS',headers:headers.meters,filas:m.meters},
 {nombre:'Evidencias',titulo:'EVIDENCIAS FOTOGRÁFICAS OM5',headers:['Panel fotográfico','Requisito asociado'],filas:galleryRows(m).rows}
 ].map(d=>({...d,filas:d.filas.map(r=>r.map(clean))}));}
async function excel(m,ctx){if(typeof hdBLibroProfesional_!=='function')throw Error('El exportador institucional no está disponible.');const defs=definitions(m);const original=await hdBLibroProfesional_('OM5',defs);const zip=await JSZip.loadAsync(await original.arrayBuffer());
 // Conservar los estilos institucionales; añadir únicamente alternancia y filtros a este informe.
 let st=await zip.file('xl/styles.xml').async('string');st=st.replace('<fills count="3">','<fills count="4">').replace('</fills>','<fill><patternFill patternType="solid"><fgColor rgb="FFEDF3FA"/><bgColor indexed="64"/></patternFill></fill></fills>').replace('<cellXfs count="5">','<cellXfs count="7">').replace('</cellXfs>','<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf></cellXfs>');zip.file('xl/styles.xml',st);
 for(let i=0;i<defs.length;i++){const d=defs[i],path='xl/worksheets/sheet'+(i+1)+'.xml';let x=await zip.file(path).async('string');x=x.replace(/<c\b([^>]*?)>/g,(tag,at)=>{const r=/\br="[A-Z]+(\d+)"/.exec(at);return r&&+r[1]>=4&&+r[1]<=d.filas.length+3&&+r[1]%2===0?tag.replace(/ s="4"/,' s="5"'):tag;});if(i===1){let itemNumber=0;for(let j=0;j<d.filas.length;j++){const row=d.filas[j],excelRow=j+4,isHeading=row[0]===''&&groupOrder.includes(String(row[1]||''));const rx=new RegExp('<row\\b[^>]*\\br="'+excelRow+'"[^>]*>[\\s\\S]*?<\\/row>');if(isHeading){x=x.replace(rx,match=>match.replace(new RegExp('<c\\b[^>]*\\br="A'+excelRow+'"[^>]*>[\\s\\S]*?<\\/c>'),'').replace(/<c\b([^>]*?)>/g,(tag,at)=>tag.replace(/\s+s="\d+"/,'').replace(/>$/,' s="6">')));itemNumber=0;}else{itemNumber++;x=x.replace(new RegExp('<c\\b([^>]*?)\\br="A'+excelRow+'"([^>]*)>[\\s\\S]*?<\\/c>'),'<c r="A'+excelRow+'" s="4" t="n"><v>'+itemNumber+'</v></c>');}}}if(d.filas.length&&i>0&&i<3)x=x.replace('</sheetData>','</sheetData><autoFilter ref="A3:'+XLSX.utils.encode_col(d.headers.length-1)+(d.filas.length+3)+'"/>');zip.file(path,x);}
 await excelPhotos(m,zip);await excelImages(m,zip,defs[0].filas.length);
 if(DukeGeo.valid(m.geo)){
  const path='xl/worksheets/sheet1.xml',row=summary04(m).geoRow;
  const folder='xl/worksheets/_rels/sheet1.xml.rels';
  const rs=zip.file(folder)?await zip.file(folder).async('string'):'<Relationships xmlns="'+pkg+'"></Relationships>';
  zip.file(folder,rs.replace('</Relationships>',geoRel(m.geo)+'</Relationships>'));
  const tags='<hyperlinks><hyperlink xmlns:r="'+rel+'" ref="B'+(row+1)+'" r:id="rGeo"/></hyperlinks>';
  let xml=await zip.file(path).async('string');
  xml=xml.replace(/<row\b[^>]*>/g,t=>t.includes(' r="'+row+'"')?t.replace(/ ht="[^"]*"/,' ht="44"'):t);
  zip.file(path,xml.replace('</mergeCells>','</mergeCells>'+tags));
 }
 const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});download(blob,basename(m)+'.xlsx',ctx);}
// REV277. En la hoja Informe, cada plano ocupa su propia fila antes del resultado.
const sectionPlans = 'VIII. Planos';
const titleResult = 'IX. Resultado de supervisión';
function planRows(m){
 return [[sectionPlans,''],...m.plans.flatMap(p=>[[p.title,''],[' ',' ']])];
}
async function excelImages(m,zip,n){
 const path='xl/worksheets/sheet1.xml';
 let x=await zip.file(path).async('string'),anchors='',relationships='',id=0;
 function embed(p,filename,label,row,cx,cy,left=0,top=0){
  id++;
  zip.file('xl/media/'+filename,p.b64,{base64:true});
  relationships+=`<Relationship Id="rId${id}" Type="${rel}/image" Target="../media/${filename}"/>`;
  anchors+=`<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${left}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${top}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="${esc(label)}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
 }
 if(m.plans.length){
  const {refStart,first,titles}=summary04(m);
  const merged=[];
  x=x.replace(/<cols>[\s\S]*?<\/cols>/,'<cols><col min="1" max="1" width="46" customWidth="1"/><col min="2" max="2" width="56" customWidth="1"/></cols>');
  function setRow(r,height,text,style){
   const rx=new RegExp('<row\\b[^>]*\\br="'+r+'"[^>]*?(?:/>|>[\\s\\S]*?</row>)');
   if(!rx.test(x))throw Error('No se pudo ubicar la fila del plano en Excel.');
   merged.push(`<mergeCell ref="A${r}:B${r}"/>`);
   x=x.replace(rx,()=>`<row r="${r}" ht="${height}" customHeight="1"><c r="A${r}" s="${style}" t="inlineStr"><is><t>${xp(text)}</t></is></c></row>`);
  }
  for(const [row,label] of titles)setRow(row,28,label,3);
  setRow(refStart,28,title06,3);
  m.refRows.slice(1).forEach(([value],i)=>{
   const lines=value.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/65)),0);
   setRow(refStart+1+i,Math.min(405,12+lines*18),value,4);
  });
  setRow(first,28,sectionPlans,3);
  m.plans.forEach((p,i)=>{
   const row=first+2+i*2;
   setRow(row-1,26,p.title,5);
   if(p.empty){setRow(row,18,'',4);return;}
   const [cx,cy]=dimensions(p,630,500);
   setRow(row,Math.ceil(cy/12700)+12,'',4);
   embed(p,'plan'+(i+1)+'.jpg',p.title,row-1,cx,cy,Math.round((670*9525-cx)/2),6*12700);
  });
  x=x.replace(/<mergeCells count="(\d+)">([\s\S]*?)<\/mergeCells>/,(_,count,body)=>
    `<mergeCells count="${Number(count)+merged.length}">${body}${merged.join('')}</mergeCells>`);
 }
 if(m.signature){
  const p=m.signature,[cx,cy]=dimensions(p,220,100),row=n+9;
  x=x.replace('</sheetData>',`<row r="${row}" ht="20" customHeight="1"><c r="A${row}" s="3" t="inlineStr"><is><t>Firma autorizada del personal técnico</t></is></c></row><row r="${row+1}" ht="${Math.max(30,Math.ceil(cy/12700)+10)}" customHeight="1"/><row r="${row+2}"><c r="A${row+2}" s="4" t="inlineStr"><is><t>${esc(m.who)}</t></is></c></row></sheetData>`).replace(/<dimension ref="[^"]*"\s*\/>/,`<dimension ref="A1:B${row+2}"/>`);
  embed(p,'signature.jpg','Firma autorizada',row,cx,cy);
 }
 if(!anchors){zip.file(path,x);return;}
 x=x.replace('</worksheet>',`<drawing xmlns:r="${rel}" r:id="rIdReportImages"/></worksheet>`);
 zip.file(path,x);
 zip.file('xl/worksheets/_rels/sheet1.xml.rels',`<Relationships xmlns="${pkg}"><Relationship Id="rIdReportImages" Type="${rel}/drawing" Target="../drawings/drawing2.xml"/></Relationships>`);
 zip.file('xl/drawings/drawing2.xml',`<xdr:wsDr xmlns:xdr="${xdr}" xmlns:a="${drawing}" xmlns:r="${rel}">${anchors}</xdr:wsDr>`);
 zip.file('xl/drawings/_rels/drawing2.xml.rels',`<Relationships xmlns="${pkg}">${relationships}</Relationships>`);
 let types=await zip.file('[Content_Types].xml').async('string');types=types.replace('</Types>',(types.includes('Extension="jpg"')?'':'<Default Extension="jpg" ContentType="image/jpeg"/>')+'<Override PartName="/xl/drawings/drawing2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
 zip.file('[Content_Types].xml',types);}
const wns='http://schemas.openxmlformats.org/wordprocessingml/2006/main', rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg='http://schemas.openxmlformats.org/package/2006/relationships';
const xp=v=>esc(clean(v));
function wp(v,opt={}){const lines=String(clean(v)).split(/\r?\n/);return '<w:p><w:pPr>'+ (opt.center?'<w:jc w:val="center"/>':'')+(opt.keep?'<w:keepNext/>':'')+'<w:spacing w:after="'+(opt.after??90)+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma"/><w:sz w:val="'+(opt.size||20)+'"/><w:color w:val="'+(opt.white?'FFFFFF':'142B56')+'"/>'+(opt.bold?'<w:b/>':'')+'</w:rPr>'+lines.map((l,i)=>(i?'<w:br/>':'')+'<w:t xml:space="preserve">'+xp(l)+'</w:t>').join('')+'</w:r></w:p>';}
function wt(h,rows){const n=h?h.length:2, widths=n===2?[2600,7800]:Array(n).fill(Math.floor(10400/n));const row=(r,head,i)=>'<w:tr><w:trPr>'+(head?'<w:tblHeader/>':'')+'</w:trPr>'+Array.from({length:n},(_,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/><w:shd w:fill="'+(head?'103C80':i%2===0?'EDF3FA':'FFFFFF')+'"/></w:tcPr>'+wp(r[j],{bold:head||(!h&&j===0),white:head,size:18,after:50})+'</w:tc>').join('')+'</w:tr>';return '<w:tbl><w:tblPr><w:tblW w:w="10400" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="CBD5E1"/>').join('')+'</w:tblBorders><w:tblCellMar><w:top w:w="65" w:type="dxa"/><w:left w:w="85" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+(h?row(h,true,0):'')+(rows.length?rows:[['Sin registros']]).map((r,i)=>row(r,false,i)).join('')+'</w:tbl>';}
function geoRel(g){
 return '<Relationship Id="rGeo" Type="'+rel+'/hyperlink" Target="'+esc(DukeGeo.url(g))+'" TargetMode="External"/>';
}
function geoWord(g,zip){
 if(!DukeGeo.valid(g))return wp('Sin registrar');
 zip.file('word/_rels/document.xml.rels','<Relationships xmlns="'+pkg+'">'+geoRel(g)+'</Relationships>');
 return wp('Latitud, longitud y precisión · '+DukeGeo.text(g),{keep:true})+
  '<w:p><w:hyperlink xmlns:r="'+rel+'" r:id="rGeo"><w:r><w:rPr><w:color w:val="155AAA"/><w:u w:val="single"/></w:rPr><w:t>Ver sector en Google Maps</w:t></w:r></w:hyperlink></w:p>';
}
async function word(m,ctx){if(!window.JSZip)throw Error('El componente Word no está disponible.');const zip=new JSZip(),prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',heading=t=>wp(t,{bold:true,size:24,keep:true,after:110});let body=wp('HIDRANDINA S.A.',{bold:true,size:32})+wp('GERENCIA COMERCIAL · VENTAS Y CLIENTES MENORES',{bold:true})+wp('INFORME DE INSPECCIÓN OM5',{bold:true,center:true,size:30})+wt(null,m.fields)+heading('I. Datos generales del expediente')+wt(null,m.general.slice(0,-1))+heading('II. Resultados del checklist')+wt(null,m.summary)+groupOrder.map(g=>heading(g+' ('+(m.checkItems||[]).filter(c=>checklistGroup(c.texto)===g).length+' requisitos)')+wt(headers.checklist,m.checklist.filter(row=>checklistGroup(row[1])===g))).join('')+heading('III. Metrado de redes eléctricas')+wt(headers.meters,m.meters)+heading(title06)+wp(m.reference)+heading(geoTitle)+geoWord(m.geo,zip)+heading('VI. Observaciones del supervisor')+wt(null,m.general.slice(-1))+heading('VII. Evidencias fotográficas')+wordPhotos(m,zip)+await wordPlans(m,zip,heading)+heading(titleResult)+wp(m.result)+(m.signature?await wordSignature(m,zip):wp('Sin firma incorporada',{center:true}))+wp('________________________________',{center:true})+wp(m.who,{bold:true,center:true})+wp('Personal técnico responsable',{center:true});
 zip.file('[Content_Types].xml',prefix+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');zip.file('_rels/.rels',prefix+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>');zip.file('word/document.xml',prefix+'<w:document xmlns:w="'+wns+'"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="753" w:bottom="900" w:left="753" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>');const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});download(blob,basename(m)+'.docx',ctx);}
async function wordPlans(m,zip,heading){
 let body=heading(sectionPlans);
 for(const [i,p] of m.plans.entries()){
  body+=wp(p.title,{bold:true,keep:true,size:21});
  if(p.empty){body+=wp('');continue;}
  body+=await wordImage(p,zip,m.photos.length+i+1,'plan'+(i+1)+'.jpg',p.title,650,800);
 }
 return body;
}
function wordSignature(m,zip){
 return wordImage(m.signature,zip,m.photos.length+m.plans.length+1,'signature.jpg','Firma autorizada',220,100);
}
async function wordImage(p,zip,id,file,label,maxW,maxH){
 const [cx,cy]=dimensions(p,maxW,maxH),path='word/_rels/document.xml.rels';zip.file('word/media/'+file,p.b64,{base64:true});let rs=zip.file(path)?await zip.file(path).async('string'):`<Relationships xmlns="${pkg}"></Relationships>`;rs=rs.replace('</Relationships>',`<Relationship Id="rId${id}" Type="${rel}/image" Target="media/${file}"/></Relationships>`);zip.file(path,rs);return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="${wpns}" xmlns:a="${drawing}" xmlns:r="${rel}"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${esc(label)}"/><a:graphic><a:graphicData uri="${picns}">${picture(p,id,cx,cy)}</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;}
function tbl(h,rows){return `<table>${h?'<thead><tr>'+h.map(x=>`<th>${esc(x)}</th>`).join('')+'</tr></thead>':''}<tbody>${rows.length?rows.map(r=>'<tr>'+r.map(v=>`<td>${esc(v??'')}</td>`).join('')+'</tr>').join(''):`<tr><td colspan="${h?.length||2}">Sin registros</td></tr>`}</tbody></table>`;}
function htmlPlans(m){
 return `<h2>${sectionPlans}</h2>`+m.plans.map(p=>`
  <figure style="margin:0 0 14px;break-inside:avoid;page-break-inside:avoid">
   <figcaption style="background:#17396f;color:white;font-weight:bold;padding:6px;font-size:10pt;print-color-adjust:exact">${esc(p.title)}</figcaption>
   ${p.empty ? '' : `<img src="${p.data}" alt="${esc(p.title)}" width="${Math.max(1,Math.round(p.w*Math.min(1,460/p.w,520/p.h)))}" height="${Math.max(1,Math.round(p.h*Math.min(1,460/p.w,520/p.h)))}" style="display:block;margin:6px auto;width:auto;height:auto;max-width:100%;max-height:205mm;object-fit:contain">`}
  </figure>`).join('');
}
function html(m){return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Informe de inspección OM5</title><style>@page{size:A4;margin:15mm}body{font:11pt Arial,sans-serif;color:#172b48;line-height:1.35;margin:0}h1{font-size:17pt;color:#17396f;text-align:center}h2{font-size:12pt;color:#17396f;margin-top:20px;break-after:avoid}header{border-bottom:3px solid #17396f;padding-bottom:10px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:6px 0 12px}td,th{border:1px solid #cbd5e1;padding:6px;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap;font-size:9pt}th{background:#e8eff9;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}p{overflow-wrap:anywhere}.sign{margin:45px auto 0;text-align:center;width:70%;border-top:1px solid #333;padding-top:8px}</style><header><strong>HIDRANDINA S.A.</strong><br>GERENCIA COMERCIAL · VENTAS Y CLIENTES MENORES</header><h1>INFORME DE INSPECCIÓN OM5</h1>${tbl(null,m.fields)}<h2>I. Datos generales del expediente</h2>${tbl(null,m.general.slice(0,-1))}<h2>II. Resultados del checklist</h2>${tbl(null,m.summary)}${groupOrder.map(g=>`<h3>${esc(g)} (${(m.checkItems||[]).filter(c=>checklistGroup(c.texto)===g).length} requisitos)</h3>${tbl(headers.checklist,m.checklist.filter(row=>checklistGroup(row[1])===g))}`).join('')}<h2>III. Metrado de redes eléctricas</h2>${tbl(headers.meters,m.meters)}<h2>${title06}</h2><p style="white-space:pre-wrap;padding:9px;border:1px solid #cbd5e1">${esc(m.reference)}</p><div style="break-inside:avoid"><h2>${geoTitle}</h2><p>Latitud, longitud y precisión · ${DukeGeo.text(m.geo)} &nbsp; ${DukeGeo.link(m.geo)}</p></div><h2>VI. Observaciones del supervisor</h2>${tbl(null,m.general.slice(-1))}<h2>VII. Evidencias fotográficas</h2>${htmlPhotos(m)}${htmlPlans(m)}<h2>${titleResult}</h2><p>${esc(m.result)}</p><div style="text-align:center;margin-top:25px">${m.signature?`<img src="${m.signature.data}" style="max-width:55mm;max-height:25mm;object-fit:contain" alt="Firma autorizada">`:`<small>Sin firma incorporada</small>`}</div><div class="sign" style="margin-top:4px">${esc(m.who)}<br>Personal técnico responsable</div></html>`;}
function pdf(m,w){if(!w)throw Error('Permite las ventanas emergentes para imprimir o guardar el informe en PDF.');w.opener=null;w.document.open();w.document.write(html(m));w.document.close();const b=w.document.createElement('button');b.textContent='Imprimir / Guardar como PDF';b.style.cssText='padding:10px;margin:10px;cursor:pointer';b.onclick=()=>w.print();w.document.body.prepend(b);const s=w.document.createElement('style');s.textContent='@media print{button{display:none}} @media screen{body{max-width:900px;margin:24px auto;padding:20px}}';w.document.head.append(s);}
function reportError(e){if(typeof window.hdAviso171_==='function')window.hdAviso171_('No se pudo generar el informe','error',String(e.message||e));else window.alert(String(e.message||e));}
async function generateFromContext(record,ctx,format,popup){
 if(!record||!ctx||!ctx.valid())throw Error('La consulta ya no está vigente. Vuelve a intentarlo.');
 if(ctx.dirty?.())throw Error('Hay cambios pendientes. Guarda antes de generar el informe.');
 const f=String(format||'pdf').toLowerCase();if(!['pdf','docx','xlsx'].includes(f))throw Error('Formato de informe no válido.');
 ensure(ctx);let first,signed;
 // Los flujos que ofrecen carga consolidada recuperan inspección y firma en
 // una sola operación de servidor. Los formularios existentes conservan su
 // validación vigente mediante verify/signature.
 if(typeof ctx.loadReport==='function'){const payload=await ctx.loadReport(f);ensure(ctx);first=payload?.record;signed=payload;if(!first)throw Error('No se pudo recuperar la inspección para el informe.');}
 else{first=await ctx.verify();ensure(ctx);signed=await ctx.signature(f);ensure(ctx);if(JSON.stringify(first)!==JSON.stringify(signed.record))throw Error('Los datos de la inspección cambiaron. Vuelve a ejecutar el informe.');}
 const m=model(first);await photos(m,ctx);ensure(ctx);
 if(signed?.firma)m.signature=await decodeSignature(signed.firma);
 if(signed?.avisoFirma)m.fields.push(['Aviso de firma',signed.avisoFirma]);
 ensure(ctx);if(f==='xlsx')await excel(m,ctx);else if(f==='docx')await word(m,ctx);else pdf(m,popup);
 return true;
}
window.HDInformeOM5={controls,generateFromContext,clear:()=>entries.clear()};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-hd179-report]');if(!b||b.disabled)return;b.disabled=true;let popup=null;const old=b.innerHTML;try{const entry=entries.get(b.dataset.hd179Report);if(!entry||!entry.ctx.valid())throw Error('La consulta ya no está vigente. Abre nuevamente el expediente.');if(entry.ctx.dirty())throw Error('Guarda los cambios antes de generar el informe.');verify06(b,entry.r);if(entry.ctx.unsaved?.()&&!window.confirm('El informe incluirá únicamente los datos guardados. ¿Continuar?'))return;let m;const f=b.parentElement.querySelector('[data-hd179-format]').value;if(f==='pdf'){popup=window.open('','_blank');if(!popup)throw Error('Permite las ventanas emergentes para generar el PDF.');popup.opener=null;popup.document.body.textContent='Preparando informe y evidencias…';}if(b.closest('#hdiOpsBody'))b.innerHTML='<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Procesando...';else b.textContent='Preparando informe…';const first=await entry.ctx.verify();verify06(b,first);m=model(first);await photos(m,entry.ctx);ensure(entry.ctx);const signed=await entry.ctx.signature(f);ensure(entry.ctx);if(JSON.stringify(first)!==JSON.stringify(signed.record))throw Error('Los datos de la inspección cambiaron. Actualiza la consulta.');if(signed.firma)m.signature=await decodeSignature(signed.firma);if(signed.avisoFirma)m.fields.push(['Aviso de firma',signed.avisoFirma]);ensure(entry.ctx);if(f==='xlsx')await excel(m,entry.ctx);else if(f==='docx')await word(m,entry.ctx);else pdf(m,popup);}catch(err){if(popup&&!popup.closed)popup.close();reportError(err);}finally{b.innerHTML=old;b.disabled=false;}});
})();
