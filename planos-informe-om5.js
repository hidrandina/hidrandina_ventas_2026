/* SIGVEN · OM5 · REV277. Lectura bajo demanda para los tres formatos de informe. */
window.HDPlanosInformeOM5 = (() => {
  'use strict';
  const maxBytes = 10 * 1024 * 1024;
  const longSide = 2200;

  function sources(record) {
    // Mantener los cuatro apartados aunque falte el archivo. Solo se consultan adjuntos reales.
    const slots = [...window.HDPlanosOM5.catalog, [null, 'Plano eléctrico']];
    return slots.flatMap(([field, label], i) => {
      const title = '6.' + (i + 1) + '. ' + label;
      const matches = field ? (record.documentos || []).filter(f => f.campo === field)
                            : [record.planoElectrico].filter(Boolean);
      const action = field ? 'amplPreview' : 'amplInspPreview';
      return matches.length ? matches.map(file => ({file, title, action})) : [{title}];
    });
  }

  async function read({file, action}, check) {
    const parts = [];
    let total = 1, bytes = 0, mime;
    for (let parte = 0; parte < total; parte++) {
      check();
      const chunk = await window.postGateway({action, adjuntoId:file.id, parte}, 120000);
      check();
      if (!parte) {
        total = Number(chunk.total);
        mime = String(chunk.mime || file.mime || '').toLowerCase().split(';')[0];
      }
      if (!Number.isInteger(total) || total < 1 || total > 32 ||
          Number(chunk.total) !== total || Number(chunk.parte) !== parte || !chunk.base64) {
        throw Error('El archivo está incompleto.');
      }
      const raw = atob(chunk.base64);
      bytes += raw.length;
      if (bytes > maxBytes) throw Error('El archivo supera los 10 MB.');
      const data = new Uint8Array(raw.length);
      for (let j = 0; j < raw.length; j++) data[j] = raw.charCodeAt(j);
      parts.push(data);
    }
    return new Blob(parts, {type:mime});
  }

  function snapshot(canvas, title, name) {
    const data = canvas.toDataURL('image/jpeg', 0.93);
    if (!data.startsWith('data:image/jpeg;base64,')) throw Error('No se pudo convertir la imagen.');
    return {title, name, w:canvas.width, h:canvas.height, data, b64:data.slice(data.indexOf(',')+1)};
  }

  async function imagePlan(blob, source, check) {
    const url = URL.createObjectURL(blob);
    const canvas = document.createElement('canvas');
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      check();
      const scale = Math.min(1, longSide / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      return [snapshot(canvas, source.title, source.file.nombre)];
    } finally {
      URL.revokeObjectURL(url);
      canvas.width = canvas.height = 0;
    }
  }

  async function pdfPlan(blob, source, check) {
    const lib = window.pdfjsLib;
    if (!lib) throw Error('El lector PDF no está disponible.');
    if (!lib.GlobalWorkerOptions.workerSrc) {
      lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    const task = lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()), isEvalSupported:false});
    const pages = [];
    try {
      const pdf = await task.promise;
      for (let i = 1; i <= pdf.numPages; i++) {
        check();
        const page = await pdf.getPage(i);
        const canvas = document.createElement('canvas');
        try {
          const size = page.getViewport({scale:1});
          const viewport = page.getViewport({scale:longSide / Math.max(size.width, size.height)});
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({canvasContext:canvas.getContext('2d'), viewport, background:'#fff'}).promise;
          check();
          const suffix = pdf.numPages > 1 ? ' · Página ' + i + ' de ' + pdf.numPages : '';
          pages.push(snapshot(canvas, source.title + suffix, source.file.nombre));
        } finally {
          page.cleanup();
          canvas.width = canvas.height = 0;
        }
      }
      if (!pages.length) throw Error('El PDF no contiene páginas.');
      return pages;
    } finally {
      await task.destroy();
    }
  }

  async function load(source, check) {
    try {
      const blob = await read(source, check);
      const pdf = blob.type === 'application/pdf' || /\.pdf$/i.test(source.file.nombre);
      return await (pdf ? pdfPlan : imagePlan)(blob, source, check);
    } catch (err) {
      check();
      throw Error('No se pudo incorporar el plano «' + source.title + '». ' + err.message);
    }
  }

  // Las fotografías y los planos comparten el límite. Se conserva el orden del catálogo.
  async function collect(model, photos, check) {
    let cursor = 0, stopped = false;
    const guard = () => {
      if (stopped) throw Error('Generación interrumpida.');
      check();
    };
    const jobs = photos.concat(model.planSources.map(source => () => source.file ? load(source, guard) : [{title:source.title, empty:true}]));
    const output = [];
    async function worker() {
      while (cursor < jobs.length && !stopped) {
        guard();
        const i = cursor++;
        output[i] = await jobs[i]();
      }
    }
    try {
      await Promise.all(Array.from({length:Math.min(3, jobs.length)}, worker));
      check();
      model.photos = output.slice(0, photos.length).filter(Boolean);
      model.plans = output.slice(photos.length).flat();
    } finally {
      stopped = true;
    }
  }
  return Object.freeze({sources, collect});
})();
