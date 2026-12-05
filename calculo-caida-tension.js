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
      <div class="hdct-header"><div class="hdct-mark"><i class="fa-solid fa-bolt"></i></div><div><h2>Calculo de caida de tension</h2><p>Herramienta de evaluación eléctrica</p></div></div>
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
          <label>Corriente de línea (A)<input id="hdctI" type="number" min="0.01" step="any" value="25"></label>
          <label>Longitud (m)<input id="hdctL" type="number" min="0.01" step="any" value="35"></label>
          <label>Sección (mm²)<input id="hdctS" type="number" min="0.01" step="any" value="6"></label>
          <label>Material<select id="hdctMaterial"><option value="cu">Cobre</option><option value="al">Aluminio</option></select></label>
          <label>Factor de potencia<input id="hdctFp" type="number" min="0.01" max="1" step="0.01" value="0.90"></label>
          <label class="hdct-wide">Reactancia (Ω/km)<input id="hdctX" type="number" min="0" step="any" value="0.08"></label>
        </div>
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
      #tab-${TAB}{min-width:0} .hdct-header{display:flex;align-items:center;gap:14px;padding:20px 24px;border-radius:18px;background:linear-gradient(110deg,#10366f,#1b5ba5);color:#fff;margin-bottom:16px;box-shadow:0 8px 22px #123e7518}
      #tab-${TAB} .hdct-mark{width:46px;height:46px;display:grid;place-items:center;border-radius:12px;background:#ffffff20;font-size:23px;flex:none}
      #tab-${TAB} .hdct-header h2{font-size:24px;font-weight:800;margin:0} #tab-${TAB} .hdct-header p{font-size:13px;margin:3px 0 0;color:#e0edff}
      #tab-${TAB} .hdct-card{background:#fff;border:1px solid #d4e1f2;border-radius:14px;padding:18px;margin-bottom:14px;box-shadow:0 3px 12px #153b6b0a;min-width:0}
      #tab-${TAB} .hdct-card h3{font-size:15px;font-weight:800;color:#173f78;margin:0 0 13px}
      #tab-${TAB} .hdct-card h3:not(:first-child){margin-top:20px}
      #tab-${TAB} .hdct-types{display:flex;flex-wrap:wrap;gap:9px}
      #tab-${TAB} .hdct-types label{display:flex;align-items:center;gap:8px;border:1px solid #c6d7ed;border-radius:9px;padding:10px 13px;color:#24466f;font-size:13px;font-weight:700;cursor:pointer;background:#f8fbff}
      #tab-${TAB} .hdct-types input{accent-color:#1759ad;width:16px;height:16px}
      #tab-${TAB} .hdct-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      #tab-${TAB} .hdct-grid label{display:flex;flex-direction:column;gap:6px;min-width:0;color:#24466f;font-size:12px;font-weight:700}
      #tab-${TAB} .hdct-grid input,#tab-${TAB} .hdct-grid select{width:100%;height:42px;box-sizing:border-box;border:1px solid #c4d6ed;border-radius:8px;padding:8px 10px;background:#fff;color:#173b70;font-family:inherit;font-size:14px;font-weight:500;min-width:0}
      #tab-${TAB} .hdct-wide{grid-column:1/-1}
      #tab-${TAB} .hdct-results{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      #tab-${TAB} .hdct-result{min-width:0;background:#f4f8fd;border:1px solid #d6e3f3;border-radius:11px;padding:15px;display:flex;flex-direction:column;gap:5px}
      #tab-${TAB} .hdct-result span{font-size:12px;color:#526b8c;font-weight:700} #tab-${TAB} .hdct-result strong{font-size:25px;line-height:1.2;color:#173f79;font-weight:800;font-variant-numeric:tabular-nums} #tab-${TAB} .hdct-result b{font-size:17px;color:#173f79}
      #tab-${TAB} .hdct-track{height:12px;background:#dce7f5;border-radius:99px;overflow:hidden;margin-top:8px} #tab-${TAB} .hdct-track div{height:100%;width:0;background:#23965b;border-radius:99px;transition:width .2s}
      #tab-${TAB} .hdct-result small{font-size:11px;color:#667d99} #tab-${TAB} .hdct-result p{font-size:12px;font-weight:700;color:#24764a;margin:2px 0 0}
      #tab-${TAB} .hdct-error{margin:12px 0 0;padding:10px;border-radius:8px;background:#fff1f1;color:#a32121;font-size:13px;font-weight:700}
      #tab-${TAB} .hdct-note{font-size:11px;line-height:1.5;color:#667b96;margin:6px 2px}
      @media(max-width:700px){#tab-${TAB} .hdct-header{padding:15px}#tab-${TAB} .hdct-header h2{font-size:19px}#tab-${TAB} .hdct-card{padding:13px}#tab-${TAB} .hdct-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#tab-${TAB} .hdct-results{grid-template-columns:1fr}#tab-${TAB} .hdct-result{padding:12px}#tab-${TAB} .hdct-result strong{font-size:23px}}
    `; document.head.appendChild(style);
    section.addEventListener('input',calculate); section.addEventListener('change',calculate); calculate();
    window.HDMenu214?.sync?.();
  }
  function calculate(){
    const n=id=>Number($(id)?.value), v=n('hdctV'),i=n('hdctI'),l=n('hdctL'),s=n('hdctS'),fp=n('hdctFp'),x=n('hdctX');
    const material=$('hdctMaterial')?.value, type=document.querySelector('input[name="hdctTipo"]:checked')?.value||'mono';
    const err=$('hdctError'); if(!err)return;
    const valid=[v,i,l,s,fp,x].every(Number.isFinite)&&v>0&&i>0&&l>0&&s>0&&fp>0&&fp<=1&&x>=0;
    if(!valid){err.hidden=false;err.textContent='Ingrese valores válidos: tensión, corriente, longitud y sección mayores que cero; factor de potencia entre 0 y 1; reactancia no negativa.';['hdctDropV','hdctDropPct','hdctFinal','hdctPower'].forEach(id=>$(id).textContent='—');$('hdctBar').style.width='0%';$('hdctStatus').textContent='Pendiente de datos válidos.';return;}
    err.hidden=true;
    const rho=material==='cu'?0.01724:0.02826, sin=Math.sqrt(Math.max(0,1-fp*fp));
    const r=rho*l/s, xt=x*l/1000, factor=type==='mono'?2:Math.sqrt(3);
    const drop=factor*i*(r*fp+xt*sin), pct=drop/v*100, finalV=v-drop;
    const power=type==='mono'?v*i*fp/1000:Math.sqrt(3)*v*i*fp/1000;
    $('hdctDropV').textContent=drop.toFixed(2)+' V'; $('hdctDropPct').textContent=pct.toFixed(2)+' %';
    $('hdctFinal').textContent=finalV.toFixed(2)+' V'; $('hdctPower').textContent=power.toFixed(2)+' kW';
    $('hdctBar').style.width=Math.min(100,pct/5*100)+'%'; $('hdctBar').style.background=pct>5?'#d94343':'#23965b';
    $('hdctStatus').textContent=pct>5?'Supera el 5 % de referencia.':'Dentro del 5 % de referencia.'; $('hdctStatus').style.color=pct>5?'#b42323':'#24764a';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
