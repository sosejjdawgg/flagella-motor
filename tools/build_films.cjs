// Builds the Films section into docs/films/ from films/films.json: an index, one page per film (player, captions,
// transcript, SEO and share tags, VideoObject structured data) and WebVTT caption files. Also writes docs/sitemap.xml
// . The videos and posters themselves live in docs/films/media/ (committed by hand: <slug>.mp4, <slug>.jpg).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'films');
const SITE = 'https://sosejjdawgg.github.io/flagella-motor/';
const films = JSON.parse(fs.readFileSync(path.join(root, 'films', 'films.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const vtt = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = (t % 60).toFixed(3).padStart(6, '0'); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s}`; };
const iso = (t) => `PT${Math.floor(t / 60) ? Math.floor(t / 60) + 'M' : ''}${Math.round(t % 60)}S`;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const DATE = '2026-12-17';
const head = (title, desc, url, img, extra = '', R = '../../') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="Flagella">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${img}">
<meta name="theme-color" content="#0b0b0f">
${extra}<link rel="icon" href="${R}icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400..600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${R}films/films.css">
</head>
<body>
<nav class="topbar" aria-label="Site"><a class="brand mono" href="${R}">Flagella</a><a class="mono" href="${R}films/">Videos</a><span class="sp"></span><a class="play mono" href="${R}play/">Play free →</a></nav>
`;
const foot = (R) => `<footer class="mono"><p>Flagella · a free, educational, non-commercial project · <a href="${R}">the motor, explained</a> · <a href="${R}play/">play the game</a></p></footer>\n`;
const vitem = (f) => `<article class="vitem${f.h > f.w ? ' tall' : ''}" id="${f.slug}"><div class="player"><video controls playsinline preload="none" poster="media/${f.slug}.jpg" width="${f.w}" height="${f.h}">
<source src="media/${f.slug}.mp4" type="video/mp4"><track kind="captions" src="media/${f.slug}.vtt" srclang="en" label="English" default></video></div>
<h2>${esc(f.title)}</h2><p class="mono">${esc(f.reel)} · ${clock(f.dur)} · <a href="${f.slug}/">Details and transcript →</a></p></article>`;
const card = (f, R) => `<a class="card" href="${R}films/${f.slug}/"><img src="${R}films/media/${f.slug}.jpg" alt="" loading="lazy" width="640" height="400"><b>${esc(f.title)}</b><span class="mono">${esc(f.reel)} · ${clock(f.dur)}</span></a>`;
fs.mkdirSync(path.join(out, 'media'), { recursive: true });
fs.copyFileSync(path.join(root, 'films', 'films.css'), path.join(out, 'films.css'));
for (const f of films) {
  const url = `${SITE}films/${f.slug}/`, mp4 = `${SITE}films/media/${f.slug}.mp4`, img = `${SITE}films/media/${f.slug}.jpg`;
  fs.writeFileSync(path.join(out, 'media', `${f.slug}.vtt`), 'WEBVTT\n\n' + f.caps.map(([a, b, t], i) => `${i + 1}\n${vtt(a)} --> ${vtt(b)}\n${t}\n`).join('\n'));
  const transcript = f.caps.map(([a, , t]) => t).join(' ');
  const ld = { '@context': 'https://schema.org', '@type': 'VideoObject', name: f.title, description: f.seo, thumbnailUrl: [img], uploadDate: DATE, duration: iso(f.dur),
    contentUrl: mp4, embedUrl: url, inLanguage: 'en', isFamilyFriendly: true, keywords: f.keywords.join(', '), transcript, width: f.w, height: f.h,
    isPartOf: { '@type': 'CreativeWorkSeries', name: f.series }, publisher: { '@type': 'Organization', name: 'Flagella', url: SITE } };
  const extra = `<meta property="og:type" content="video.other">\n<meta property="og:video" content="${mp4}">\n<meta property="og:video:type" content="video/mp4">\n<meta property="og:video:width" content="${f.w}">\n<meta property="og:video:height" content="${f.h}">\n<meta name="keywords" content="${esc(f.keywords.join(', '))}">\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`;
  const others = films.filter((g) => g !== f).map((g) => card(g, '../../')).join('');
  const html = head(`${f.title} | Flagella films`, f.seo, url, img, extra) + `<main>
<p class="mono">${esc(f.series)} · ${esc(f.reel)} · ${clock(f.dur)}</p>
<h1>${esc(f.title)}</h1>
<p class="lede">${esc(f.seo)}</p>
<div class="player${f.h > f.w ? ' tall' : ''}"><video id="v" controls playsinline preload="metadata" poster="../media/${f.slug}.jpg" width="${f.w}" height="${f.h}">
<source src="../media/${f.slug}.mp4" type="video/mp4"><track kind="captions" src="../media/${f.slug}.vtt" srclang="en" label="English" default></video></div>
<div class="row"><a class="btn gold" href="../../play/">Play Flagella free</a><a class="btn" href="../media/${f.slug}.mp4" download>Download MP4</a><a class="btn" href="../../">How the motor works</a></div>
<div class="cols"><div class="body">${f.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<dl>${f.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
<section class="transcript"><h2>Transcript</h2><ol>${f.caps.map(([a, , t]) => `<li><button data-t="${a}" aria-label="Play from ${clock(a)}">${clock(a)}</button><span>${esc(t)}</span></li>`).join('')}</ol></section>
<h2>More films</h2><div class="grid">${others}</div>
</main>
${foot('../../')}<script>{const v=document.getElementById('v');document.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{v.currentTime=+b.dataset.t;v.play();v.scrollIntoView({behavior:'smooth',block:'center'});}));}</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(out, f.slug), { recursive: true });
  fs.writeFileSync(path.join(out, f.slug, 'index.html'), html);
}
const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: films.map((f, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}films/${f.slug}/` })) };
fs.writeFileSync(path.join(out, 'index.html'), head('Videos | Flagella', 'All our short films about the bacterial flagellar motor: the FLAGELLANS archive tapes, a piece-by-piece build of the motor, and the Flagella game trailer.', `${SITE}films/`, `${SITE}films/media/${films[0].slug}.jpg`,
  `<script type="application/ld+json">${JSON.stringify(list)}</script>\n`, '../') + `<main>
<section class="hero"><p class="mono">Videos</p><h1>All our videos</h1><p class="lede">An engine 45 nanometres across that has turned, unseen, for billions of years. Watch it start, turn, reverse and build itself, then play it.</p></section>
<div class="vgrid">${films.map(vitem).join('')}</div>
</main>
${foot('../')}<script>{const vs=[...document.querySelectorAll('video')];vs.forEach(v=>v.addEventListener('play',()=>vs.forEach(o=>{if(o!==v)o.pause();})));}</script>
</body>
</html>
`);
// sitemap and robots
const urls = [SITE, `${SITE}play/`, `${SITE}films/`, ...films.map((f) => `${SITE}films/${f.slug}/`)];
const vids = Object.fromEntries(films.map((f) => [`${SITE}films/${f.slug}/`, f]));
fs.writeFileSync(path.join(root, 'docs', 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.map((u) => { const f = vids[u]; return `<url><loc>${u}</loc><lastmod>${DATE}</lastmod>${f ? `<video:video><video:thumbnail_loc>${SITE}films/media/${f.slug}.jpg</video:thumbnail_loc><video:title>${esc(f.title)}</video:title><video:description>${esc(f.seo)}</video:description><video:content_loc>${SITE}films/media/${f.slug}.mp4</video:content_loc><video:duration>${Math.round(f.dur)}</video:duration><video:family_friendly>yes</video:family_friendly></video:video>` : ''}</url>`; }).join('\n')}
</urlset>
`);
console.log('films:', films.map((f) => f.slug).join(' '));
