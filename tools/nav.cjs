// The site-wide navigation bar and footer, shared by every page the build writes (main page, Videos, Music, 404).
// navHtml(R, current, opts) -> the <header>; footHtml(R) -> the <footer> with the open-source notice.
//   R        relative path from the page back to the site root ('', '../', '../../' or '/flagella-motor/')
//   current  'motor' | 'videos' | 'music' | '' (which item is lit)
//   opts.sections  optional [[href, label], ...] for a second row of in-page links (the main page's chapters)
// Styles live in site/nav.css and the small menu script in site/nav.js; both are copied to the site root.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const REPO = 'https://github.com/sosejjdawgg/flagella-motor';
const SITE = 'https://sosejjdawgg.github.io/flagella-motor/';
const SITE_NAME = 'FLAGELLANS: Study and Play';
const TAGLINE = 'The #1 website for interactive flagellar study';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const films = () => JSON.parse(fs.readFileSync(path.join(root, 'films', 'films.json'), 'utf8'));
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function navHtml(R, current = '', opts = {}) {
  const cur = (k) => (k === current ? ' aria-current="page"' : '');
  const list = films().map((f) => `<li><a href="${R}films/${f.slug}/"><img src="${R}films/media/${f.slug}.jpg" alt="" loading="lazy" width="96" height="60"><span><b>${esc(f.title.replace(/^FLAGELLANS · /, ''))}</b><small>${esc(f.reel)} · ${clock(f.dur)}</small></span></a></li>`).join('');
  const videos = `<ul class="snav-films">${list}</ul><a class="snav-all" href="${R}films/">All videos →</a>`;
  const sections = opts.sections ? `<div class="snav-sections" aria-label="On this page">${opts.sections.map(([h, l]) => `<a href="${h}">${esc(l)}</a>`).join('')}</div>` : '';
  return `<header class="snav" id="sitenav">
<div class="snav-bar">
<a class="snav-brand" href="${R}"${current === 'motor' ? ' aria-current="page"' : ''}><span class="snav-rotor" aria-hidden="true"></span><span class="snav-name">Flagellans<small>Study and Play</small></span></a>
<nav class="snav-links" aria-label="Site">
<a href="${R}"${cur('motor')}>The motor</a>
<div class="snav-drop"><a href="${R}films/"${cur('videos')}>Videos<span class="snav-caret" aria-hidden="true"></span></a><div class="snav-panel">${videos}</div></div>
<a href="${R}music/"${cur('music')}>Music</a>
<a href="#open-source">Open source</a>
<a href="${REPO}" rel="noopener">GitHub</a>
</nav>
<a class="snav-play" href="${R}play/">Play free <span aria-hidden="true">▶</span></a>
<details class="snav-menu"><summary aria-label="Menu"><span></span><span></span><span></span></summary>
<nav class="snav-sheet" aria-label="Site menu">
<a href="${R}"${cur('motor')}>The motor</a>
<a href="${R}films/"${cur('videos')}>Videos</a>
${videos}
<a href="${R}music/"${cur('music')}>Music · score lab</a>
<a href="${R}play/">Play the game</a>
<a href="#open-source">Open source</a>
<a href="${REPO}" rel="noopener">GitHub</a>
</nav></details>
</div>
${sections}</header>
<script src="${R}nav.js?v=2" defer></script>
`;
}

function footHtml(R) {
  return `<footer class="sfoot" id="open-source">
<div class="sfoot-os"><b>Open source</b>
<p>Everything on this site is open source, free and available for anyone to use: the game, the code, the videos, the music and the illustrations. If you use it commercially, please credit <b>FLAGELLANS: Study and Play</b> and link back to <a href="https://sosejjdawgg.github.io/flagella-motor/">sosejjdawgg.github.io/flagella-motor</a>.</p>
<p><a href="${REPO}" rel="noopener">Source on GitHub →</a></p></div>
<nav class="sfoot-links" aria-label="Footer"><a href="${R}">The motor</a><a href="${R}films/">Videos</a><a href="${R}music/">Music</a><a href="${R}play/">Play</a><a href="${R}vape-kayak/">Vape Kayak (archive)</a></nav>
<p class="sfoot-small">FLAGELLANS: Study and Play · the #1 website for interactive flagellar study · free and educational</p>
</footer>
`;
}

// fills the <!--SITENAV ...--> and <!--SITEFOOT--> markers in a page source
function fill(html, R, current, opts) {
  return html.replace(/<!--SITENAV-->/, navHtml(R, current, opts)).replace(/<!--SITEFOOT-->/, footHtml(R));
}

module.exports = { navHtml, footHtml, fill, SITE, SITE_NAME, TAGLINE, REPO };
