// Builds the Flagella site into docs/ (GitHub Pages serves docs/ from the `website` branch at the site root).
// Sources: site/ (pages), src/mol.js + config.js (the live renderer), flagella.html (the game, at play/).
// Run `node tools/bundle.cjs` first so the game is current. docs/vape-kayak/ (the old side project) is left alone.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'docs');
for (const d of ['js', 'play']) { fs.rmSync(path.join(out, d), { recursive: true, force: true }); fs.mkdirSync(path.join(out, d), { recursive: true }); }
const { fill, SITE } = require('./nav.cjs');
const seo = require('./seo.cjs');
const { teaser } = require('./films.cjs');
const buildStudy = require('./build_study.cjs');
const { writeSitemap } = require('./sitemap.cjs');
// the main page's chapter links, shown as a second row of the site nav
const SECTIONS = [['#intro', 'Start here'], ['#history', 'History'], ['#explore', 'Explore'], ['#study', 'Study'], ['#read', 'Swimming'], ['#power', 'Power'], ['#switching', 'Switch'], ['#films', 'Video'], ['#build', 'Assembly'], ['#cast', 'The cast'], ['#numbers', 'Numbers'], ['#faq', 'FAQ']];
const PAGES = { 'index.html': ['./', 'motor', { sections: SECTIONS }], '404.html': ['/flagella-motor/', ''] };
for (const f of fs.readdirSync(path.join(root, 'site'))) {
  const src = path.join(root, 'site', f), dst = path.join(out, f);
  if (PAGES[f]) fs.writeFileSync(dst, fill(fs.readFileSync(src, 'utf8'), ...PAGES[f]).replace('<!--SEO-->', seo.head()).replace('<!--FAQ-->', seo.faq()).replace('<!--FILM-->', teaser()).replace('<!--STUDY-->', buildStudy.teaser()));
  else fs.cpSync(src, dst, { recursive: true });
}
// Music: the score lab (musiclab/index.html) at music/, playing the live score from js/score.js.
// The two recorded runs in docs/music/media/ are committed by hand (render them with tools/score_preview.cjs).
fs.mkdirSync(path.join(out, 'music', 'media'), { recursive: true });
fs.writeFileSync(path.join(out, 'music', 'index.html'), fill(fs.readFileSync(path.join(root, 'musiclab', 'index.html'), 'utf8'), '../', 'music'));
for (const f of ['mol.js', 'config.js', 'score.js', 'gfx.js']) fs.copyFileSync(path.join(root, 'src', f), path.join(out, 'js', f));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'icon.png'));
fs.copyFileSync(path.join(root, 'icon.png'), path.join(out, 'play', 'icon.png'));
fs.copyFileSync(path.join(root, 'flagella.html'), path.join(out, 'play', 'index.html'));
// the game checks this on load (uncached) and swaps itself for the new build if the browser served an old copy
fs.copyFileSync(path.join(root, 'dist-version.json'), path.join(out, 'play', 'version.json'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
// share image (1200x630) for every page; regenerate from the live page if the look changes
fs.copyFileSync(path.join(root, 'media', 'og.png'), path.join(out, 'og.png'));
// crawlers only read robots.txt at the root of a host, so on github.io this copy does nothing until the site has its own domain
fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
buildStudy();
writeSitemap();
console.log('built', path.relative(process.cwd(), out), fs.readdirSync(out).join(' '));
