/* Cake builder: reads the form, draws the preview, shows the live price */
(function () {
  const form = document.getElementById('builder');
  if (!form) return;
  const $ = (s) => form.querySelector(s);
  const PARTS = ['size', 'tiers', 'shape', 'sponge', 'filling', 'frosting'];
  const EXTRA = ['theme', 'font', 'writing']; // optional steps (may be hidden by the shop)
  const LABELS = { size: 'Madhësia', tiers: 'Katet', shape: 'Forma', sponge: 'Biskota', filling: 'Mbushja', frosting: 'Veshja', theme: 'Tema', font: 'Fonti', writing: 'Shkrimi' };

  // One color per swatch group: frosting, theme, text ('' = automatic)
  const colors = { frost: '#ffffff', theme: null, text: '' };
  // The kid's favourite-character photo: local copy for the instant preview + server URL once uploaded
  const photo = { local: null, url: null, uploading: false };
  // AI-designed 3D figure (Claude designs it, Blender builds it on the server)
  const figure = { id: null, glb: null, png: null, name: '', busy: false };

  const meta = (input) => { try { return JSON.parse(input.dataset.meta || '{}'); } catch { return {}; } };
  const checked = (name) => $(`input[name="${name}"]:checked`);

  // Number/letter and bento cakes are single-tier; bento can't be a number or a long rectangle.
  // Greys out the choices that don't fit and moves the selection if needed (the server checks this too).
  function enforceRules() {
    const sizeMeta = checked('size') ? meta(checked('size')) : {};
    const shapeMeta = checked('shape') ? meta(checked('shape')) : {};
    const single = !!sizeMeta.bento || shapeMeta.shape === 'number';
    const fix = (name, isBlocked) => {
      const inputs = [...form.querySelectorAll(`input[name="${name}"]`)];
      inputs.forEach((i) => { i.disabled = isBlocked(meta(i)); });
      const cur = checked(name);
      if (cur && cur.disabled) { const ok = inputs.find((i) => !i.disabled); if (ok) ok.checked = true; }
    };
    fix('tiers', (m) => single && (m.tiers || 1) > 1);
    fix('shape', (m) => !!sizeMeta.bento && (m.shape === 'number' || m.shape === 'rect'));
  }

  function state() {
    const sel = {};
    [...PARTS, ...EXTRA].forEach((p) => { sel[p] = checked(p); });
    const decos = [...form.querySelectorAll('input[name="decoration"]:checked')];
    const frostMeta = sel.frosting ? meta(sel.frosting) : {};
    const finalColor = frostMeta.colorable === false ? frostMeta.color : colors.frost;

    const themeMeta = sel.theme ? meta(sel.theme) : {};
    const themeIcon = themeMeta.icon || 'none';
    const hasTheme = themeIcon !== 'none';
    const themeColor = colors.theme || themeMeta.color || '#d62839';
    const writingMeta = sel.writing ? meta(sel.writing) : {};
    const message = $('input[name="message"]').value.trim().slice(0, 40);
    const ageVal = parseInt($('input[name="age"]')?.value, 10);
    const age = hasTheme && ageVal >= 1 && ageVal <= 99 ? ageVal : null;

    const shapeMeta = sel.shape ? meta(sel.shape) : {};
    const sizeMeta = sel.size ? meta(sel.size) : {};
    const shapeText = shapeMeta.shape === 'number'
      ? ($('input[name="shapeText"]')?.value || '').toUpperCase().replace(/[^0-9A-ZËÇ]/g, '').slice(0, 2) : '';
    // the character print covers round / square / heart cakes (number cakes are made of cream kisses)
    const usePhoto = !!(photo.url || photo.local) && shapeMeta.shape !== 'number';

    const design = {
      ...Object.fromEntries([...PARTS, ...EXTRA].map((p) => [`${p}Id`, sel[p] ? Number(sel[p].value) : null])),
      shapeText,
      decorationIds: decos.map((d) => Number(d.value)),
      color: finalColor,
      message,
      themeColor: hasTheme ? themeColor : null,
      themeNote: hasTheme ? ($('input[name="themeNote"]')?.value || '').trim().slice(0, 60) : '',
      age,
      textColor: colors.text || null,
      photoUrl: usePhoto ? photo.url : null,
      photoId: usePhoto && photo.url && checked('photo') ? Number(checked('photo').value) : null,
      photoName: ($('input[name="photoName"]')?.value || '').trim().slice(0, 40),
      figureId: figure.id,
    };
    const photoSel = checked('photo');
    const preview = {
      photoUrl: usePhoto ? photo.url || photo.local : null, // the 3D view shows the photo right away, even while uploading
      photoStyle: photoSel ? meta(photoSel).style || 'wrap' : 'wrap',
      figureGlb: figure.glb,
      figurePng: figure.png,
      shape: shapeMeta.shape || 'round',
      shapeText: shapeText || '1',
      bento: !!sizeMeta.bento,
      tiers: sel.tiers ? meta(sel.tiers).tiers : 1,
      scale: sizeMeta.scale || 1,
      frostingColor: finalColor,
      frostingType: frostMeta.finish || (sel.frosting && /ganache/i.test(sel.frosting.dataset.name) ? 'ganache' : ''),
      spongeColor: sel.sponge ? meta(sel.sponge).color : null,
      spongeName: sel.sponge?.dataset.name || '',
      fillingName: sel.filling?.dataset.name || '',
      frostingName: sel.frosting?.dataset.name || '',
      fillingColor: sel.filling ? meta(sel.filling).color : null,
      decorations: decos.map((d) => d.dataset.icon),
      message,
      theme: themeIcon,
      themeColor: hasTheme ? themeColor : null,
      age,
      font: sel.font ? meta(sel.font).font : 'fraunces',
      writing: writingMeta.style || 'piped',
      material: writingMeta.material || null,
      textColor: colors.text || null,
    };

    let total = 0;
    const lines = [];
    PARTS.filter((p) => sel[p]).forEach((p) => {
      total += Number(sel[p].dataset.price);
      lines.push([LABELS[p], sel[p].dataset.name, Number(sel[p].dataset.price)]);
    });
    decos.forEach((d) => { total += Number(d.dataset.price); lines.push(['Dekorim', d.dataset.name, Number(d.dataset.price)]); });
    if (hasTheme) {
      total += Number(sel.theme.dataset.price);
      lines.push([LABELS.theme, sel.theme.dataset.name + (age ? ` · ${age} vjeç` : ''), Number(sel.theme.dataset.price)]);
    }
    if (message) {
      if (sel.font) lines.push([LABELS.font, sel.font.dataset.name, Number(sel.font.dataset.price)]);
      if (sel.writing) lines.push([LABELS.writing, sel.writing.dataset.name, Number(sel.writing.dataset.price)]);
      // the writing style is only charged when there is text (same rule as the server)
      total += (sel.font ? Number(sel.font.dataset.price) : 0) + (sel.writing ? Number(sel.writing.dataset.price) : 0);
    }
    const figBtn = document.getElementById('figureMake');
    if (figure.id && figBtn) {
      total += Number(figBtn.dataset.price || 0);
      lines.push(['Figurë 3D', figure.name || figBtn.dataset.name, Number(figBtn.dataset.price || 0)]);
    }
    if (usePhoto && photoSel) {
      total += Number(photoSel.dataset.price);
      const who = design.photoName ? ` (${design.photoName})` : '';
      lines.push(['Personazhi', photoSel.dataset.name + who, Number(photoSel.dataset.price)]);
    }
    if (shapeText) lines.splice(3, 0, ['Numri / shkronja', shapeText, 0]);
    return { design, preview, total, lines, frostMeta, sel, hasTheme, message, writingMeta, shapeMeta, sizeMeta, usePhoto };
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function render() {
    enforceRules();
    const s = state();
    document.getElementById('shape-text-step')?.classList.toggle('hidden', s.shapeMeta.shape !== 'number');
    document.getElementById('bento-note')?.classList.toggle('hidden', !s.sizeMeta.bento);
    if (photo.local && statusEl && !photo.uploading && photo.url) {
      statusEl.textContent = s.usePhoto ? '✓ Gati! Torta u mbulua me personazhin 🎉' : 'ℹ️ Tortat me numër nuk marrin foto. Zgjidh formë tjetër.';
    }
    document.getElementById('summary').innerHTML = s.lines
      .map(([k, v, p]) => `<li><span><b>${k}:</b> ${esc(v)}</span><span>${p ? '+' + lek(p) : '—'}</span></li>`).join('');
    document.getElementById('total').textContent = lek(s.total);
    const mirror = document.getElementById('total-mirror');
    if (mirror) mirror.textContent = lek(s.total);
    const locked = s.frostMeta.colorable === false;
    document.getElementById('color-locked')?.classList.toggle('hidden', !locked);
    document.querySelector('#color-step .swatches')?.classList.toggle('hidden', locked);
    document.getElementById('theme-details')?.classList.toggle('hidden', !s.hasTheme);
    document.getElementById('lettering')?.classList.toggle('hidden', !s.message);
    // engraved toppers are wood or gold, so no text color to pick
    document.getElementById('text-color-step')?.classList.toggle('hidden', s.writingMeta.style === 'engraved');
    if (view3d) view3d.update(s.preview);
    else if (fallback2d) stage3d.innerHTML = CakeRender.renderCake(s.preview); // device without 3D
  }

  // ---------- 3D studio ----------
  const stage3d = document.getElementById('preview3d');
  const studio = document.getElementById('studio');
  let view3d = null, fallback2d = false, started = false;

  async function init3d() {
    try {
      const mod = await import(stage3d.dataset.src);
      decorateSwatches(mod);
      view3d = mod.create(stage3d, { intro: true });
      await view3d.update(state().preview);
      stage3d.classList.add('ready');
      if (started) view3d.zoomIn();
    } catch (err) {
      console.error(err);
      fallback2d = true; // no WebGL: show the drawing so the customer can still design
      stage3d.classList.add('ready', 'is-2d');
      render();
    }
  }

  // Sponge & filling buttons get a realistic little swatch (crumb, fruit bits, chocolate…) instead of a flat dot
  function decorateSwatches(mod) {
    ['sponge', 'filling'].forEach((type) => {
      form.querySelectorAll(`input[name="${type}"]`).forEach((inp) => {
        const m = meta(inp), dot = inp.parentElement.querySelector('.dot');
        if (!dot || !m.color) return;
        dot.style.backgroundImage = `url(${mod.swatchURL(type, m.color, inp.dataset.name)})`;
        dot.classList.add('dot-real');
      });
    });
  }

  // Cut a slice out of the cake to show the layers inside
  const cutBtn = document.getElementById('cut3d');
  async function setCut(on, moveCamera = true) {
    if (!view3d) return;
    cutBtn?.setAttribute('aria-pressed', String(on));
    cutBtn?.classList.toggle('active', on);
    if (cutBtn) cutBtn.querySelector('span').textContent = on ? 'Ktheje copën' : 'Prij një copë';
    await view3d.setCut(on);
    if (moveCamera) view3d.focus(on ? 'cut' : 'overview');
  }
  cutBtn?.addEventListener('click', () => { start(); setCut(!view3d?.isCut()); });

  // The intro card: on "Fillo dizajnin" the page zooms into the cake
  function start() {
    if (started) return;
    started = true;
    studio.classList.add('started');
    view3d?.zoomIn();
  }
  document.getElementById('start')?.addEventListener('click', start);
  document.getElementById('intro')?.addEventListener('click', (e) => { if (e.target.id === 'intro') start(); });

  // Tabs: one design step at a time; the camera moves to the part of the cake that step is about
  const tabs = [...document.querySelectorAll('.studio-tab')];
  function openTab(i) {
    i = Math.max(0, Math.min(tabs.length - 1, i));
    tabs.forEach((t, k) => { t.classList.toggle('active', k === i); t.setAttribute('aria-selected', String(k === i)); });
    form.querySelectorAll('.sheet').forEach((s) => s.classList.toggle('active', s.dataset.sheet === tabs[i].dataset.tab));
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    form.querySelector('.studio-sheets').scrollTop = 0;
    document.getElementById('nextStep').textContent = i === tabs.length - 1 ? '✓' : '→';
    const view = tabs[i].dataset.view;
    start();
    if (view3d) {
      // Biskota / Mbushja: cut the cake open; other steps: put the slice back
      if (view === 'cut' || view3d.isCut()) setCut(view === 'cut', false).then(() => view3d.focus(view));
      else view3d.focus(view);
    }
  }
  const current = () => tabs.findIndex((t) => t.classList.contains('active'));
  tabs.forEach((t, i) => t.addEventListener('click', () => openTab(i)));
  document.getElementById('prevStep')?.addEventListener('click', () => openTab(current() - 1));
  document.getElementById('nextStep')?.addEventListener('click', () => openTab(current() + 1));

  document.getElementById('reset3d')?.addEventListener('click', () => view3d?.resetView());
  document.getElementById('fs3d')?.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else studio.requestFullscreen?.().catch(() => {});
  });

  // When the theme changes, start from that theme's own color
  form.addEventListener('change', (e) => {
    if (e.target.name === 'theme') {
      colors.theme = null;
      form.querySelectorAll('.swatch[data-group="theme"]').forEach((x) => x.classList.remove('active'));
    }
    render();
  });
  form.addEventListener('input', (e) => {
    if (['message', 'themeNote', 'age', 'shapeText', 'photoName'].includes(e.target.name)) render();
  });

  form.querySelectorAll('.swatch').forEach((b) => b.addEventListener('click', () => {
    const g = b.dataset.group;
    form.querySelectorAll(`.swatch[data-group="${g}"]`).forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    colors[g] = b.dataset.color;
    render();
  }));
  form.querySelectorAll('input[type="color"][data-group]').forEach((inp) => inp.addEventListener('input', () => {
    const g = inp.dataset.group;
    form.querySelectorAll(`.swatch[data-group="${g}"]`).forEach((x) => x.classList.remove('active'));
    colors[g] = inp.value;
    render();
  }));

  // ---------- Favourite character photo (kids) ----------
  const fileInput = document.getElementById('photoFile');
  const drop = document.getElementById('uploadDrop');
  const previewBox = document.getElementById('photoPreview');
  const statusEl = document.getElementById('photoStatus');

  // "Kërko në Google": opens Google Images (safe search on) in a new tab for the name the child typed
  document.getElementById('googleSearch')?.addEventListener('click', () => {
    const name = ($('input[name="photoName"]')?.value || '').trim();
    if (!name) { toast('✏️ Shkruaj fillimisht emrin e personazhit (p.sh. Spiderman)'); $('input[name="photoName"]')?.focus(); return; }
    const q = encodeURIComponent(`${name} cake topper png`);
    window.open(`https://www.google.com/search?tbm=isch&safe=active&q=${q}`, '_blank', 'noopener');
    toast('💡 Ruaje foton që të pëlqen, pastaj ngarkoje këtu');
  });

  // Shrink & re-encode the photo in the browser (max 900px) before uploading
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 900 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'; // PNG keeps see-through backgrounds
        cv.toBlob((blob) => (blob ? resolve({ blob, dataUrl: cv.toDataURL(type, 0.9), type }) : reject(new Error('img'))), type, 0.9);
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => reject(new Error('img'));
      img.src = URL.createObjectURL(file);
    });
  }

  async function handlePhoto(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('Zgjidh një foto JPG ose PNG'); return; }
    if (file.size > 15 * 1024 * 1024) { toast('Fotoja është shumë e madhe'); return; }
    let shrunk;
    try { shrunk = await shrink(file); } catch { toast('Kjo foto nuk hapet dot. Provo një tjetër.'); return; }
    Object.assign(photo, { local: shrunk.dataUrl, url: null, uploading: true });
    previewBox.classList.remove('hidden'); drop.classList.add('hidden');
    previewBox.querySelector('img').src = shrunk.dataUrl;
    statusEl.textContent = 'Duke ngarkuar…';
    document.getElementById('photoStyles')?.classList.remove('hidden');
    render();
    view3d?.focus('front');
    try {
      const fd = new FormData();
      fd.append('photo', shrunk.blob, shrunk.type === 'image/png' ? 'photo.png' : 'photo.jpg');
      const res = await fetch('/api/uploads/topper', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || 'upload');
      if (photo.local !== shrunk.dataUrl) return; // replaced meanwhile
      Object.assign(photo, { url: data.url, uploading: false });
      statusEl.textContent = '✓ Gati! Torta u mbulua me personazhin 🎉';
      render();
    } catch (err) {
      photo.uploading = false;
      statusEl.textContent = '⚠️ Ngarkimi dështoi. Provo përsëri.';
      toast(err.message && err.message !== 'upload' ? err.message : 'Fotoja nuk u ngarkua. Provo përsëri.');
    }
  }

  fileInput?.addEventListener('change', () => { handlePhoto(fileInput.files[0]); fileInput.value = ''; });
  drop?.addEventListener('click', () => fileInput?.click());
  ['dragenter', 'dragover'].forEach((ev) => drop?.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop?.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop?.addEventListener('drop', (e) => handlePhoto(e.dataTransfer.files[0]));
  document.getElementById('photoRemove')?.addEventListener('click', () => {
    Object.assign(photo, { local: null, url: null, uploading: false });
    previewBox.classList.add('hidden'); drop.classList.remove('hidden');
    document.getElementById('photoStyles')?.classList.add('hidden');
    render();
  });

  // ---------- AI figure ----------
  const figDesc = document.getElementById('figureDesc');
  const figStatus = document.getElementById('figureStatus');
  const figPreview = document.getElementById('figurePreview');
  const figBtnEl = document.getElementById('figureMake');
  document.querySelectorAll('.ai-examples .chip').forEach((c) => c.addEventListener('click', () => { figDesc.value = c.dataset.example; figDesc.focus(); }));

  async function makeFigure() {
    const description = (figDesc?.value || '').trim();
    if (description.length < 3) { toast('✏️ Shkruaj si e do figurën (p.sh. "dinozaur me kapelë feste")'); figDesc?.focus(); return; }
    if (figure.busy) return;
    figure.busy = true; figBtnEl.disabled = true;
    figStatus.classList.remove('hidden');
    // friendly progress messages while Claude designs and Blender builds (~20–40 s)
    const steps = ['🧠 AI po e dizajnon figurën…', '🎨 Po zgjedh ngjyrat dhe format…', '🧊 Blender po e ndërton në 3D…', '✨ Pak sekonda edhe…'];
    let k = 0; figStatus.textContent = steps[0];
    const timer = setInterval(() => { k = Math.min(steps.length - 1, k + 1); figStatus.textContent = steps[k]; }, 7000);
    try {
      const res = await fetch('/api/figures', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Figura nuk u krijua');
      Object.assign(figure, { id: data.id, glb: data.glb, png: data.png, name: data.name });
      figPreview.classList.remove('hidden');
      figPreview.querySelector('img').src = data.png;
      document.getElementById('figureName').textContent = data.name || 'Figura jote';
      document.getElementById('figureNote').textContent = data.note || '';
      figStatus.textContent = '✓ Gati! Shikoje mbi tortë 🎉';
      render();
      view3d?.focus('front');
    } catch (err) {
      figStatus.textContent = '⚠️ ' + err.message;
    } finally {
      clearInterval(timer); figure.busy = false; figBtnEl.disabled = false;
    }
  }
  figBtnEl?.addEventListener('click', makeFigure);
  document.getElementById('figureRemove')?.addEventListener('click', () => {
    Object.assign(figure, { id: null, glb: null, png: null, name: '' });
    figPreview.classList.add('hidden'); figStatus.classList.add('hidden');
    render();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const s = state();
    if (figure.busy) { toast('⏳ Figura po krijohet ende, prit pak sekonda'); return; }
    if (photo.uploading) { toast('⏳ Fotoja po ngarkohet ende, prit pak sekonda'); return; }
    if (photo.local && !photo.url) { toast('⚠️ Fotoja nuk u ngarkua. Provo ta ngarkosh përsëri ose hiqe.'); return; }
    if (s.shapeMeta.shape === 'number' && !s.design.shapeText) {
      const inp = document.getElementById('shapeText');
      inp?.focus();
      toast('✏️ Shkruani numrin ose shkronjën e tortës (p.sh. 18)');
      return;
    }
    Cart.addCake(s.design, s.preview);
    toast('🎂 Torta u shtua në shportë! <a href="/shporta">Përfundo porosinë →</a>');
  });

  render();
  init3d();
  if (location.hash === '#3d' || location.hash === '#dizajno') start(); // link straight into the designer
  // redraw once the lettering fonts have downloaded
  if (document.fonts?.ready) document.fonts.ready.then(render);
})();
