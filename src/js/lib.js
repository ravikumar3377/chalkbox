/* Shared helpers. Everything here runs in the visitor's browser: no file is ever sent to the server. */
window.CB = { tools: {} };
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = t => t.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const num = (id, fallback = 0) => { const v = parseFloat($('#' + id).value); return Number.isFinite(v) ? v : fallback; };
  const val = id => $('#' + id).value.trim();
  const kb = b => b < 1000 ? b + ' B' : b < 1e6 ? (b / 1000).toFixed(1) + ' KB' : (b / 1e6).toFixed(2) + ' MB';
  const safeName = s => s.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{M}\p{N}._ -]/gu, '').trim() || 'file';

  function download(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  function say(msg, bad) {
    const s = $('#status'); s.textContent = msg; s.className = bad ? 'bad' : '';
  }

  /* Runs an action, shows progress, and turns any failure into a readable message. */
  async function run(btn, fn, busy = 'Working…') {
    btn.disabled = true; say(busy);
    try { const m = await fn(); say(m || ''); }
    catch (e) { console.error(e); say(e.message || 'Something went wrong with that file.', true); }
    finally { btn.disabled = false; }
  }

  const field = (id, label, value = '', o = {}) => {
    const a = Object.entries(o).filter(([k]) => !['area', 'opts', 'hint', 'check', 'wide'].includes(k)).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
    const hint = o.hint ? `<small id="${id}-h">${esc(o.hint)}</small>` : '';
    const d = o.hint ? ` aria-describedby="${id}-h"` : '';
    if (o.check) return `<label class="check"><input type="checkbox" id="${id}"${value ? ' checked' : ''}> ${esc(label)}</label>`;
    let c;
    if (o.opts) c = `<select id="${id}"${d}>${o.opts.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
    else if (o.area) c = `<textarea id="${id}" rows="${o.area}"${d}${a}>${esc(value)}</textarea>`;
    else c = `<input id="${id}" value="${esc(value)}"${d}${a}>`;
    return `<div class="f${o.wide || o.area ? ' wide' : ''}"><label for="${id}">${esc(label)}</label>${c}${hint}</div>`;
  };

  const drop = (id, label, accept, multiple) =>
    `<label class="drop" for="${id}"><input type="file" id="${id}" accept="${accept}"${multiple ? ' multiple' : ''}><b>${esc(label)}</b><span>or drop ${multiple ? 'them' : 'it'} here. Files stay on this device.</span></label>`;

  function onFiles(id, cb) {
    const i = $('#' + id), z = i.closest('.drop');
    const ok = f => i.accept.split(',').some(a => a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a === f.type || f.name.toLowerCase().endsWith(a));
    const take = list => {
      const all = [...list], good = all.filter(ok);
      if (all.length && !good.length) return say('That file type does not work in this tool.', true);
      if (good.length) Promise.resolve(cb(i.multiple ? good : good.slice(0, 1))).catch(e => say(e.message, true));
    };
    i.onchange = () => { take(i.files); i.value = ''; };
    z.ondragover = e => { e.preventDefault(); z.classList.add('over'); };
    z.ondragleave = () => z.classList.remove('over');
    z.ondrop = e => { e.preventDefault(); z.classList.remove('over'); take(e.dataTransfer.files); };
  }

  /* Reorderable file list used by the multi-file tools. */
  function fileList(el, files, changed) {
    const draw = () => {
      el.innerHTML = files.map((f, i) => `<li><span>${esc(f.name)}</span><small>${kb(f.size)}</small>
        <button type="button" data-a="up" data-i="${i}" aria-label="Move ${esc(f.name)} up"${i ? '' : ' disabled'}>↑</button>
        <button type="button" data-a="down" data-i="${i}" aria-label="Move ${esc(f.name)} down"${i < files.length - 1 ? '' : ' disabled'}>↓</button>
        <button type="button" data-a="x" data-i="${i}" aria-label="Remove ${esc(f.name)}">×</button></li>`).join('');
      changed && changed();
    };
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const i = +b.dataset.i, a = b.dataset.a;
      if (a === 'x') files.splice(i, 1);
      else { const j = a === 'up' ? i - 1 : i + 1; [files[i], files[j]] = [files[j], files[i]]; }
      draw();
    };
    draw(); return draw;
  }

  /* Remembers settings in this browser only. Lists, marks and dates are left out, because staffroom computers are shared. */
  function remember(key) {
    const skip = ['date', 'when', 'who', 'from', 'a', 't', 'left', 'sem', 'text'];
    const K = 'cb:' + key, els = $$('#tool input:not([type=file]), #tool select').filter(e => e.id && !skip.includes(e.id));
    try {
      const d = JSON.parse(localStorage.getItem(K) || '{}');
      els.forEach(e => { if (e.id in d) e.type === 'checkbox' ? e.checked = d[e.id] : e.value = d[e.id]; });
    } catch { }
    const save = () => { try { localStorage.setItem(K, JSON.stringify(Object.fromEntries(els.map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value])))); } catch { } };
    els.forEach(e => e.addEventListener('input', save));
  }

  function parseTable(text) {
    const first = text.split(/\r?\n/)[0] || '', sep = first.includes('\t') ? '\t' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === sep) { row.push(cell.trim()); cell = ''; }
      else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    row.push(cell.trim()); rows.push(row);
    return rows.filter(r => r.some(Boolean));
  }
  /* Leading =, +, - or @ would run as a formula in Excel, so text cells get a quote in front. */
  const toCsv = rows => '\ufeff' + rows.map(r => r.map(c => { let s = String(c ?? ''); if (typeof c !== 'number' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');

  function rand(n) {
    const max = Math.floor(2 ** 32 / n) * n, b = new Uint32Array(1);
    do crypto.getRandomValues(b); while (b[0] >= max);
    return b[0] % n;
  }
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* Prints a clean page, which the browser can also save as a PDF. Works with any Indian script. */
  function printDoc(title, html, css = '', page = 'A4') {
    $('#printframe')?.remove();
    const f = document.createElement('iframe'); f.id = 'printframe'; f.title = 'Print view';
    document.body.append(f);
    const d = f.contentDocument;
    d.open();
    d.write(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:${page};margin:14mm}*{box-sizing:border-box}body{font:11pt/1.4 Lexend,"Noto Sans",Arial,sans-serif;color:#000;margin:0}h1{font-size:16pt;margin:0 0 4pt}p{margin:0 0 6pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #555;padding:4pt 5pt;text-align:left}tr{break-inside:avoid}thead{display:table-header-group}.r{text-align:right}${css}</style><body>${html}</body></html>`);
    d.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 150);
  }

  async function bitmap(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw Error(`${file.name} could not be opened as an image. Use JPG, PNG or WebP. iPhone HEIC photos need converting to JPG first.`); }
  }
  const canvas = (w, h, bg) => {
    const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
    if (bg) { const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    return c;
  };
  const blobOf = (c, type = 'image/jpeg', q = .92) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(Error('This image is too large for the browser to process.')), type, q));
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); say('Copied.'); } catch { say('Copy was blocked. Select the text and copy it yourself.', true); }
  }

  Object.assign(CB, { $, $$, esc, lines, num, val, kb, safeName, download, say, run, field, drop, onFiles, fileList, remember, parseTable, toCsv, rand, shuffle, printDoc, bitmap, canvas, blobOf, copy });
  addEventListener('DOMContentLoaded', () => {
    const root = $('#tool'); if (!root) return;
    const slug = root.dataset.tool;
    CB.tools[slug](root); remember(slug);
    root.dispatchEvent(new Event('ready'));
  });
})();
