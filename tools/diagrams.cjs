// Draws the study guides' diagrams and share cards into study/img/ from tools/diagrams.html (needs Playwright and ffmpeg):
//   <name>.webp and <name>-900.webp  shown on the page     <name>.png  the download     og-<slug>.jpg  the 1200x630 share card
// The images are committed; run this again only when tools/diagrams.html, the 3D model or a guide's title changes.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'study', 'img');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
// what each share card shows: the guide it belongs to, a short line, and how to crop the diagram
const CARDS = [
  ['flagella-structure-and-function', 'Flagella: structure and function', 'Labelled diagram and study guide', 'flagellar-motor-diagram', 'auto 1000px', '50% 70%'],
  ['types-of-flagella', 'Types of flagella', 'Diagram, examples and how to remember them', 'types-of-flagella', 'auto 1000px', '0% 88%'],
  ['cilia-vs-flagella', 'Cilia vs flagella', 'What is the difference?', 'cilia-vs-flagella', 'auto 900px', '8% 48%'],
  ['run-and-tumble-chemotaxis', 'Run and tumble', 'Bacterial chemotaxis explained', 'run-and-tumble-chemotaxis', 'auto 1240px', '58% 14%'],
  ['flashcards', 'Flagella flashcards', '24 questions and answers, free', 'flagellar-motor-diagram', 'auto 1000px', '50% 70%'],
  ['study', 'Study flagella', 'Free guides, diagrams and flashcards', 'flagellar-motor-diagram', 'auto 1000px', '50% 70%'],
];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace('/site/js/', '/src/'));   // glmol.js expects the built site's js/
    if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 1600, height: 1200 } });
  pg.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  await pg.goto(`http://localhost:${srv.address().port}/tools/diagrams.html`);
  await pg.waitForFunction('window.ready', null, { timeout: 40000 });
  for (const id of new Set(CARDS.map((c) => c[3]))) {
    const png = path.join(out, `${id}.png`);
    await pg.locator(`#${id}`).screenshot({ path: png });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-c:v', 'libwebp', '-quality', '84', path.join(out, `${id}.webp`)]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=900:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', path.join(out, `${id}-900.webp`)]);
  }
  // the share cards show the motor without its labels
  await pg.addStyleTag({ content: '#flagellar-motor-diagram svg { display: none }' });
  const bare = 'data:image/png;base64,' + (await pg.locator('#flagellar-motor-diagram').screenshot()).toString('base64');
  for (const [slug, title, sub, img, size, pos] of CARDS) {
    await pg.evaluate((o) => window.og(o), { title, sub, img: img === 'flagellar-motor-diagram' ? bare : `../study/img/${img}.png`, size, pos });
    await pg.locator('#og').screenshot({ path: path.join(out, `og-${slug}.jpg`), type: 'jpeg', quality: 86 });
  }
  await b.close(); srv.close();
  console.log(fs.readdirSync(out).map((f) => `${f} ${(fs.statSync(path.join(out, f)).size / 1024).toFixed(0)}K`).join('\n'));
})();
