(() => {
  const { $, esc, num, val, kb, safeName, download, run, field, drop, onFiles, fileList, bitmap, canvas, blobOf } = CB;
  const PDF = 'application/pdf';
  async function open(f) {
    try { return await PDFLib.PDFDocument.load(await f.arrayBuffer()); }
    catch (e) { throw Error(/encrypt/i.test(e.message) ? `${f.name} is password-protected. Remove the password first, then try again.` : `${f.name} could not be read. It may be damaged or not a real PDF.`); }
  }
  /* "1-3, 5, 8-" becomes [[0,1,2],[4],[7…]] */
  function ranges(t, n) {
    const out = t.split(',').map(s => s.trim()).filter(Boolean).map(s => {
      const m = s.match(/^(\d+)?\s*(-)?\s*(\d+)?$/); if (!m || (!m[1] && !m[3])) throw Error(`"${s}" is not a page range. Use something like 1-3, 5.`);
      const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : n) : a;
      if (a < 1 || b > n || a > b) throw Error(`"${s}" is outside this PDF, which has ${n} pages.`);
      return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
    });
    if (!out.length) throw Error('Type the pages you want, such as 1-3, 5.');
    return out;
  }

  CB.tools['merge-pdf'] = root => {
    root.innerHTML = `${drop('file', 'Choose PDF files', '.pdf,application/pdf', true)}<ol id="list" class="files"></ol><button id="go" class="main" disabled>Merge into one PDF</button>`;
    const files = [], redraw = fileList($('#list'), files, () => $('#go').disabled = files.length < 2);
    onFiles('file', fs => { files.push(...fs); redraw(); if (files.length < 2) CB.say('Add at least one more PDF.'); else CB.say(''); });
    $('#go').onclick = e => run(e.target, async () => {
      const out = await PDFLib.PDFDocument.create();
      for (const f of files) { const d = await open(f); (await out.copyPages(d, d.getPageIndices())).forEach(p => out.addPage(p)); }
      const b = await out.save(); download(b, 'merged.pdf', PDF); return `Saved merged.pdf: ${out.getPageCount()} pages, ${kb(b.length)}.`;
    });
  };

  CB.tools['split-pdf'] = root => {
    root.innerHTML = `${drop('file', 'Choose a PDF', '.pdf,application/pdf')}<p id="info"></p>
      <div class="fields">${field('pages', 'Pages to keep', '', { placeholder: '1-3, 5, 8-', hint: 'Use commas between parts. 8- means page 8 to the end.' })}
      ${field('mode', 'Save as', 'one', { opts: [['one', 'One PDF with these pages'], ['parts', 'A separate PDF for each part'], ['each', 'A separate PDF for every page']] })}</div>
      <button id="go" class="main" disabled>Split PDF</button>`;
    let doc, name;
    onFiles('file', async ([f]) => { $('#go').disabled = true; doc = await open(f); name = safeName(f.name); $('#info').textContent = `${f.name}: ${doc.getPageCount()} pages.`; $('#go').disabled = false; if (!val('pages')) $('#pages').value = `1-${doc.getPageCount()}`; CB.say(''); });
    $('#go').onclick = e => run(e.target, async () => {
      let parts = ranges(val('pages'), doc.getPageCount()); const mode = val('mode');
      if (mode === 'one') parts = [parts.flat()]; if (mode === 'each') parts = parts.flat().map(p => [p]);
      const out = {};
      for (const p of parts) {
        const d = await PDFLib.PDFDocument.create(); (await d.copyPages(doc, p)).forEach(x => d.addPage(x));
        let n = `${name}-${p.length > 1 ? `p${p[0] + 1}-${p.at(-1) + 1}` : `p${p[0] + 1}`}`, k = n, i = 2; while (out[k + '.pdf']) k = `${n}-${i++}`;
        out[k + '.pdf'] = await d.save();
      }
      const ks = Object.keys(out);
      if (ks.length === 1) download(out[ks[0]], ks[0], PDF); else download(fflate.zipSync(out, { level: 0 }), `${name}-split.zip`, 'application/zip');
      return ks.length === 1 ? `Saved ${ks[0]}.` : `Saved ${ks.length} PDFs in a zip.`;
    });
  };

  CB.tools['images-to-pdf'] = root => {
    root.innerHTML = `${drop('file', 'Choose photos or scans', 'image/*', true)}<ol id="list" class="files"></ol>
      <div class="fields">${field('size', 'Page size', 'a4', { opts: [['a4', 'A4'], ['fit', 'Same shape as each image']] })}${field('margin', 'Margin (mm)', 8, { type: 'number', min: 0, max: 40 })}
      ${field('q', 'Quality', 'mid', { opts: [['low', 'Small file'], ['mid', 'Good for notes'], ['high', 'Sharp for print']] })}</div>
      <button id="go" class="main" disabled>Make PDF</button>`;
    const files = [], redraw = fileList($('#list'), files, () => $('#go').disabled = !files.length);
    onFiles('file', fs => { files.push(...fs); redraw(); });
    $('#go').onclick = e => run(e.target, async () => {
      const d = await PDFLib.PDFDocument.create(), [side, q] = { low: [1200, .6], mid: [1800, .78], high: [3000, .9] }[val('q')], m = Math.max(0, num('margin', 8)) * 72 / 25.4;
      for (const f of files) {
        const i = await bitmap(f), s = Math.min(1, side / Math.max(i.width, i.height)), c = canvas(i.width * s, i.height * s, '#fff');
        c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
        const j = await d.embedJpg(await (await blobOf(c, 'image/jpeg', q)).arrayBuffer()), land = c.width > c.height;
        let W, H; if (val('size') === 'a4') [W, H] = land ? [841.89, 595.28] : [595.28, 841.89]; else { const k = 595.28 / Math.min(c.width, c.height); W = c.width * k + 2 * m; H = c.height * k + 2 * m; }
        const k = Math.min((W - 2 * m) / c.width, (H - 2 * m) / c.height), w = c.width * k, h = c.height * k;
        d.addPage([W, H]).drawImage(j, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
      }
      const b = await d.save(); download(b, 'notes.pdf', PDF); return `Saved notes.pdf: ${files.length} pages, ${kb(b.length)}.`;
    });
  };

  CB.tools['pdf-page-numbers-watermark'] = root => {
    root.innerHTML = `${drop('file', 'Choose a PDF', '.pdf,application/pdf')}<p id="info"></p>
      <div class="fields">${field('fmt', 'Page numbers', 'of', { opts: [['of', 'Page 1 of 10'], ['n', '1, 2, 3'], ['none', 'No page numbers']] })}
      ${field('pos', 'Position', 'c', { opts: [['l', 'Bottom left'], ['c', 'Bottom centre'], ['r', 'Bottom right']] })}
      ${field('start', 'First page is number', 1, { type: 'number', min: 0 })}${field('skip', 'Leave the first page without a number', false, { check: 1 })}
      ${field('mark', 'Watermark text', '', { placeholder: 'Such as your name or DRAFT', hint: 'English letters only. Leave empty for none.' })}${field('op', 'Watermark strength', 15, { type: 'range', min: 5, max: 50 })}</div>
      <button id="go" class="main" disabled>Stamp PDF</button>`;
    let file;
    onFiles('file', async ([f]) => { const d = await open(f); file = f; $('#info').textContent = `${f.name}: ${d.getPageCount()} pages.`; $('#go').disabled = false; CB.say(''); });
    $('#go').onclick = e => run(e.target, async () => {
      const { StandardFonts, rgb, degrees } = PDFLib, d = await open(file), font = await d.embedFont(StandardFonts.Helvetica), bold = await d.embedFont(StandardFonts.HelveticaBold), ps = d.getPages(), mark = val('mark'), skip = $('#skip').checked ? 1 : 0, start = num('start', 1), fmt = val('fmt');
      if (fmt === 'none' && !mark) throw Error('Choose page numbers, a watermark, or both.');
      if (mark) try { bold.encodeText(mark); } catch { throw Error('The watermark can only use English letters, numbers and common symbols.'); }
      ps.forEach((p, i) => {
        const b = p.getCropBox(), rot = ((p.getRotation().angle % 360) + 360) % 360, side = rot % 180, W = side ? b.height : b.width, H = side ? b.width : b.height;
        /* Rotated scans store the page sideways: convert what the reader sees into page coordinates. */
        const put = (t, vx, vy, size, f, o = {}) => {
          const [x, y] = { 0: [vx, vy], 90: [b.width - vy, vx], 180: [b.width - vx, b.height - vy], 270: [vy, b.height - vx] }[rot] || [vx, vy];
          p.drawText(t, { x: b.x + x, y: b.y + y, size, font: f, color: rgb(0, 0, 0), opacity: o.op ?? 1, rotate: degrees(rot + (o.a || 0)) });
        };
        if (mark) { const a = Math.atan2(H, W), len = Math.hypot(W, H) * .7, size = Math.min(90, len / bold.widthOfTextAtSize(mark, 1)), w = bold.widthOfTextAtSize(mark, size); put(mark, W / 2 - Math.cos(a) * w / 2 + Math.sin(a) * size * .35, H / 2 - Math.sin(a) * w / 2 - Math.cos(a) * size * .35, size, bold, { op: num('op', 15) / 100, a: a * 180 / Math.PI }); }
        if (fmt !== 'none' && i >= skip) { const n = start + i - skip, t = fmt === 'of' ? `Page ${n} of ${start + ps.length - skip - 1}` : String(n), w = font.widthOfTextAtSize(t, 10); put(t, { l: 36, c: (W - w) / 2, r: W - 36 - w }[val('pos')], 22, 10, font); }
      });
      const b = await d.save(), n = safeName(file.name) + '-stamped.pdf'; download(b, n, PDF); return `Saved ${n}.`;
    });
  };
})();
