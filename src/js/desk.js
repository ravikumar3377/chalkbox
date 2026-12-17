(() => {
  const { $, $$, esc, lines, num, val, download, say, run, field, drop, onFiles, shuffle, printDoc, parseTable, toCsv, copy, bitmap, canvas, blobOf } = CB;
  const round = (n, d = 1) => +n.toFixed(d);

  CB.tools['question-paper-sets'] = root => {
    const sample = `What does CPU stand for?
*Central Processing Unit
Computer Power Unit
Central Program Utility
Core Processing Unit

Which of these is a Python list?
(1, 2, 3)
*[1, 2, 3]
{1, 2, 3}
<1, 2, 3>

Which HTTP status means "not found"?
200
301
*404
500`;
    root.innerHTML = `${field('q', 'Questions', sample, { area: 14, hint: 'Leave an empty line between questions. First line is the question, then one option per line. Put * before the correct option.' })}<div class="fields">${field('title', 'Paper title', 'Unit test 1')}${field('time', 'Time and marks', '30 minutes, 30 marks')}${field('sets', 'Number of sets', 3, { type: 'number', min: 1, max: 8 })}${field('mo', 'Shuffle options too', true, { check: 1 })}</div><button id="go" class="main">Make sets</button> <button id="pr">Print papers</button> <button id="key">Print answer key</button><div id="out"></div>`;
    let sets = [];
    const parse = () => {
      const qs = $('#q').value.trim().split(/\r?\n\s*\r?\n/).map(b => { const l = lines(b); return { q: l[0], o: l.slice(1).map(t => ({ t: t.replace(/^\*\s*/, ''), ok: t[0] === '*' })) }; }).filter(x => x.q);
      if (!qs.length) throw Error('Add at least one question.');
      qs.forEach((x, i) => { if (x.o.length === 1) throw Error(`Question ${i + 1} has only one option.`); if (x.o.length > 26) throw Error(`Question ${i + 1} has too many options. Check for a missing empty line.`); if (x.o.length && x.o.filter(o => o.ok).length !== 1) throw Error(`Question ${i + 1} needs exactly one option marked with *.`); });
      return qs;
    };
    const L = i => String.fromCharCode(65 + i);
    const make = () => { try { const qs = parse(), n = Math.min(8, Math.max(1, num('sets', 3))); sets = Array.from({ length: n }, () => shuffle(qs).map(x => ({ q: x.q, o: $('#mo').checked ? shuffle(x.o) : x.o }))); $('#out').innerHTML = `<h3>Answer key</h3><div class="scroll">${key()}</div>`; say(`${n} sets of ${qs.length} questions are ready.`); } catch (e) { sets = []; $('#out').innerHTML = ''; say(e.message, true); } };
    const key = () => `<table><thead><tr><th>Question</th>${sets.map((_, i) => `<th>Set ${L(i)}</th>`).join('')}</tr></thead><tbody>${sets[0].map((_, r) => `<tr><td>${r + 1}</td>${sets.map(s => { const k = s[r].o.findIndex(o => o.ok); return `<td>${k < 0 ? 'Written' : L(k)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    $('#go').onclick = make;
    $('#pr').onclick = () => { if (!sets.length) make(); if (sets.length) printDoc(val('title'), sets.map((s, i) => `<section><header><h1>${esc(val('title'))}</h1><b>Set ${L(i)}</b></header><p>${esc(val('time'))}</p><p>Name: ______________________________ &nbsp; Roll no.: ______________</p><ol>${s.map(x => `<li>${esc(x.q)}${x.o.length ? `<ol type="A">${x.o.map(o => `<li>${esc(o.t)}</li>`).join('')}</ol>` : '<div class="w"></div>'}</li>`).join('')}</ol></section>`).join(''), 'section+section{break-before:page}header{display:flex;justify-content:space-between;border-bottom:1px solid #000;margin-bottom:6pt}li{break-inside:avoid;margin-bottom:8pt}li li{margin:1pt 0}.w{height:80pt}'); };
    $('#key').onclick = () => { if (!sets.length) make(); if (sets.length) printDoc('Answer key', `<h1>Answer key: ${esc(val('title'))}</h1>${key()}`); };
    root.addEventListener('ready', make);
  };

  CB.tools['marks-analyser'] = root => {
    const sample = 'Aarav\t78\nBhavya\t91\nCharan\t34\nDivya\t66\nEshwar\t52\nFarhan\t85\nGayatri\t47\nHarsha\t29\nIshita\t73\nJoseph\t60';
    root.innerHTML = `<div class="split"><div>${field('d', 'Name and marks', sample, { area: 11, hint: 'Paste two columns from Excel or Google Sheets. Sample marks are shown.' })}<div class="fields">${field('max', 'Out of', 100, { type: 'number', min: 1 })}${field('pass', 'Pass mark (%)', 40, { type: 'number', min: 0, max: 100 })}</div><button id="csv" class="main">Download ranked list</button></div><div id="out"></div></div>`;
    let ranked = [];
    const draw = () => {
      const max = num('max', 100), pass = num('pass', 40), rows = parseTable(val('d')), bad = [];
      const s = rows.map((r, i) => { const t = r.at(-1), m = /^-?\d+(\.\d+)?$/.test(t) ? +t : NaN; if (r.length < 2 || isNaN(m)) { if (i || rows.length === 1) bad.push(r.join(' ')); return; } if (m > max || m < 0) { bad.push(r.join(' ')); return; } return { n: r.slice(0, -1).join(' '), m, p: m / max * 100 }; }).filter(Boolean).sort((a, b) => b.m - a.m);
      if (!s.length) { $('#out').innerHTML = ''; ranked = []; return say('Add a name and a mark on each line.', true); }
      s.forEach((x, i) => x.r = i && s[i - 1].m === x.m ? s[i - 1].r : i + 1); ranked = s;
      const k = s.length, avg = s.reduce((a, x) => a + x.m, 0) / k, med = k % 2 ? s[(k - 1) / 2].m : (s[k / 2].m + s[k / 2 - 1].m) / 2, ok = s.filter(x => x.p >= pass).length;
      const bins = Array.from({ length: 10 }, (_, i) => s.filter(x => Math.min(9, Math.floor(x.p / 10)) === i).length), top = Math.max(...bins);
      $('#out').innerHTML = `<dl class="nums"><div><dt>Average</dt><dd>${round(avg)}</dd></div><div><dt>Middle mark</dt><dd>${round(med)}</dd></div><div><dt>Passed</dt><dd>${ok} of ${k}</dd></div></dl>
        <h3>How marks are spread (%)</h3><div class="bars">${bins.map((b, i) => `<div><span>${i * 10}–${i === 9 ? 100 : i * 10 + 9}</span><i style="width:${b / top * 70}%"></i><b>${b || ''}</b></div>`).join('')}</div>
        <h3>Ranked list</h3><table><thead><tr><th>Rank</th><th>Name</th><th>Marks</th><th>%</th></tr></thead><tbody>${s.map(x => `<tr${x.p < pass ? ' class="fail"' : ''}><td>${x.r}</td><td>${esc(x.n)}${x.p < pass ? ' <small>below pass</small>' : ''}</td><td>${x.m}</td><td>${round(x.p)}</td></tr>`).join('')}</tbody></table>`;
      say(bad.length ? `Skipped ${bad.length} line${bad.length > 1 ? 's' : ''} without a valid mark: ${bad.slice(0, 3).join('; ')}` : '', bad.length);
    };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
    $('#csv').onclick = () => ranked.length && download(toCsv([['Rank', 'Name', 'Marks', 'Percent', 'Result'], ...ranked.map(x => [x.r, x.n, x.m, round(x.p), x.p >= num('pass', 40) ? 'Pass' : 'Below pass'])]), 'marks.csv', 'text/csv');
  };

  CB.tools['attendance-calculator'] = root => {
    root.innerHTML = `<div class="fields">${field('a', 'Classes attended', 42, { type: 'number', min: 0 })}${field('t', 'Classes held so far', 60, { type: 'number', min: 1 })}${field('r', 'Required attendance (%)', 75, { type: 'number', min: 1, max: 100 })}${field('left', 'Classes still to come (optional)', '', { type: 'number', min: 0 })}</div><div id="out" class="answer"></div>`;
    const draw = () => {
      const a = num('a'), t = num('t'), r = num('r', 75), L = val('left') === '' ? null : num('left');
      if (t < 1 || a < 0 || a > t || r <= 0 || r > 100) { $('#out').innerHTML = ''; return say('Check the numbers: attended cannot be more than held, and required must be 1 to 100.', true); }
      say(''); const p = a / t * 100; let m;
      if (100 * a >= r * t) { const k = Math.floor((100 * a - r * t) / r); m = k ? `You can miss the next <b>${k}</b> class${k > 1 ? 'es' : ''} in a row and stay at ${r}%.` : `You are just on the line. Missing the next class takes you below ${r}%.`; }
      else if (r === 100) m = 'You have already missed a class, so 100% is no longer possible.';
      else { const k = Math.ceil((r * t - 100 * a) / (100 - r)); m = `Attend the next <b>${k}</b> class${k > 1 ? 'es' : ''} in a row to reach ${r}%.`; }
      if (L !== null) { const need = Math.max(0, Math.ceil((r * (t + L) - 100 * a) / 100)); m += need > L ? ` Even if you attend all ${L} remaining classes you will finish at ${round((a + L) / (t + L) * 100)}%. Speak to your department early.` : ` Over the whole term, attend at least ${need} of the ${L} remaining classes.`; }
      $('#out').innerHTML = `<output>${round(p)}%</output><p>${m}</p>`;
    };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
  };

  CB.tools['sgpa-cgpa-calculator'] = root => {
    root.innerHTML = `<div class="split"><div>${field('d', 'Subject, credits, grade points', 'Mathematics, 4, 8\nData Structures, 3, 9\nPhysics, 3, 7\nEnglish, 2, 9\nPython Lab, 1.5, 10', { area: 8, hint: 'One subject per line. Sample subjects are shown.' })}<div class="fields">${field('mul', 'Percentage = points ×', 9.5, { type: 'number', step: .1, hint: 'Universities use different rules. Use the one on your marksheet.' })}${field('sub', 'then subtract', 0, { type: 'number', step: .1 })}</div></div><div><div id="out" class="answer"></div>
      ${field('sem', 'SGPA of each semester, for CGPA', '8.1, 7.9, 8.4', { hint: 'Add credits after a colon if semesters differ, such as 8.1:22, 7.9:20' })}<div id="out2" class="answer"></div></div></div>`;
    const conv = g => round(g * num('mul', 9.5) - num('sub'), 2);
    const draw = () => {
      const rows = parseTable(val('d')).map(r => [r.at(-2), r.at(-1)].map(Number)), good = rows.filter(([c, g]) => c > 0 && g >= 0 && g <= 10), bad = rows.length - good.length, C = good.reduce((s, [c]) => s + c, 0);
      const sg = good.reduce((s, [c, g]) => s + c * g, 0) / C;
      $('#out').innerHTML = C ? `<output>${sg.toFixed(2)}</output><p>SGPA over ${round(C, 2)} credits. That is ${conv(sg)}% by your rule.</p>` : '';
      const sem = val('sem').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [g, c = 1] = x.split(':').map(Number); return [c, g]; }), okS = sem.every(([c, g]) => c > 0 && g >= 0 && g <= 10), SC = sem.reduce((s, [c]) => s + c, 0), cg = sem.reduce((s, [c, g]) => s + c * g, 0) / SC;
      $('#out2').innerHTML = sem.length && okS ? `<output>${cg.toFixed(2)}</output><p>CGPA over ${sem.length} semesters. That is ${conv(cg)}% by your rule.</p>` : '';
      say(bad ? `Skipped ${bad} line${bad > 1 ? 's' : ''}. Each line needs credits and grade points from 0 to 10.` : okS ? '' : 'Check the semester list: use numbers from 0 to 10.', bad || !okS);
    };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
  };

  CB.tools['certificate-maker'] = root => {
    root.innerHTML = `<div class="split"><div>${field('names', 'Names, one per line', 'Aarav Sharma\nBhavya Reddy\nCharan Kumar', { area: 6, hint: 'One certificate is made for each name. Any language works.' })}<div class="fields">${field('head', 'Heading', 'Certificate of completion', { wide: 1 })}${field('line', 'Line above the name', 'This certificate is presented to', { wide: 1 })}${field('body', 'Line below the name', 'for completing the 2-day workshop on Generative AI for Teachers', { wide: 1 })}${field('org', 'Organisation', 'Your institute name')}${field('date', 'Date', new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}${field('sign', 'Signed by', 'Course trainer')}${field('look', 'Style', 'band', { opts: [['band', 'Side band'], ['border', 'Double border'], ['plain', 'Plain, for letterhead']] })}${field('ink', 'Colour', '#2438c9', { type: 'color' })}</div>
      ${drop('logo', 'Add a logo (optional)', 'image/*')}${drop('sigimg', 'Add a signature image (optional)', 'image/*')}<button id="go" class="main">Download all as one PDF</button></div><figure><canvas id="pv" class="sheet"></canvas><figcaption id="cap"></figcaption></figure></div>`;
    let logo, sig;
    const paint = (name, W) => {
      const H = Math.round(W / 1.41429), c = canvas(W, H, '#fff'), g = c.getContext('2d'), u = W / 1000, ink = val('ink'), look = val('look'), x0 = look === 'band' ? 150 * u : 80 * u, w = W - x0 - 80 * u, mid = look === 'band' ? x0 : W / 2;
      const text = (t, y, size, weight, col, maxLines = 1, x = mid, al = look === 'band' ? 'left' : 'center', mw = w) => {
        if (!t) return; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; let s = size * u, ls;
        for (; ;) { g.font = `${weight} ${s}px Lexend,"Noto Sans",Arial,sans-serif`; ls = ['']; for (const k of t.split(/\s+/)) { const n = (ls.at(-1) + ' ' + k).trim(); if (g.measureText(n).width <= mw || !ls.at(-1)) ls[ls.length - 1] = n; else ls.push(k); } if (ls.length <= maxLines && ls.every(l => g.measureText(l).width <= mw) || s < 8 * u) break; s *= .94; }
        ls.forEach((l, i) => g.fillText(l, x, y * u + i * s * 1.35));
      };
      if (look === 'band') { g.fillStyle = ink; g.fillRect(0, 0, 90 * u, H); g.globalAlpha = .18; g.fillRect(90 * u, 0, 14 * u, H); g.globalAlpha = 1; }
      if (look === 'border') { g.strokeStyle = ink; g.lineWidth = 6 * u; g.strokeRect(26 * u, 26 * u, W - 52 * u, H - 52 * u); g.lineWidth = 1.5 * u; g.strokeRect(38 * u, 38 * u, W - 76 * u, H - 76 * u); }
      const img = (i, bx, by, bw, bh, al) => { const s = Math.min(bw / i.width, bh / i.height); g.drawImage(i, al === 'left' ? bx : bx + (bw - i.width * s) / 2, by + bh - i.height * s, i.width * s, i.height * s); };
      if (logo) img(logo, look === 'band' ? x0 : W / 2 - 110 * u, 62 * u, 220 * u, 80 * u, look === 'band' ? 'left' : 'c');
      text(val('org'), logo ? 172 : 130, 20, 500, '#333'); text(val('head'), 250, 46, 700, ink); text(val('line'), 318, 19, 400, '#333'); text(name, 398, 58, 600, '#111'); text(val('body'), 452, 21, 400, '#333', 2);
      const L = look === 'band' ? x0 : 120 * u, R = W - (look === 'band' ? 80 : 120) * u - 230 * u;
      g.fillStyle = '#777'; g.fillRect(L, 610 * u, 230 * u, 1.5 * u); g.fillRect(R, 610 * u, 230 * u, 1.5 * u); if (sig) img(sig, R, 535 * u, 230 * u, 70 * u, 'c');
      text(val('date'), 602, 18, 500, '#111', 1, L + 115 * u, 'center', 225 * u); text('Date', 634, 14, 400, '#555', 1, L + 115 * u, 'center', 225 * u); text(val('sign'), 634, 16, 500, '#111', 1, R + 115 * u, 'center', 230 * u);
      return c;
    };
    const draw = () => { const n = lines(val('names')), c = paint(n[0] || 'Student name', 1000), p = $('#pv'); p.width = c.width; p.height = c.height; p.getContext('2d').drawImage(c, 0, 0); $('#cap').textContent = n.length ? `${n.length} certificate${n.length > 1 ? 's' : ''}, A4 landscape. Showing the first.` : 'Add at least one name.'; };
    root.addEventListener('input', draw); root.addEventListener('ready', () => document.fonts.load('600 40px Lexend').then(draw, draw));
    onFiles('logo', async ([f]) => { logo = await bitmap(f); draw(); }); onFiles('sigimg', async ([f]) => { sig = await bitmap(f); draw(); });
    $('#go').onclick = e => run(e.target, async () => {
      const n = lines(val('names')); if (!n.length) throw Error('Add at least one name.'); if (n.length > 300) throw Error('Make up to 300 at a time, so the browser does not run out of memory.');
      const d = await PDFLib.PDFDocument.create();
      for (const [i, x] of n.entries()) { say(`Making ${i + 1} of ${n.length}…`); const j = await d.embedJpg(await (await blobOf(paint(x, 2339), 'image/jpeg', .9)).arrayBuffer()); d.addPage([841.89, 595.28]).drawImage(j, { x: 0, y: 0, width: 841.89, height: 595.28 }); }
      download(await d.save(), 'certificates.pdf', 'application/pdf'); return `Saved ${n.length} certificate${n.length > 1 ? 's' : ''} in one PDF.`;
    });
  };

  CB.tools['trainer-invoice'] = root => {
    const d = new Date();
    root.innerHTML = `<div class="split"><div><div class="fields">${field('me', 'From (your name, address, GSTIN)', 'Your name\nCity, PIN code', { area: 3 })}${field('to', 'Bill to', 'Client name\nClient address', { area: 3 })}${field('no', 'Invoice number', 'TR-001')}${field('date', 'Date', d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}${field('items', 'Item, quantity, rate', 'Workshop delivery (days), 2, 15000\nLab manuals (copies), 30, 120', { area: 4, hint: 'One item per line. Sample items are shown.' })}${field('tax', 'Tax', 'none', { opts: [['none', 'No GST'], ['cgst', 'CGST and SGST (same state)'], ['igst', 'IGST (other state)']] })}${field('rate', 'GST rate (%)', 18, { type: 'number', min: 0, max: 50 })}${field('note', 'Payment details and notes', 'Payment due within 15 days.', { area: 3 })}</div><button id="go" class="main">Print or save as PDF</button></div><div id="out" class="paper"></div></div>`;
    const inr = n => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const build = () => {
      const rows = parseTable(val('items')).map(r => ({ n: r.slice(0, -2).join(', '), q: +r.at(-2), r: +r.at(-1) })), good = rows.filter(x => x.n && x.q >= 0 && x.r >= 0); say(good.length < rows.length ? 'Each item needs a name, a quantity and a rate. Write rates without commas.' : '', good.length < rows.length);
      const p2 = n => Math.round((n + Number.EPSILON) * 100) / 100, sum = p2(good.reduce((s, x) => s + p2(x.q * x.r), 0)), rt = num('rate', 18), tax = val('tax') === 'none' ? [] : val('tax') === 'igst' ? [[`IGST ${rt}%`, p2(sum * rt / 100)]] : [[`CGST ${rt / 2}%`, p2(sum * rt / 200)], [`SGST ${rt / 2}%`, p2(sum * rt / 200)]], br = s => esc(s).replace(/\n/g, '<br>');
      return `<h1>Invoice</h1><p>No. ${esc(val('no'))}<br>${esc(val('date'))}</p><div class="two"><p><b>From</b><br>${br(val('me'))}</p><p><b>Bill to</b><br>${br(val('to'))}</p></div><table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${good.map(x => `<tr><td>${esc(x.n)}</td><td class="r">${x.q}</td><td class="r">${inr(x.r)}</td><td class="r">${inr(x.q * x.r)}</td></tr>`).join('')}${tax.length ? [['Subtotal', sum], ...tax].map(([a, b]) => `<tr><td colspan="3" class="r">${a}</td><td class="r">${inr(b)}</td></tr>`).join('') : ''}<tr><th colspan="3" class="r">Total</th><th class="r">${inr(sum + tax.reduce((s, t) => s + t[1], 0))}</th></tr></tbody></table><p>${br(val('note'))}</p>`;
    };
    const draw = () => $('#out').innerHTML = build(); root.addEventListener('input', draw); root.addEventListener('ready', draw);
    $('#go').onclick = () => printDoc('Invoice ' + val('no'), build(), '.two{display:grid;grid-template-columns:1fr 1fr;gap:20pt;margin:14pt 0}table{margin-bottom:14pt}');
  };

  CB.tools['speaking-time-word-counter'] = root => {
    root.innerHTML = `${field('t', 'Your script or notes', 'Good morning, everyone. Today we will build a small program that checks a list of marks and prints who has passed.', { area: 10 })}<div class="fields">${field('wpm', 'Speaking speed', 130, { opts: [[100, 'Slow and clear: 100 words a minute'], [130, 'Teaching pace: 130 words a minute'], [160, 'Fast: 160 words a minute']] })}</div><dl id="out" class="nums"></dl>`;
    const draw = () => { const t = $('#t').value, w = (t.match(/[\p{L}\p{M}\p{N}]+(?:['’.-][\p{L}\p{M}\p{N}]+)*/gu) || []).length, s = Math.round(w / num('wpm', 130) * 60), n = [...t].length; $('#out').innerHTML = [['Words', w], ['Speaking time', s < 60 ? s + ' sec' : `${Math.floor(s / 60)} min ${s % 60} sec`], ['Characters', n], ['Paragraphs', t.split(/\n\s*\n/).filter(x => x.trim()).length]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); };
    root.addEventListener('input', draw); root.addEventListener('ready', draw);
  };

  CB.tools['name-list-cleaner'] = root => {
    root.innerHTML = `<div class="split"><div>${field('t', 'Messy list', '3) priya  sharma\n1. RAHUL VERMA\nanita rao\nPriya Sharma\n\n  kiran kumar ', { area: 10 })}</div><div>${field('o', 'Clean list', '', { area: 10, readonly: '' })}</div></div><div class="fields">${field('trim', 'Remove old numbering', true, { check: 1 })}${field('dup', 'Remove repeats', true, { check: 1 })}${field('cs', 'Letters', 'title', { opts: [['title', 'Capital First Letters'], ['upper', 'ALL CAPITALS'], ['keep', 'Leave as typed']] })}${field('sort', 'Order', 'az', { opts: [['az', 'A to Z'], ['keep', 'Same order']] })}${field('no', 'Add new numbering', false, { check: 1 })}</div><button id="go" class="main">Copy clean list</button>`;
    const draw = () => {
      let a = lines($('#t').value).map(s => ($('#trim').checked ? s.replace(/^\s*(\(?\d+[.):\]-]+|[-•*])\s*/, '') : s).replace(/\s+/g, ' ').trim()).filter(Boolean); const c = val('cs'), was = a.length;
      if (c === 'title') a = a.map(s => s.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_, x, y) => x + y.toUpperCase())); if (c === 'upper') a = a.map(s => s.toUpperCase());
      if ($('#dup').checked) { const seen = new Set(); a = a.filter(s => { const k = s.toLowerCase(); return !seen.has(k) && seen.add(k); }); } const gone = was - a.length; if (val('sort') === 'az') a.sort((x, y) => x.localeCompare(y)); $('#o').value = a.map((s, i) => $('#no').checked ? `${i + 1}. ${s}` : s).join('\n'); say(`${a.length} names${gone ? `, ${gone} repeat${gone > 1 ? 's' : ''} removed` : ''}.`);
    };
    root.addEventListener('input', draw); root.addEventListener('ready', draw); $('#go').onclick = () => copy($('#o').value);
  };
})();
