import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { groups, tools } from './src/tools.mjs';
const C = JSON.parse(fs.readFileSync('site.config.json', 'utf8')), D = 'public', live = !C.url.includes('CHANGE-ME'), base = C.url.replace(/\/$/, '');
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D + '/a', { recursive: true });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const put = {}; const asset = (from, name) => { const b = fs.readFileSync(from), h = createHash('sha1').update(b).digest('hex').slice(0, 8), n = name.replace(/(\.\w+)$/, `.${h}$1`); fs.writeFileSync(`${D}/a/${n}`, b); put[name] = 'a/' + n; };
asset('node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2', 'lexend.woff2');
fs.writeFileSync('.site.css', fs.readFileSync('src/style.css', 'utf8').replace('LEXEND', put['lexend.woff2'].slice(2))); asset('.site.css', 'site.css');
for (const f of ['lib', 'image', 'pdf', 'class', 'desk', 'home']) asset(`src/js/${f}.js`, f + '.js');
asset('node_modules/pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.js'); asset('node_modules/qrcode-generator/qrcode.js', 'qrcode.js'); asset('node_modules/fflate/umd/index.js', 'fflate.js');
fs.copyFileSync('src/icon.svg', D + '/icon.svg');
const js = n => `<script src="${put[n + '.js']}" defer></script>`;
const ext = (u, t, c = '') => `<a href="${esc(u)}" rel="noopener"${c ? ` class="${c}"` : ''}>${t}</a>`;
const contact = C.email ? `<a href="mailto:${esc(C.email)}">${esc(C.email)}</a>` : '';
const page = ({ file, title, desc, body, scripts = '', ld = '', cls = '' }) => {
  const can = file === 'index.html' ? base + '/' : `${base}/${file}`;
  fs.writeFileSync(`${D}/${file}`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${live ? `<link rel="canonical" href="${can}"><meta property="og:url" content="${can}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta name="theme-color" content="#2438c9">
<link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="preload" href="${put['lexend.woff2']}" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${put['site.css']}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}${scripts}</head>
<body${cls ? ` class="${cls}"` : ''}><a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="logo" href="index.html"><img src="icon.svg" alt="" width="30" height="30">${esc(C.name)}</a><nav aria-label="Main"><a href="index.html#tools">All tools</a><a href="about.html">About</a></nav></header>
<main id="main">${body}</main>
<footer><div><b>${esc(C.name)}</b><p>Made by ${esc(C.owner)}. Your files stay on your device.</p></div><nav aria-label="Footer"><a href="about.html">About</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a>${contact}${C.supportUrl ? ext(C.supportUrl, 'Support this site') : ''}</nav></footer></body></html>`);
};
const cat = (g, not) => tools.filter(t => t.group === g && t.slug !== not).map(t => `<li data-s="${esc((t.title + ' ' + t.line + ' ' + t.slug).toLowerCase())}"><a href="${t.slug}.html"><b>${t.title}</b><span>${t.line}</span></a></li>`).join('');
const sponsors = C.sponsors.length || C.email ? `<section class="sponsor"><h2>Sponsors</h2><ul>${C.sponsors.map(s => `<li><a href="${esc(s.url)}" rel="sponsored noopener"><b>${esc(s.name)}</b><span>${esc(s.line)}</span></a></li>`).join('')}${C.email ? `<li><a href="mailto:${esc(C.email)}?subject=Sponsoring%20${encodeURIComponent(C.name)}"><b>This space is open</b><span>Reach teachers and trainers. Write to ${esc(C.email)}.</span></a></li>` : ''}</ul></section>` : '';
page({
  file: 'index.html', title: `${C.name}: free tools for teachers, trainers and students`, desc: `${tools.length} free tools for class and exams: photo and signature resizer, bulk certificates, question paper sets, PDF tools and more. No sign-up. Files stay on your device.`, scripts: js('home'), cls: 'home',
  ld: { '@context': 'https://schema.org', '@type': 'WebSite', name: C.name, url: base + '/' },
  body: `<section class="hero"><div><h1>Free tools for teachers, trainers and students</h1><p>Make certificates, mix question papers, fix an exam photo. No sign-up, and your files never leave your device.</p>
<form id="find" role="search"><label for="q">What do you need to do?</label><input id="q" type="search" placeholder="Try “certificate” or “signature”" autocomplete="off"></form></div>${fs.readFileSync('src/hero.svg', 'utf8')}</section>
<div id="tools"><p id="none" hidden>No tool matches that. Try a shorter word, such as “pdf” or “photo”.</p>${groups.map(([id, n, l]) => `<section class="cat ${id}" id="${id}"><div><h2>${n}</h2><p>${l}</p></div><ul>${cat(id)}</ul></section>`).join('')}</div>
${C.mentiPulseUrl ? `<section class="pulse"><div><h2>Asking the whole class at once?</h2><p>MentiPulse Live runs a live quiz on your projector while students answer from their phones.</p></div>${ext(C.mentiPulseUrl, 'Open MentiPulse Live', 'btn')}</section>` : ''}${sponsors}`
});
for (const t of tools) {
  const g = groups.find(x => x[0] === t.group);
  page({
    file: t.slug + '.html', title: `${t.title} | ${C.name}`, desc: `${t.line} Free, no sign-up, and your data stays on your device.`, scripts: t.libs.map(js).join('') + js('lib') + js(t.js), cls: 'tool ' + t.group,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t.title, url: `${base}/${t.slug}.html`, applicationCategory: 'EducationalApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' } }, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    body: `<div class="head"><p><a href="index.html#${g[0]}">${g[1]}</a></p><h1>${t.title}</h1><p>${t.line}</p></div>
<section class="work" aria-label="Tool"><div id="tool" data-tool="${t.slug}"><noscript>This tool needs JavaScript, because it runs on your device.</noscript></div><p id="status" role="status"></p></section>
<section class="info"><div><h2>How to use it</h2><ol>${t.steps.map(s => `<li>${s}</li>`).join('')}</ol></div><div><h2>Good to know</h2>${t.faq.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</div></section>
<section class="cat more"><div><h2>More tools</h2></div><ul>${cat(t.group, t.slug)}</ul></section>`
  });
}
const text = (file, title, html) => page({ file, title: `${title} | ${C.name}`, desc: `${title} for ${C.name}.`, body: `<article class="text"><h1>${title}</h1>${html}</article>` });
text('about.html', 'About', `<p>${esc(C.name)} is a set of ${tools.length} free tools for the small jobs around teaching, training and exams. ${esc(C.owner)}, an IT trainer, makes it.</p><h2>How it works</h2><p>Each tool runs inside your browser. When you choose a file, your own device does the work, and the file is never sent to our server.</p><h2>How it stays free</h2><p>The tools cost little to run because your device does the work. The site may earn from sponsors, and they are always labelled.</p>${contact ? `<h2>Contact</h2><p>Write to ${contact}.</p>` : ''}`);
text('privacy.html', 'Privacy', `<p>Files, names and marks that you put into a tool stay on your device. They are not uploaded.</p><h2>What your browser remembers</h2><p>Some tools remember settings, such as width or page size, in this browser. Class lists, marks and files are not remembered. Clearing your browser data removes the settings.</p><h2>What our server records</h2><p>Like most websites, our server may keep standard logs of page visits, such as the page address, time, browser type and IP address. They never include your files or what you type into a tool.</p><h2>Cookies and tracking</h2><p>This site sets no cookies and uses no tracking scripts.</p>${contact ? `<p>Questions: ${contact}.</p>` : ''}`);
text('terms.html', 'Terms', `<p>You can use these tools for free, for personal, school or business work.</p><p>Check every result before you rely on it. Exam boards, universities and tax offices set their own rules, and they change. The tools come as they are, without any guarantee.</p><p>Use only files you have the right to use. Do not make certificates or documents that claim something untrue.</p>`);
page({ file: '404.html', title: `Page not found | ${C.name}`, desc: 'Page not found', body: `<article class="text"><h1>This page does not exist</h1><p><a href="/">See all the tools</a></p></article>` });
// The 404 page can appear at any depth, so its links start from the site root.
fs.writeFileSync(D + '/404.html', fs.readFileSync(D + '/404.html', 'utf8').replace(/(href|src)="(?!\/|#|https?:|mailto:)/g, '$1="/'));
fs.writeFileSync(D + '/robots.txt', live ? `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(D + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...tools.map(t => t.slug + '.html'), 'about.html'].map(u => `<url><loc>${base}/${u}</loc></url>`).join('')}</urlset>`);
fs.rmSync('.site.css', { force: true });
console.log(`${tools.length} tools built.${live ? '' : ' Not indexable yet: set "url" in site.config.json.'}${C.email ? '' : ' No contact email set, so the sponsor space is hidden.'}`);
