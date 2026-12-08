/* HIDRANDINA_VENTAS — Herramienta independiente: Cálculo de caída de tensión. */
(function(){
  'use strict';
  const TAB='calculo-caida-tension';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(){
    const nav=$('hdExecutiveSidebar'), main=$('hdMainContent');
    if(!nav||!main||$('tab-btn-'+TAB)||$('tab-'+TAB))return;
    const adminHeading=[...nav.querySelectorAll('.hd-side-heading')].find(h=>String(h.textContent||'').trim().toLocaleUpperCase('es-PE')==='ADMINISTRACIÓN');
    if(!adminHeading)return;
    const heading=document.createElement('div');
    heading.className='hd-side-heading'; heading.textContent='HERRAMIENTA'; heading.dataset.hdCalcHeading='1';
    const btn=document.createElement('button');
    btn.type='button'; btn.id='tab-btn-'+TAB; btn.className='tab-btn hd-side-item';
    btn.innerHTML='<i class="fa-solid fa-bolt"></i><span>Cálculo de caída de tensión</span>';
    btn.addEventListener('click',()=>{if(typeof window.switchTab==='function')window.switchTab(TAB);else if(typeof switchTab==='function')switchTab(TAB);});
    adminHeading.insertAdjacentElement('beforebegin',heading); heading.insertAdjacentElement('afterend',btn);
    const section=document.createElement('section');
    section.id='tab-'+TAB; section.className='hidden hd-ampl-section hdct-root';
    section.innerHTML=`
      <div class="hdct-header"><div class="hdct-mark"><i class="fa-solid fa-bolt"></i></div><div><h2>Cálculo de caída de tensión</h2><p>Herramienta de evaluación eléctrica</p></div></div>
      <div class="hdct-card">
        <h3>01 · Tipo de conexión</h3>
        <div class="hdct-types" role="group" aria-label="Tipo de conexión">
          <label><input type="radio" name="hdctTipo" value="mono" checked><span>Monofásica</span></label>
          <label><input type="radio" name="hdctTipo" value="estrella"><span>Trifásica estrella (Y)</span></label>
          <label><input type="radio" name="hdctTipo" value="delta"><span>Trifásica delta (Δ)</span></label>
        </div>
        <h3>02 · Parámetros eléctricos</h3>
        <div class="hdct-grid">
          <label>Tensión de línea (V)<input id="hdctV" type="number" min="1" step="any" value="220"></label>
          <label>Corriente de línea (A)<input id="hdctI" type="number" min="0" max="200" step="any" value="0"><input class="hdct-range" id="hdctIRange" type="range" min="0" max="200" step="1" value="0"><small>0 – 200 A</small></label>
          <label>Longitud (m)<input id="hdctL" type="number" min="0" max="2000" step="any" value="0"><input class="hdct-range" id="hdctLRange" type="range" min="0" max="2000" step="1" value="0"><small>0 – 2 000 m</small></label>
          <label>Sección (mm²)<input id="hdctS" type="number" min="0" max="120" step="0.5" value="0"><input class="hdct-range" id="hdctSRange" type="range" min="0" max="120" step="0.5" value="0"><small>0 – 120 mm²</small></label>
          <label>Material<select id="hdctMaterial"><option value="al" selected>Aluminio</option><option value="cu">Cobre</option></select></label>
          <label>Factor de potencia<input id="hdctFp" type="number" min="0.01" max="1" step="0.01" value="0.90"></label>
          <label class="hdct-wide">Reactancia (Ω/km)<input id="hdctX" type="number" min="0" step="any" value="0.08"></label>
        </div>
        <div class="hdct-actions"><button type="button" id="hdctClear" class="hdct-btn hdct-btn-secondary"><i class="fa-solid fa-eraser"></i> Limpiar</button><button type="button" id="hdctCalculate" class="hdct-btn hdct-btn-primary"><i class="fa-solid fa-calculator"></i> Calcular</button></div>
        <p class="hdct-error" id="hdctError" role="alert" hidden></p>
      </div>
      <div class="hdct-card">
        <h3>03 · Resultados</h3>
        <div class="hdct-results">
          <article class="hdct-result hdct-drop"><span>Caída de tensión</span><strong id="hdctDropV">— V</strong><b id="hdctDropPct">— %</b>
            <div class="hdct-track"><div id="hdctBar"></div></div><small>Barra de referencia: 5 %</small><p id="hdctStatus" aria-live="polite">Ingrese los parámetros para calcular.</p>
          </article>
          <article class="hdct-result"><span>Tensión final</span><strong id="hdctFinal">— V</strong></article>
          <article class="hdct-result"><span>Potencia activa</span><strong id="hdctPower">— kW</strong></article>
        </div>
      </div>
      <p class="hdct-note">Cálculo demostrativo con conductor uniforme y carga equilibrada en trifásico. Verifique ampacidad, protecciones, condiciones de instalación y límites exigidos por la normativa aplicable antes de utilizar el resultado en un diseño.</p>`;
    main.appendChild(section);
    window.HDMenu214?.sync?.();
    const style=document.createElement('style'); style.id='hdctStyles'; style.textContent=`
      /* Presentación institucional compacta: alcance exclusivo de la calculadora */
      #tab-${TAB}{min-width:0;padding-top:0}
      #tab-${TAB} .hdct-header{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:12px;background:linear-gradient(105deg,#081a47 0%,#1455a5 100%);color:#fff;margin:0 0 10px;box-shadow:0 3px 10px #102f6518}
      #tab-${TAB} .hdct-mark{width:38px;height:38px;display:grid;place-items:center;border-radius:9px;background:#ffffff20;font-size:19px;flex:none}
      #tab-${TAB} .hdct-header h2{font-size:19px!important;line-height:1.2;font-weight:800;margin:0;color:#fff!important;letter-spacing:-.02em}
      #tab-${TAB} .hdct-header p{font-size:11px;margin:2px 0 0;color:#e5efff}
      #tab-${TAB} .hdct-card{background:#fff;border:1px solid #cbdcf2;border-radius:10px;padding:12px 14px;margin:0 0 10px;box-shadow:0 2px 7px #153b6b08;min-width:0}
      #tab-${TAB} .hdct-card h3{font-size:13px;line-height:1.25;font-weight:800;color:#103b78;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #e0eaf7}
      #tab-${TAB} .hdct-card h3:not(:first-child){margin-top:12px}
      #tab-${TAB} .hdct-types{display:flex;flex-wrap:wrap;gap:7px}
      #tab-${TAB} .hdct-types label{display:flex;align-items:center;gap:7px;border:1px solid #c5d7ed;border-radius:7px;padding:7px 10px;color:#173b70;font-size:12px;font-weight:700;cursor:pointer;background:#f6f9fe}
      #tab-${TAB} .hdct-types label:has(input:checked){border-color:#1455c8;background:#eaf2ff;color:#103f88}
      #tab-${TAB} .hdct-types input{accent-color:#1455c8;width:15px;height:15px;margin:0}
      #tab-${TAB} .hdct-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 10px}
      #tab-${TAB} .hdct-grid label{display:flex;flex-direction:column;gap:4px;min-width:0;color:#173b70;font-size:11px;font-weight:700}
      #tab-${TAB} .hdct-grid input,#tab-${TAB} .hdct-grid select{width:100%;height:35px;box-sizing:border-box;border:1px solid #bfd2ec;border-radius:7px;padding:6px 9px;background:#fff;color:#12396f;font-family:inherit;font-size:13px;font-weight:500;min-width:0;outline:none}
      #tab-${TAB} .hdct-grid input:focus,#tab-${TAB} .hdct-grid select:focus{border-color:#1455c8;box-shadow:0 0 0 2px #1455c81a}
      #tab-${TAB} .hdct-wide{grid-column:span 2}
      #tab-${TAB} .hdct-range{width:100%;height:14px;margin:2px 0 0;accent-color:#1455c8;cursor:pointer}
      #tab-${TAB} .hdct-grid label small{font-size:10px;color:#667d99;font-weight:500}
      #tab-${TAB} .hdct-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}
      #tab-${TAB} .hdct-btn{min-height:34px;padding:6px 15px;border-radius:7px;border:1px solid #1455a5;font-family:inherit;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px}
      #tab-${TAB} .hdct-btn-primary{background:#195bb2;color:#fff}
      #tab-${TAB} .hdct-btn-secondary{background:#fff;color:#123d78;border-color:#a9c2e4}
      #tab-${TAB} .hdct-results{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
      #tab-${TAB} .hdct-result{min-width:0;background:#f5f8fd;border:1px solid #cfddf0;border-radius:8px;padding:10px 11px;display:flex;flex-direction:column;gap:4px}
      #tab-${TAB} .hdct-result span{font-size:11px;color:#4e6789;font-weight:700}
      #tab-${TAB} .hdct-result strong{font-size:21px;line-height:1.15;color:#103b78;font-weight:800;font-variant-numeric:tabular-nums}
      #tab-${TAB} .hdct-result b{font-size:14px;color:#103b78}
      #tab-${TAB} .hdct-track{height:9px;background:#dce7f5;border-radius:99px;overflow:hidden;margin-top:5px}
      #tab-${TAB} .hdct-track div{height:100%;width:0;background:#23965b;border-radius:99px;transition:width .2s}
      #tab-${TAB} .hdct-result small{font-size:10px;color:#667d99}
      #tab-${TAB} .hdct-result p{font-size:11px;font-weight:700;color:#24764a;margin:1px 0 0}
      #tab-${TAB} .hdct-error{margin:8px 0 0;padding:8px 10px;border-radius:7px;background:#fff1f1;color:#a32121;font-size:12px;font-weight:700}
      #tab-${TAB} .hdct-note{font-size:10px;line-height:1.4;color:#667b96;margin:3px 2px}
      @media(max-width:900px){#tab-${TAB} .hdct-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:700px){
        #tab-${TAB} .hdct-header{padding:10px 12px;margin-bottom:8px;border-radius:9px}
        #tab-${TAB} .hdct-mark{width:32px;height:32px;font-size:16px}
        #tab-${TAB} .hdct-header h2{font-size:16px!important}
        #tab-${TAB} .hdct-card{padding:9px 10px;margin-bottom:8px;border-radius:8px}
        #tab-${TAB} .hdct-card h3{font-size:12px;margin-bottom:7px;padding-bottom:5px}
        #tab-${TAB} .hdct-types{gap:5px}
        #tab-${TAB} .hdct-types label{padding:6px 8px;font-size:11px}
        #tab-${TAB} .hdct-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 8px}
        #tab-${TAB} .hdct-grid label{font-size:10px}
        #tab-${TAB} .hdct-grid input,#tab-${TAB} .hdct-grid select{height:33px;font-size:12px}
        #tab-${TAB} .hdct-wide{grid-column:span 2}
        #tab-${TAB} .hdct-actions{justify-content:flex-end}
        #tab-${TAB} .hdct-btn{min-height:34px;padding:6px 12px}
        #tab-${TAB} .hdct-results{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        #tab-${TAB} .hdct-result{padding:8px}
        #tab-${TAB} .hdct-result:first-child{grid-column:1/-1}
        #tab-${TAB} .hdct-result strong{font-size:19px}
      }
    `; document.head.appendChild(style);
    const pairs=[['hdctIRange','hdctI'],['hdctLRange','hdctL'],['hdctSRange','hdctS']];
    pairs.forEach(([rangeId,inputId])=>{
      const range=$(rangeId), input=$(inputId);
      range?.addEventListener('input',()=>{input.value=range.value;});
      input?.addEventListener('input',()=>{if(input.value!==''&&Number.isFinite(Number(input.value)))range.value=String(Math.max(Number(range.min),Math.min(Number(range.max),Number(input.value))));});
    });
    $('hdctCalculate')?.addEventListener('click',calculate);
    $('hdctClear')?.addEventListener('click',clearForm);
    clearResults();
    window.HDMenu214?.sync?.();
  }
  function clearResults(){
    ['hdctDropV','hdctDropPct','hdctFinal','hdctPower'].forEach(id=>{if($(id))$(id).textContent='—';});
    if($('hdctBar'))$('hdctBar').style.width='0%';
    if($('hdctStatus'))$('hdctStatus').textContent='Ingrese los parámetros y pulse Calcular.';
    if($('hdctError')){$('hdctError').hidden=true;$('hdctError').textContent='';}
  }
  function clearForm(){
    $('hdctV').value='220'; $('hdctI').value='0'; $('hdctL').value='0'; $('hdctS').value='0';
    $('hdctMaterial').value='al'; $('hdctFp').value='0.90'; $('hdctX').value='0.08';
    document.querySelector('input[name="hdctTipo"][value="mono"]').checked=true;
    [['hdctIRange','0'],['hdctLRange','0'],['hdctSRange','0']].forEach(([id,value])=>{if($(id))$(id).value=value;});
    clearResults();
  }
  function calculate(){
    const n=id=>Number($(id)?.value), v=n('hdctV'),i=n('hdctI'),l=n('hdctL'),s=n('hdctS'),fp=n('hdctFp'),x=n('hdctX');
    const material=$('hdctMaterial')?.value, type=document.querySelector('input[name="hdctTipo"]:checked')?.value||'mono';
    const err=$('hdctError'); if(!err)return;
    const valid=[v,i,l,s,fp,x].every(Number.isFinite)&&v>0&&i>0&&i<=200&&l>0&&l<=2000&&s>0&&s<=120&&fp>0&&fp<=1&&x>=0;
    if(!valid){err.hidden=false;err.textContent='Para calcular, ingrese corriente y longitud mayores que cero, sección mayor que cero (máx. 120 mm²), corriente hasta 200 A, longitud hasta 2 000 m y factor de potencia entre 0 y 1.';['hdctDropV','hdctDropPct','hdctFinal','hdctPower'].forEach(id=>$(id).textContent='—');$('hdctBar').style.width='0%';$('hdctStatus').textContent='Pendiente de datos válidos.';return;}
    err.hidden=true;
    const rho=material==='cu'?0.01724:0.02826, sin=Math.sqrt(Math.max(0,1-fp*fp));
    const r=rho*l/s, xt=x*l/1000, factor=type==='mono'?2:Math.sqrt(3);
    const drop=factor*i*(r*fp+xt*sin), pct=drop/v*100, finalV=v-drop;
    const power=type==='mono'?v*i*fp/1000:Math.sqrt(3)*v*i*fp/1000;
    $('hdctDropV').textContent=drop.toFixed(2)+' V'; $('hdctDropPct').textContent=pct.toFixed(2)+' %';
    $('hdctFinal').textContent=finalV.toFixed(2)+' V'; $('hdctPower').textContent=power.toFixed(2)+' kW';
    $('hdctBar').style.width=Math.min(100,pct/5*100)+'%'; $('hdctBar').style.background=pct>5?'#d94343':'#23965b';
    $('hdctStatus').textContent=pct>5?'La línea pierde '+drop.toFixed(2)+' V ('+pct.toFixed(2)+' %). Supera el 5 % de referencia.':'La línea pierde '+drop.toFixed(2)+' V ('+pct.toFixed(2)+' %). Dentro del 5 % de referencia.'; $('hdctStatus').style.color=pct>5?'#b42323':'#24764a';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
