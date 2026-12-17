(() => {
  const { $, $$, esc, num, val, kb, safeName, download, say, run, field, drop, onFiles, fileList, bitmap, canvas, blobOf } = CB;

  /* Canvas JPEGs carry a JFIF header: write the DPI there, and pad with a comment block when a form sets a minimum size. */
  async function tuneJpeg(blob, dpi, minBytes) {
    let b = new Uint8Array(await blob.arrayBuffer());
    const jfif = b[2] === 0xff && b[3] === 0xe0;
    if (jfif) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; }
    if (b.length < minBytes) {
      let need = minBytes - b.length; const at = jfif ? 4 + (b[4] << 8 | b[5]) : 2, pads = [];
      while (need > 0) {
        const n = Math.min(Math.max(need, 4), 65000), p = new Uint8Array(n).fill(32);
        p[0] = 0xff; p[1] = 0xfe; p[2] = (n - 2) >> 8; p[3] = (n - 2) & 255; pads.push(p); need -= n;
      }
      return new Blob([b.slice(0, at), ...pads, b.slice(at)], { type: 'image/jpeg' });
    }
    return new Blob([b], { type: 'image/jpeg' });
  }
  /* KB can mean 1000 or 1024 bytes. Staying under max×1000 and over min×1024 passes both readings. */
  async function fitJpeg(c, minKB, maxKB, dpi) {
    const max = maxKB * 1000, min = Math.min(minKB * 1024, max);
    let best = await blobOf(c, 'image/jpeg', 1);
    if (best.size > max) {
      let lo = .02, hi = 1; best = null;
      for (let i = 0; i < 9; i++) { const q = (lo + hi) / 2, b = await blobOf(c, 'image/jpeg', q); if (b.size <= max) { best = b; lo = q; } else hi = q; }
      if (!best) throw Error(`${c.width} × ${c.height} pixels cannot fit in ${maxKB} KB. Use a smaller width and height.`);
    }
    return tuneJpeg(best, dpi, min);
  }
  CB.fitJpeg = fitJpeg;

  function frame(img, w, h, { zoom = 1, x = 50, y = 50, fit = 'crop' }) {
    const c = canvas(w, h, '#fff'), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const s = (fit === 'crop' ? Math.max(w / img.width, h / img.height) : Math.min(w / img.width, h / img.height)) * zoom;
    const iw = img.width * s, ih = img.height * s;
    g.drawImage(img, (w - iw) * x / 100, (h - ih) * y / 100, iw, ih);
    return c;
  }
  const cropFields = field('zoom', 'Zoom', 1, { type: 'range', min: 1, max: 4, step: .02 }) + field('px', 'Move left or right', 50, { type: 'range', min: 0, max: 100 }) + field('py', 'Move up or down', 50, { type: 'range', min: 0, max: 100 });
  const crop = () => ({ zoom: num('zoom', 1), x: num('px', 50), y: num('py', 50), fit: $('#fit')?.value || 'crop' });

  function photoTool(root, named) {
    const presets = { photo: [200, 230, 20, 50], sign: [140, 60, 10, 20], big: [413, 531, 50, 100] };
    root.innerHTML = `<div class="split"><div>
      ${drop('file', named ? 'Choose your photo' : 'Choose a photo or signature', 'image/*')}
      <div class="fields">
      ${named ? field('who', 'Name on the photo', '', { placeholder: 'As on your application' }) + field('when', 'Date on the photo', new Date().toLocaleDateString('en-GB').replace(/\//g, '-')) : ''}
      ${field('preset', 'Start from', 'photo', { opts: [['photo', 'Photo: 200 × 230 px, 20–50 KB'], ...(named ? [] : [['sign', 'Signature: 140 × 60 px, 10–20 KB']]), ['big', 'Larger photo: 413 × 531 px, 50–100 KB'], ['own', 'My own numbers']], wide: 1, hint: 'Sizes differ by exam. Check the numbers in your own notification.' })}
      ${field('w', 'Width (px)', 200, { type: 'number', min: 20, max: 4000 })}${field('h', 'Height (px)', 230, { type: 'number', min: 20, max: 4000 })}
      ${field('min', 'Minimum KB', 20, { type: 'number', min: 0 })}${field('max', 'Maximum KB', 50, { type: 'number', min: 1 })}
      ${field('dpi', 'DPI', 200, { type: 'number', min: 72, max: 600 })}${field('fit', 'Fit', 'crop', { opts: [['crop', 'Fill and crop'], ['contain', 'Show all, white edges']] })}
      ${cropFields}</div>
      <button id="go" class="main" disabled>Download JPG</button></div>
      <figure><canvas id="pv" width="200" height="230"></canvas><figcaption id="cap">Your result shows here.</figcaption></figure></div>`;
    let img, name = 'photo';
    const build = () => {
      const w = Math.min(4000, Math.max(20, num('w', 200))), h = Math.min(4000, Math.max(20, num('h', 230)));
      if (!named || !(val('who') || val('when'))) return frame(img, w, h, crop());
      const strip = Math.round(h * .17), c = canvas(w, h, '#fff'), g = c.getContext('2d');
      g.drawImage(frame(img, w, h - strip, crop()), 0, 0);
      g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
      [val('who'), val('when')].filter(Boolean).forEach((t, i, a) => {
        let s = strip * (a.length > 1 ? .42 : .55); g.font = `600 ${s}px Arial,sans-serif`;
        s = Math.min(s, s * (w * .94) / g.measureText(t).width); g.font = `600 ${s}px Arial,sans-serif`;
        g.fillText(t, w / 2, h - strip + strip * (a.length > 1 ? (i ? .74 : .28) : .5));
      });
      return c;
    };
    const range = () => { const a = num('min'), b = num('max', 50); if (b <= 0 || a > b) throw Error('Maximum KB must be larger than minimum KB.'); return [a, b]; };
    let t, turn = 0;
    const draw = () => { if (!img) return; const c = build(), p = $('#pv'); p.width = c.width; p.height = c.height; p.getContext('2d').drawImage(c, 0, 0); clearTimeout(t); t = setTimeout(async () => { const me = ++turn; try { const b = await fitJpeg(c, ...range(), num('dpi', 200)); if (me === turn) { $('#cap').textContent = `${c.width} × ${c.height} px, ${kb(b.size)}`; say(''); } } catch (e) { if (me === turn) { $('#cap').textContent = `${c.width} × ${c.height} px`; say(e.message, true); } } }, 200); };
    onFiles('file', async ([f]) => { img = await bitmap(f); name = safeName(f.name); $('#go').disabled = false; draw(); });
    root.addEventListener('input', e => {
      if (e.target.id === 'preset' && presets[e.target.value]) presets[e.target.value].forEach((v, i) => $('#' + ['w', 'h', 'min', 'max'][i]).value = v);
      else if (['w', 'h', 'min', 'max'].includes(e.target.id)) $('#preset').value = 'own';
      draw();
    });
    $('#go').onclick = e => run(e.target, async () => { const b = await fitJpeg(build(), ...range(), num('dpi', 200)); download(b, `${name}-${num('w')}x${num('h')}.jpg`); return `Saved: ${kb(b.size)}.`; });
  }
  CB.tools['photo-signature-resizer'] = r => photoTool(r, false);
  CB.tools['photo-with-name-and-date'] = r => photoTool(r, true);

  CB.tools['passport-photo-sheet'] = root => {
    root.innerHTML = `<div class="split"><div>${drop('file', 'Choose a photo', 'image/*')}
      <div class="fields">${field('size', 'Photo size', '35x45', { opts: [['35x45', '35 × 45 mm (India, most forms)'], ['51x51', '51 × 51 mm (2 × 2 inch)'], ['25x35', '25 × 35 mm (PAN size)']] })}
      ${field('paper', 'Paper', '152x102', { opts: [['152x102', '4 × 6 inch photo paper'], ['210x297', 'A4']] })}${cropFields}</div>
      <button id="go" class="main" disabled>Download print sheet</button></div>
      <figure><canvas id="pv" class="sheet" width="608" height="408"></canvas><figcaption id="cap">Your sheet shows here.</figcaption></figure></div>`;
    let img;
    const build = () => {
      const px = mm => Math.round(mm / 25.4 * 300), [w, h] = val('size').split('x').map(Number), [pw, ph] = val('paper').split('x').map(Number);
      const gap = 3, cols = Math.floor((pw - 6 + gap) / (w + gap)), rows = Math.floor((ph - 6 + gap) / (h + gap));
      const c = canvas(px(pw), px(ph), '#fff'), g = c.getContext('2d'), one = frame(img, px(w), px(h), crop());
      const x0 = (pw - cols * w - (cols - 1) * gap) / 2, y0 = (ph - rows * h - (rows - 1) * gap) / 2;
      g.strokeStyle = '#999';
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const x = px(x0 + k * (w + gap)), y = px(y0 + r * (h + gap)); g.drawImage(one, x, y); g.strokeRect(x - .5, y - .5, one.width + 1, one.height + 1); }
      return [c, rows * cols];
    };
    const draw = () => { if (!img) return; const [c, n] = build(), p = $('#pv'); p.width = c.width / 3; p.height = c.height / 3; p.getContext('2d').drawImage(c, 0, 0, p.width, p.height); $('#cap').textContent = `${n} photos at 300 DPI. Print at 100% size, not "fit to page".`; };
    onFiles('file', async ([f]) => { img = await bitmap(f); $('#go').disabled = false; draw(); });
    root.addEventListener('input', draw);
    $('#go').onclick = e => run(e.target, async () => { const [c, n] = build(); download(await tuneJpeg(await blobOf(c, 'image/jpeg', .95), 300, 0), 'passport-photos.jpg'); return `Saved a sheet of ${n} photos.`; });
  };

  CB.tools['compress-images'] = root => {
    root.innerHTML = `${drop('file', 'Choose images', 'image/*', true)}<ol id="list" class="files"></ol>
      <div class="fields">${field('type', 'Save as', 'image/jpeg', { opts: [['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['image/png', 'PNG']] })}
      ${field('mw', 'Longest side (px)', 1600, { type: 'number', min: 50, max: 10000 })}${field('q', 'Quality', 75, { type: 'range', min: 20, max: 95, hint: 'PNG ignores quality. Lower means smaller files.' })}</div>
      <button id="go" class="main" disabled>Compress</button><div id="out"></div>`;
    const files = [], redraw = fileList($('#list'), files, () => $('#go').disabled = !files.length);
    onFiles('file', fs => { files.push(...fs); redraw(); });
    $('#go').onclick = e => run(e.target, async () => {
      const type = val('type'), ext = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[type], done = [], used = {};
      for (const f of files) {
        const img = await bitmap(f), s = Math.min(1, num('mw', 1600) / Math.max(img.width, img.height));
        const c = canvas(Math.max(1, img.width * s), Math.max(1, img.height * s), type === 'image/jpeg' && '#fff'), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
        const b = await blobOf(c, type, num('q', 75) / 100); let n = safeName(f.name); used[n] = (used[n] || 0) + 1; if (used[n] > 1) n += '-' + used[n];
        done.push({ name: `${n}.${ext}`, b, was: f.size });
      }
      const a = done.reduce((s, d) => s + d.was, 0), z = done.reduce((s, d) => s + d.b.size, 0);
      $('#out').innerHTML = `<table><thead><tr><th>File</th><th>Before</th><th>After</th></tr></thead><tbody>${done.map(d => `<tr><td>${esc(d.name)}</td><td>${kb(d.was)}</td><td>${kb(d.b.size)}</td></tr>`).join('')}</tbody></table>`;
      if (done.length === 1) download(done[0].b, done[0].name);
      else { const o = {}; for (const d of done) o[d.name] = new Uint8Array(await d.b.arrayBuffer()); download(fflate.zipSync(o, { level: 0 }), 'images.zip', 'application/zip'); }
      return z < a ? `Saved ${Math.round(100 - z / a * 100)}%: ${kb(a)} down to ${kb(z)}.` : 'These were already small. Try a lower quality, a smaller size, or WebP.';
    });
  };
})();
