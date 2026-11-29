/* REV214: visibilidad centralizada; no concede permisos de servidor. */
(function(){'use strict';
const $=id=>document.getElementById(id);
function policy(){
 const signed=typeof currentUser!=='undefined'&&!!currentUser&&!!window.hidraSessionToken&&document.body.dataset.hdAuthState==='app';
 const role=signed?hdCanonRolJS_(currentUser.tipo):'';
 const doc=signed&&hdPuedeModulo_('Documentos'),om=signed&&hdPuedeModulo_('OM5'),uia=signed&&hdPuedeModulo_('UIA');
 const admin=signed&&role==='Administrador',visitor=/^(Visitante|Visita)/i.test(role),mount=role==='Operador Montaje OM5';
 const insp=om&&!!window.HDInspecciones?.allowed(),supervisor=insp&&!!window.HDInspecciones?.supervisor();
 return {signed,doc,om,uia,admin,insp,supervisor,person:signed&&hdPuedeAdministrarUsuarios_(),backup:signed&&hdPuedeRespaldar_(),tray:signed&&!visitor&&!mount&&(doc||insp),writeDoc:doc&&!visitor&&!mount,writeAmpl:om&&!visitor&&!mount};
}
function tabs(p){return {ejecutivo:p.signed,documentos:p.doc,om5:p.om,uia:p.uia,ocr:p.om||p.uia,dashboard:p.doc,'dash-ampl':p.om&&p.uia,'inspecciones-om5':p.insp,'dash-insp-om5':p.supervisor,reportes:p.doc||p.om||p.uia,personal:p.person,catalogos:p.admin,copias:p.backup};}
function show(el,ok){if(el)el.toggleAttribute('data-hd214-denied',!ok);}
function sync(){
 const p=policy(),t=tabs(p);
 for(const [k,v] of Object.entries(t)){show($('tab-btn-'+k),v);document.querySelectorAll('[data-mobile-tab="'+k+'"]').forEach(el=>show(el,v));}
 const extra={hdBandeja195Launch:p.tray,hdOM5Group197:p.om,hdObs193Launch:p.insp,hdMemoLaunch:p.om,hdRoles208Launch:p.admin,hdMenuConfig:p.admin,firma188Profile:p.signed,hdMenuSalir:p.signed};
 for(const [id,v] of Object.entries(extra))show($(id),v);
 const headings=$('hdExecutiveSidebar')?.querySelectorAll('.hd-side-heading')||[];
 [p.doc||p.om||p.uia,t.dashboard||t['dash-ampl']||t['dash-insp-om5']||t.reportes,p.person||p.admin||p.backup].forEach((v,i)=>show(headings[i],v));
 show($('hdKpiDocCard'),p.doc);show($('hdKpiOM5Card'),p.om);show($('hdKpiUIACard'),p.uia);
 show($('hdExecDocChart')?.closest('article'),p.doc);show($('hdExecOM5Chart')?.closest('article'),p.om);
 document.querySelectorAll('#tab-ejecutivo [data-hd-doc-action]').forEach(el=>show(el,p.writeDoc));
 document.querySelectorAll('#tab-ejecutivo [data-hd-ampl-action]').forEach(el=>show(el,p.writeAmpl));
 show(document.querySelector('#tab-ejecutivo .hd-quick-links button[onclick="switchTab(\'ocr\')"]'),t.ocr);
 show(document.querySelector('#tab-ejecutivo .hd-quick-links button[onclick="switchTab(\'reportes\')"]'),t.reportes);
 show($('hdExecBackup'),p.backup);
 show($('btnNuevoDocHeader'),p.writeDoc);
}
window.HDMenu214={sync,canTab:id=>!!tabs(policy())[id]};
sync();
})();
