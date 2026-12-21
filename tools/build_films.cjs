// Builds the Videos section into docs/films/ from films/films.json: the landing page, led by the primary video (the
// first entry), a page for each other video, WebVTT captions where there is speech, and redirects from retired video
// pages. Also writes docs/sitemap.xml. See tools/films.cjs for how videos and posters are named.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs', 'films');
const { navHtml, footHtml } = require('./nav.cjs');
const SITE = 'https://sosejjdawgg.github.io/flagella-motor/';
const { films, primary, pagePath, hasWide, player, esc, clock } = require('./films.cjs');
const vtt = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = (t % 60).toFixed(3).padStart(6, '0'); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s}`; };
const iso = (t) => `PT${Math.floor(t / 60) ? Math.floor(t / 60) + 'M' : ''}${Math.round(t % 60)}S`;
// video pages that used to exist: their addresses now lead to the Videos page
const RETIRED = ['flagellans-reel-00', 'flagella-trailer'];
const LASTMOD = new Date().toISOString().slice(0, 10); // sitemap: the day of this build
const head = (title, desc, url, img, extra = '', R = '../../') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="FLAGELLANS: Study and Play">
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
<link rel="stylesheet" href="${R}films/films.css?v=20261221">
<link rel="stylesheet" href="${R}films/player.css?v=20261221">
<link rel="stylesheet" href="${R}nav.css?v=20261218">
</head>
<body>
${navHtml(R, 'videos')}`;
const foot = footHtml;
const card = (f, R) => `<a class="card" href="${R}films/${f.slug}/"><img src="${R}films/media/${f.slug}.jpg" alt="" loading="lazy" width="640" height="400"><b>${esc(f.title)}</b><span class="mono">${esc(f.reel)} · ${clock(f.dur)}</span></a>`;
fs.mkdirSync(path.join(out, 'media'), { recursive: true });
for (const f of ['films.css', 'player.css', 'player.js']) fs.copyFileSync(path.join(root, 'films', f), path.join(out, f));
const mediaUrl = (f, ext) => `${SITE}films/media/${f.slug}${ext}`;
// share tags and VideoObject structured data for a video's page
function videoMeta(f) {
  const wide = hasWide(f), cut = wide ? '-wide' : '', mp4 = mediaUrl(f, `${cut}.mp4`), [w, h] = wide ? [1920, 1080] : [f.w, f.h];
  const ld = { '@context': 'https://schema.org', '@type': 'VideoObject', name: f.title, description: f.seo, thumbnailUrl: [mediaUrl(f, `${cut}.jpg`)], uploadDate: f.date, duration: iso(f.dur),
    contentUrl: mp4, inLanguage: 'en', isFamilyFriendly: true, keywords: f.keywords.join(', '), width: w, height: h,
    isPartOf: { '@type': 'CreativeWorkSeries', name: f.series }, publisher: { '@type': 'Organization', name: 'FLAGELLANS: Study and Play', url: SITE } };
  if (f.caps.length) ld.transcript = f.caps.map(([, , t]) => t).join(' ');
  return `<meta property="og:type" content="video.other">\n<meta property="og:video" content="${mp4}">\n<meta property="og:video:type" content="video/mp4">\n<meta property="og:video:width" content="${w}">\n<meta property="og:video:height" content="${h}">\n<meta name="keywords" content="${esc(f.keywords.join(', '))}">\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`;
}
for (const f of films) if (f.caps.length) fs.writeFileSync(path.join(out, 'media', `${f.slug}.vtt`), 'WEBVTT\n\n' + f.caps.map(([a, b, t], i) => `${i + 1}\n${vtt(a)} --> ${vtt(b)}\n${t}\n`).join('\n'));
for (const f of films.slice(1)) {
  const url = SITE + pagePath(f), img = mediaUrl(f, '.jpg'), extra = videoMeta(f);
  const others = films.slice(1).filter((g) => g !== f).map((g) => card(g, '../../')).join('');
  const html = head(`${f.title} | FLAGELLANS: Study and Play`, f.seo, url, img, extra) + `<main>
<p class="mono">${esc(f.series)} · ${esc(f.reel)} · ${clock(f.dur)}</p>
<h1>${esc(f.title)}</h1>
<p class="lede">${esc(f.seo)}</p>
<div class="player${f.h > f.w ? ' tall' : ''}"><video id="v" controls playsinline preload="metadata" poster="../media/${f.slug}.jpg" width="${f.w}" height="${f.h}">
<source src="../media/${f.slug}.mp4" type="video/mp4">${f.caps.length ? `<track kind="captions" src="../media/${f.slug}.vtt" srclang="en" label="English" default>` : ''}</video></div>
<div class="row"><a class="btn gold" href="../../play/">Play Flagella free</a><a class="btn" href="../media/${f.slug}.mp4" download>Download MP4</a><a class="btn" href="../../">How the motor works</a></div>
<div class="cols"><div class="body">${f.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<dl>${(f.facts || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
${f.caps.length ? `<section class="transcript"><h2>Transcript</h2><ol>${f.caps.map(([a, , t]) => `<li><button data-t="${a}" aria-label="Play from ${clock(a)}">${clock(a)}</button><span>${esc(t)}</span></li>`).join('')}</ol></section>` : ''}
<p><a href="../">← All videos</a></p>
${others ? `<h2>More videos</h2><div class="grid">${others}</div>` : ''}
</main>
${foot('../../')}<script>{const v=document.getElementById('v');document.querySelectorAll('[data-t]').forEach(b=>b.addEventListener('click',()=>{v.currentTime=+b.dataset.t;v.play();v.scrollIntoView({behavior:'smooth',block:'center'});}));}</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(out, f.slug), { recursive: true });
  fs.writeFileSync(path.join(out, f.slug, 'index.html'), html);
}
// the landing page: the primary video, its parts as jump links, then any other videos
{
  const f = primary, more = films.slice(1).map((g) => card(g, '../')).join('');
  fs.writeFileSync(path.join(out, 'index.html'), head(`${f.title}: video | FLAGELLANS: Study and Play`, f.seo, `${SITE}films/`, mediaUrl(f, hasWide(f) ? '-wide.jpg' : '.jpg'), videoMeta(f), '../') + `<main class="landing${hasWide(f) ? ' has-wide' : ''}">
<div class="feature">
${player(f, '../')}
<div class="copy"><div class="story"><p class="mono gold">${esc(f.series)} · ${clock(f.dur)}</p>
<h1>${esc(f.headline)}</h1>
${f.body.map((p) => `<p class="lede">${esc(p)}</p>`).join('\n')}
<div class="row"><a class="btn gold" href="../#explore">Take it apart in 3D</a><a class="btn" href="../play/">Play the game</a></div>
<p class="dl">Download it: ${hasWide(f) ? `<a href="media/${f.slug}-wide.mp4" download>widescreen</a> or <a href="media/${f.slug}.mp4" download>vertical</a>` : `<a href="media/${f.slug}.mp4" download>MP4</a>`}. Free to share; if you use it commercially, please credit FLAGELLANS: Study and Play.</p></div>
<div class="jump">${f.chapters ? `<h2 id="parts">Jump to a part</h2>
<ol class="parts" data-end="${f.chaptersEnd || f.dur}">${f.chapters.map(([t, c, n, d]) => `<li><button type="button" data-t="${t}" style="--c:${c}"><b>${esc(n)}</b><span>${esc(d)}</span><time>${clock(t)}</time></button></li>`).join('')}</ol>` : ''}
</div></div>
</div>
${more ? `<h2>More videos</h2><div class="grid">${more}</div>` : ''}
</main>
${foot('../')}<script src="player.js?v=20261221" defer></script>
</body>
</html>
`);
}
for (const slug of RETIRED) {
  fs.mkdirSync(path.join(out, slug), { recursive: true });
  fs.writeFileSync(path.join(out, slug, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Moved to Videos | FLAGELLANS: Study and Play</title><meta name="robots" content="noindex">
<link rel="canonical" href="${SITE}films/"><meta http-equiv="refresh" content="0; url=../"></head>
<body><p>This video has been retired. <a href="../">Go to the Videos page</a>.</p></body></html>
`);
}
// sitemap and robots
const urls = [SITE, `${SITE}play/`, `${SITE}films/`, `${SITE}music/`, ...films.slice(1).map((f) => SITE + pagePath(f))];
const vids = Object.fromEntries(films.map((f) => [SITE + pagePath(f), f]));
fs.writeFileSync(path.join(root, 'docs', 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.map((u) => { const f = vids[u]; return `<url><loc>${u}</loc><lastmod>${LASTMOD}</lastmod>${f ? `<video:video><video:thumbnail_loc>${mediaUrl(f, hasWide(f) ? '-wide.jpg' : '.jpg')}</video:thumbnail_loc><video:title>${esc(f.title)}</video:title><video:description>${esc(f.seo)}</video:description><video:content_loc>${mediaUrl(f, hasWide(f) ? '-wide.mp4' : '.mp4')}</video:content_loc><video:duration>${Math.round(f.dur)}</video:duration><video:family_friendly>yes</video:family_friendly></video:video>` : ''}</url>`; }).join('\n')}
</urlset>
`);
console.log('films:', films.map((f) => f.slug).join(' '));
