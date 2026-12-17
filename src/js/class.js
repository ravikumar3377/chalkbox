(() => {
  const { $, $$, esc, lines, num, val, download, say, run, field, drop, onFiles, rand, shuffle, printDoc, copy, toCsv } = CB;
  const NAMES = ['Aarav', 'Bhavya', 'Charan', 'Divya', 'Eshwar', 'Farhan', 'Gayatri', 'Harsha', 'Ishita', 'Joseph', 'Kavya', 'Lokesh'].join('\n');
  const namesField = (id = 'names', label = 'Names, one per line', v = NAMES, n = 9) => field(id, label, v, { area: n, spellcheck: 'false' });

  CB.tools['random-name-picker'] = root => {
    root.innerHTML = `<div class="split"><div>${namesField()}${field('once', 'Do not pick the same person twice', true, { check: 1 })}</div>
      <div class="stage"><output id="who" aria-live="polite">Ready</output><p id="left"></p><button id="go" class="main">Pick a name</button> <button id="reset">Start again</button></div></div><p id="log"></p>`;
    let used = [], busy;
    const pool = () => { const a = lines(val('names')), u = [...used]; return $('#once').checked ? a.filter(n => { const i = u.indexOf(n); if (i < 0) return true; u.splice(i, 1); return false; }) : a; };
    const info = () => { $('#left').textContent = `${pool().length} of ${lines(val('names')).length} still in the hat`; $('#log').textContent = used.length ? 'Picked so far: ' + used.join(', ') : ''; };
    $('#go').onclick = () => {
      if (busy) return; const p = pool(); if (!p.length) return say(lines(val('names')).length ? 'Everyone has had a turn. Press Start again.' : 'Add some names first.', true);
      say(''); busy = true; const pick = p[rand(p.length)], still = matchMedia('(prefers-reduced-motion:reduce)').matches; let k = 0;
      const step = () => { if (still || k++ > 12) { $('#who').textContent = pick; used.push(pick); info(); busy = false; } else { $('#who').textContent = p[rand(p.length)]; setTimeout(step, 40 + k * 8); } }; step();
    };
    $('#reset').onclick = () => { used = []; $('#who').textContent = 'Ready'; say(''); info(); };
    $('#names').oninput = $('#once').onchange = info; root.addEventListener('ready', info); info();
  };

  CB.tools['group-maker'] = root => {
    root.innerHTML = `<div class="split"><div>${namesField()}<div class="fields">${field('by', 'Split by', 'size', { opts: [['size', 'People per group'], ['count', 'Number of groups']] })}${field('n', 'How many', 4, { type: 'number', min: 1 })}</div>
      <button id="go" class="main">Make groups</button> <button id="cp">Copy</button> <button id="pr">Print</button></div><div id="out" class="groups"></div></div>`;
    let g = [];
    const make = () => {
      const a = shuffle(lines(val('names'))), n = Math.max(1, Math.floor(num('n', 4))); if (!a.length) return say('Add some names first.', true);
      const count = Math.min(a.length, val('by') === 'size' ? Math.ceil(a.length / n) : n); g = Array.from({ length: count }, () => []); a.forEach((x, i) => g[i % count].push(x)); say('');
      $('#out').innerHTML = html();
    };
    const html = () => g.map((m, i) => `<section><h3>Group ${i + 1}</h3><ol>${m.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>`).join('');
    $('#go').onclick = make; $('#cp').onclick = () => copy(g.map((m, i) => `Group ${i + 1}: ${m.join(', ')}`).join('\n'));
    $('#pr').onclick = () => printDoc('Groups', `<h1>Groups</h1><div class="g">${html()}</div>`, '.g{display:grid;grid-template-columns:repeat(3,1fr);gap:10pt}section{border:1px solid #555;padding:6pt;break-inside:avoid}h3{margin:0}ol{margin:4pt 0;padding-left:16pt}');
    root.addEventListener('ready', make);
  };

  CB.tools['class-timer'] = root => {
    root.innerHTML = `<div id="face"><output id="t" role="timer">10:00</output><p id="lab"></p></div>
      <div class="row">${[1, 5, 10, 15, 30, 45].map(m => `<button data-m="${m}">${m} min</button>`).join('')}</div>
      <div class="fields">${field('m', 'Minutes', 10, { type: 'number', min: 0, max: 600 })}${field('s', 'Seconds', 0, { type: 'number', min: 0, max: 59 })}${field('label', 'Message on screen', 'Lab exercise: work in pairs', { wide: 1 })}${field('beep', 'Beep at the end', true, { check: 1 })}</div>
      <button id="go" class="main">Start</button> <button id="reset">Reset</button> <button id="full">Full screen</button>`;
    let left, end, id, ac; const title = document.title;
    const show = () => { const s = Math.max(0, Math.ceil(left / 1000)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); const t = (h ? h + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); $('#t').textContent = t; document.title = id ? t + ' left' : title; $('#face').classList.toggle('low', left > 0 && left <= 60000 && !!id); $('#lab').textContent = val('label'); };
    const stop = () => { clearInterval(id); id = 0; $('#go').textContent = 'Start'; };
    const reset = () => { stop(); left = (Math.max(0, num('m')) * 60 + Math.max(0, num('s'))) * 1000; $('#face').classList.remove('done'); show(); };
    const tick = () => { left = end - Date.now(); if (left <= 0) { left = 0; stop(); $('#face').classList.add('done'); if ($('#beep').checked && ac) [0, .4, .8].forEach(d => { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = 880; v.gain.value = .25; o.connect(v).connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + .22); }); } show(); };
    $('#go').onclick = () => { if (id) { left = end - Date.now(); stop(); show(); $('#go').textContent = 'Continue'; return; } if (left <= 0) reset(); if (left <= 0) return say('Set a time first.', true); say(''); try { ac ??= new AudioContext(); ac.resume(); } catch { } end = Date.now() + left; id = setInterval(tick, 200); $('#go').textContent = 'Pause'; show(); };
    $('#reset').onclick = reset; $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('#face').requestFullscreen().catch(() => say('Full screen is blocked in this browser.', true));
    $$('[data-m]').forEach(b => b.onclick = () => { $('#m').value = b.dataset.m; $('#s').value = 0; $('#m').dispatchEvent(new Event('input')); reset(); });
    $('#m').oninput = $('#s').oninput = () => { if (!id) reset(); }; $('#label').oninput = show; root.addEventListener('ready', reset); reset();
  };

  CB.tools['qr-code-maker'] = root => {
    root.innerHTML = `<div class="split"><div>${field('text', 'Link or text', 'https://menti.trylearnai.io', { area: 3 })}<div class="fields">${field('ink', 'Colour', '#000000', { type: 'color' })}${field('ec', 'Damage protection', 'M', { opts: [['L', 'Low: simplest pattern'], ['M', 'Medium'], ['H', 'High: for posters']] })}${field('cap', 'Words under the code', 'Scan to join the class')}</div>
      <button id="go" class="main">Download PNG</button> <button id="svg">Download SVG</button></div><figure><canvas id="pv"></canvas></figure></div>`;
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    let qr; const build = () => { const t = val('text'); if (!t) { qr = null; say('Type a link or some text.', true); return; } try { qr = qrcode(0, val('ec')); qr.addData(t); qr.make(); say(''); } catch { qr = null; say('That is too long for one QR code. Use a shorter link.', true); } };
    const draw = () => {
      build(); if (!qr) return; const n = qr.getModuleCount(), k = Math.max(4, Math.floor(960 / (n + 8))), W = k * (n + 8), cap = val('cap'), H = W + (cap ? W * .1 : 0), c = $('#pv'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = val('ink');
      for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (qr.isDark(r, q)) g.fillRect((q + 4) * k, (r + 4) * k, k, k);
      if (cap) { let s = W * .06; g.textAlign = 'center'; g.font = `600 ${s}px Lexend,Arial,sans-serif`; s = Math.min(s, s * W * .92 / g.measureText(cap).width); g.font = `600 ${s}px Lexend,Arial,sans-serif`; g.fillText(cap, W / 2, W + W * .035); }
    };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
    $('#go').onclick = () => { draw(); if (qr) $('#pv').toBlob(b => download(b, 'qr-code.png')); };
    $('#svg').onclick = () => { build(); if (!qr) return; const n = qr.getModuleCount(); let p = ''; for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (qr.isDark(r, q)) p += `M${q + 4} ${r + 4}h1v1h-1z`; download(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="${val('ink')}" d="${p}"/></svg>`, 'qr-code.svg', 'image/svg+xml'); };
  };

  CB.tools['attendance-sheet'] = root => {
    const d = new Date(), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    root.innerHTML = `<div class="fields">${field('title', 'Course or class', 'Python Basics, Batch 4')}${field('by', 'Teacher or trainer', '')}${field('from', 'First day', iso, { type: 'date' })}${field('days', 'Number of class days', 6, { type: 'number', min: 1, max: 31 })}${field('off', 'Days off', 'sun', { opts: [['sun', 'Sundays'], ['satsun', 'Saturdays and Sundays'], ['none', 'None']] })}${field('mode', 'Students will', 'box', { opts: [['box', 'Be marked P or A'], ['sign', 'Sign each day']] })}</div>${namesField('names', 'Students, one per line')}<button id="go" class="main">Print or save as PDF</button> <button id="csv">Download for Excel</button><div id="out" class="scroll"></div>`;
    const data = () => { const off = { sun: [0], satsun: [0, 6], none: [] }[val('off')], [y, m, dd] = val('from').split('-').map(Number), x = new Date(y, m - 1, dd), ds = [], n = Math.min(31, Math.max(1, num('days', 6))); if (isNaN(x)) return null; while (ds.length < n) { if (!off.includes(x.getDay())) ds.push(x.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })); x.setDate(x.getDate() + 1); } return { ds, ns: lines(val('names')) }; };
    const table = ({ ds, ns }) => `<table><thead><tr><th>No.</th><th>Name</th>${ds.map(x => `<th>${x.replace(', ', '<br>')}</th>`).join('')}</tr></thead><tbody>${ns.map((n, i) => `<tr><td>${i + 1}</td><td>${esc(n)}</td>${'<td></td>'.repeat(ds.length)}</tr>`).join('')}</tbody></table>`;
    const draw = () => { const x = data(); if (!x) return say('Choose the first day.', true); say(''); $('#out').innerHTML = table(x); };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
    $('#go').onclick = () => { const x = data(); if (x) printDoc(val('title'), `<h1>${esc(val('title'))}</h1><p>${val('by') ? 'Trainer: ' + esc(val('by')) + '. ' : ''}${x.ds[0]} to ${x.ds.at(-1)}, ${x.ns.length} students</p>${table(x)}<p style="margin-top:24pt">Signature: ____________________</p>`, `tbody td{height:${val('mode') === 'sign' ? 26 : 18}pt}th{font-size:8.5pt}td:nth-child(2){min-width:110pt}`, x.ds.length > 6 || val('mode') === 'sign' ? 'A4 landscape' : 'A4'); };
    $('#csv').onclick = () => { const x = data(); if (x) download(toCsv([['No.', 'Name', ...x.ds], ...x.ns.map((n, i) => [i + 1, n, ...x.ds.map(() => '')])]), 'attendance.csv', 'text/csv'); };
  };

  CB.tools['exam-seating-plan'] = root => {
    root.innerHTML = `<div class="split"><div>${namesField('a', 'First class: roll numbers or names', Array.from({ length: 15 }, (_, i) => 'CSE-' + String(i + 1).padStart(2, '0')).join('\n'), 6)}${namesField('b', 'Second class (optional)', Array.from({ length: 15 }, (_, i) => 'ECE-' + String(i + 1).padStart(2, '0')).join('\n'), 6)}
      <div class="fields">${field('rows', 'Rows in the room', 6, { type: 'number', min: 1, max: 40 })}${field('cols', 'Seats per row', 5, { type: 'number', min: 1, max: 20 })}${field('mix', 'Order', 'list', { opts: [['list', 'Keep list order'], ['random', 'Random order']] })}${field('room', 'Exam and room', 'Mid-term, Room 204')}</div><button id="go" class="main">Make plan</button> <button id="pr">Print</button></div><div id="out"></div></div>`;
    let rooms = [], mixed;
    const make = () => {
      let a = lines(val('a')), b = lines(val('b')); if (!a.length && !b.length) return say('Add some roll numbers first.', true); if (val('mix') === 'random') { a = shuffle(a); b = shuffle(b); }
      const R = Math.min(40, Math.max(1, num('rows', 6))), C = Math.min(20, Math.max(1, num('cols', 5))); rooms = []; mixed = 0;
      /* Two classes sit on alternate seats, like a chessboard, until one list runs out. */
      const two = a.length && b.length;
      while (a.length || b.length) { const g = []; for (let r = 0; r < R; r++) { const row = []; for (let c = 0; c < C; c++) { const first = !two || (r + c) % 2 === 0, src = first ? (a.length ? a : b) : (b.length ? b : a); if (two && (first ? !a.length && b.length : !b.length && a.length)) mixed++; row.push(src.length ? { n: src.shift(), k: src === a ? 'a' : 'b' } : null); } g.push(row); } rooms.push(g); if (rooms.length > 50) break; }
      $('#out').innerHTML = html(); say(rooms.length > 1 ? `You need ${rooms.length} rooms of this size.` : mixed ? `One class is longer, so ${mixed} students sit next to their own class.` : '');
    };
    const html = () => rooms.map((g, i) => `<h3>${rooms.length > 1 ? 'Room ' + (i + 1) : 'Front of the room'}</h3><div class="scroll"><table class="seats"><tbody>${g.map(r => `<tr>${r.map(s => s ? `<td class="${s.k}">${esc(s.n)}</td>` : '<td></td>').join('')}</tr>`).join('')}</tbody></table></div>`).join('');
    $('#go').onclick = make; $('#pr').onclick = () => { if (rooms.length) printDoc('Seating plan', `<h1>Seating plan: ${esc(val('room'))}</h1>${html()}`, 'td{text-align:center;height:34pt;width:1%}td.b{background:#e4e4e4}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}', 'A4 landscape'); };
    root.addEventListener('ready', make);
  };
})();
