// The video list (films/films.json) and the markup shared by the Videos page, the main page's video section and the nav.
// The FIRST entry in films.json is the primary video: it leads the Videos landing page (docs/films/) and the main page.
// Every other entry gets its own page at docs/films/<slug>/ and a card under the primary one.
// Media, committed by hand in docs/films/media/: <slug>.mp4 and <slug>.jpg, plus an optional 16:9 cut as
// <slug>-wide.mp4 and <slug>-wide.jpg, and optional lighter posters <slug>.webp, <slug>-wide.webp and <slug>-thumb.webp
// (about 216x134, for the menu). When the wide cut exists, screens 900px and up get it automatically.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), media = path.join(root, 'docs', 'films', 'media');
const films = JSON.parse(fs.readFileSync(path.join(root, 'films', 'films.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const primary = films[0];
const pagePath = (f) => (f === primary ? 'films/' : `films/${f.slug}/`);
const hasWide = (f) => fs.existsSync(path.join(media, `${f.slug}-wide.mp4`));
const WIDE = '(min-width: 900px)';
const has = (name) => fs.existsSync(path.join(media, name));
// lighter copies for the page itself; the .jpg posters stay for share cards and video search
const poster = (f, cut = '') => (has(`${f.slug}${cut}.webp`) ? `${f.slug}${cut}.webp` : `${f.slug}${cut}.jpg`);
const thumb = (f) => (has(`${f.slug}-thumb.webp`) ? `${f.slug}-thumb.webp` : `${f.slug}.jpg`);

// The primary player: a poster with a play button over a <video>; films/player.js starts it. R = path to the site root.
function player(f, R, lead = false) {     // lead: it is the first thing on the page, so load its poster early
  const m = `${R}films/media/${f.slug}`, wide = hasWide(f);
  return `<div class="fplayer${f.h > f.w ? ' tall' : ''}${wide ? ' has-wide' : ''}" style="--ar:${f.w}/${f.h}"><video controls playsinline preload="none" aria-label="${esc(f.title)}">
${wide ? `<source src="${m}-wide.mp4" type="video/mp4" media="${WIDE}">` : ''}<source src="${m}.mp4" type="video/mp4">${f.caps.length ? `<track kind="captions" src="${m}.vtt" srclang="en" label="English" default>` : ''}</video>
<button class="fcover" type="button" aria-label="Play ${esc(f.title)}, ${clock(f.dur)} · Sound on"><picture>${wide ? `<source srcset="${R}films/media/${poster(f, '-wide')}" media="${WIDE}">` : ''}<img src="${R}films/media/${poster(f)}" alt="${esc(f.alt || f.title)}" width="${f.w}" height="${f.h}" ${lead ? 'fetchpriority="high"' : 'loading="lazy"'}></picture><span class="fplay" aria-hidden="true"></span><span class="ftime" aria-hidden="true">${clock(f.dur)} · Sound on</span></button><noscript><style>.fcover{display:none}</style></noscript></div>`;
}

// The main page's video section: the primary player beside a short intro and a link to the Videos page.
function teaser(R = '') {
  const f = primary;
  return `<section class="films-teaser${hasWide(f) ? ' has-wide' : ''}" id="films" aria-labelledby="films-h">
  ${player(f, R)}
  <div class="films-copy"><p class="chap mono">Video</p>
  <h2 id="films-h">${esc(f.headline)}</h2>
  <p>${esc(f.body[0])}</p>
  <p class="films-cta"><a class="films-btn mono" href="${R}films/">See it part by part →</a></p></div>
</section>
<script src="${R}films/player.js" defer></script>`;
}

module.exports = { films, primary, pagePath, hasWide, thumb, player, teaser, esc, clock };
