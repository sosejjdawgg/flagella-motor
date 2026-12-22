// docs/sitemap.xml, and the dates used in it. <lastmod> is the day a page's own sources last changed (today if they have
// uncommitted edits), because Google ignores the field on sites where every page changes on every build.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const { films, pagePath, hasWide, esc } = require('./films.cjs');
const study = require('../study/pages.cjs');
const SITE = 'https://sosejjdawgg.github.io/flagella-motor/';
const today = () => new Date().toISOString().slice(0, 10);
function lastmod(...files) {
  const git = (...a) => execFileSync('git', ['-C', root, ...a, '--', ...files], { encoding: 'utf8' }).trim();
  try { return git('status', '--porcelain') ? today() : git('log', '-1', '--format=%cs') || today(); } catch (_) { return today(); }
}
const studyFiles = (p) => (p.cards ? ['study/flashcards.json'] : [`study/${p.slug}.html`]);
function writeSitemap() {
  const media = (f, ext) => `${SITE}films/media/${f.slug}${hasWide(f) ? '-wide' : ''}${ext}`;
  const image = (src) => `<image:image><image:loc>${src}</image:loc></image:image>`;
  const video = (f) => `<video:video><video:thumbnail_loc>${media(f, '.jpg')}</video:thumbnail_loc><video:title>${esc(f.title)}</video:title><video:description>${esc(f.seo)}</video:description><video:content_loc>${media(f, '.mp4')}</video:content_loc><video:duration>${Math.round(f.dur)}</video:duration><video:family_friendly>yes</video:family_friendly></video:video>`;
  const urls = [
    ['', lastmod('site/index.html', 'tools/seo.cjs')],
    ['study/', lastmod('study')],
    ...study.pages.map((p) => [`study/${p.slug}/`, lastmod(...studyFiles(p)), p.img ? image(`${SITE}study/img/${p.img}.webp`) : '']),
    ...films.map((f) => [pagePath(f), lastmod('films/films.json'), video(f)]),
    ['play/', lastmod('src', 'index.html')],
    ['music/', lastmod('musiclab/index.html', 'src/score.js')],
  ];
  fs.writeFileSync(path.join(root, 'docs', 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.map(([u, d, extra = '']) => `<url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod>${extra}</url>`).join('\n')}
</urlset>
`);
}
module.exports = { writeSitemap, lastmod, studyFiles };
