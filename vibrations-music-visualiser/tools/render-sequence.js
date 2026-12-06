// Renders consecutive frames (30 fps timeline) of one preview, for living modes whose state
// carries over between frames. Usage: node tools/render-sequence.js <outDir> <frames> "<query>"
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const [outDir, count, q] = [path.resolve(process.argv[2]), +process.argv[3], process.argv[4]];
fs.mkdirSync(outDir, { recursive: true });
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const base = url.startsWith('/ext/') && process.env.PREVIEW_IMAGES ? path.resolve(process.env.PREVIEW_IMAGES) : root;
  const p = path.join(base, url.startsWith('/ext/') ? url.slice(4) : url);
  if (!p.startsWith(base) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200); fs.createReadStream(p).pipe(res);
}).listen(0, async () => {
  const w = /(?:^|&)w=(\d+)/.exec(q)?.[1] || 540, h = /(?:^|&)h=(\d+)/.exec(q)?.[1] || 960;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.goto(`http://localhost:${server.address().port}/tools/shader-preview.html?seq=1&${q}`);
  await page.waitForFunction(() => document.title === 'ready' || document.title === 'error', null, { timeout: 600000 });
  const err = await page.evaluate(() => document.body.getAttribute('data-error'));
  if (err) { console.log('ERROR', err.slice(0, 2000)); process.exit(1); }
  for (let i = 0; i < count; i++) {
    if (i) await page.evaluate(() => window.nextFrame());
    await page.screenshot({ path: path.join(outDir, String(i).padStart(4, '0') + '.png') });
  }
  await browser.close(); server.close();
  console.log('ok', count, 'frames');
});
