// Headless regression tour: node tools/tour.cjs [outdir] [html]. Plays through every biome, the sea, a convoy, phages,
// the boss, the shop and a death, screenshots each, writes a sprite sheet, and prints any page errors (expect 'errors: none').
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = process.argv[2] || 'tour-out', file = path.resolve(process.argv[3] || path.join(__dirname, '..', 'flagella.html'));
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await pg.addInitScript(() => {
    localStorage.setItem('flagella.v1', JSON.stringify({ sound: false, runs: 9, seenIntro: true, best: 1234, bestDist: 980, cash: 640, shop: { engine: 1, turbo: 2, heart: 1 } }));
    let cb = null, t = 0; window.requestAnimationFrame = (f) => { cb = f; return 1; };
    window.__step = (n) => { for (let i = 0; i < n; i++) { const f = cb; t += 1000 / 60; if (f) f(t); } };
  });
  await pg.goto('file://' + file); await pg.waitForTimeout(600);
  const ev = (f, a) => pg.evaluate(f, a), step = (k) => ev((k) => __step(k), k);
  const shot = async (name) => fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(await ev(() => document.getElementById('game').toDataURL('image/png').split(',')[1]), 'base64'));
  await step(60); await shot('01-title');
  await ev(() => { __vc.G.mode = 'intro'; }); await step(90); await shot('02-intro');
  await ev(() => { __vc.newRun(); const G = __vc.G; G.bot = true; G.god = true; G.weapons.cloud = 2; }); await step(60 * 9); await shot('03-cytoplasm');
  await ev(() => { const G = __vc.G; G.bot = false; G.xp = G.xpNeed; }); await step(30); await shot('04-levelup');
  await ev(() => { __vc.G.bot = true; }); await step(30);
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 4, nova: 2, storm: 2 }; G.passives = { rings: 3, extra: 1 }; G.level = 12; __vc.devJump(900); G.bot = true; }); await step(60 * 7); await shot('05-cellwall');
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 6, trail: 5, nova: 5, storm: 5 }; G.evo = { cloud: true, storm: true }; G.passives = { rings: 5, extra: 2, lungs: 3, chain: 3 }; G.level = 30; __vc.devJump(2100); G.bot = true; }); await step(60 * 7); await shot('06-neuron');
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 5, storm: 3, nova: 2 }; G.evo = {}; G.passives = { rings: 3, extra: 1 }; G.level = 26; __vc.devJump(2560); G.bot = true; G.lighthouses = 1; }); await step(60 * 12); await shot('07-medium');
  await ev(() => { __vc.devJump(2900); __vc.G.lighthouses = 1; __vc.G.seaT = 70; }); await step(60 * 14); await shot('08-horde');
  await ev(() => { __vc.G.orcaT = 0; }); await step(60 * 1.7); await shot('09-convoy');
  await ev(() => { __vc.fleet(5); }); await step(60 * 5); await shot('10-phages');
  await ev(() => { __vc.newRun(); const G = __vc.G; G.god = true; G.bot = false; __vc.devJump(2780); G.lighthouses = 1; });
  await step(30); await ev(() => { __vc.enemies.n = 0; __vc.devBoss(); });
  await step(60 * 1.6); await shot('11-boss-arrive'); await step(60 * 1.5); await shot('12-boss-card');
  await step(60 * 3.6); await ev(() => { __vc.G.bot = true; }); await step(60 * 6); await shot('13-boss-fight');
  await ev(() => { __vc.G.boss = null; __vc.G.mode = 'shop'; }); await step(40); await shot('14-shop');
  await ev(() => { const G = __vc.G; G.mode = 'play'; G.god = false; G.hp = 1; G.inv = 0; G.cause = 'swan'; }); 
  await ev(() => { const G = __vc.G; G.hp = 0; }); await step(120); await shot('15-after');
  // sprite sheet of everything
  const sheet = await ev(() => {
    const S = __vc.SPR, list = ['kayak.0', 'kayak.1', 'vape.0', 'vape.3', 'bigVape.0', 'bigVape.4', 'cash', 'tea', 'swan', 'pap', 'tumble', 'piranha', 'mozzie', 'croc', 'puffer', 'gull', 'cutter', 'orca.0', 'orcaFin', 'channel', 'trolley', 'barrel', 'cone', 'pier', 'cactus', 'palm', 'lamp', 'bollard', 'signs.0', 'signs.1', 'barge.70', 'lighthouse'];
    const c = document.createElement('canvas'); c.width = 900; c.height = 820; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, 900, 820);
    let x = 8, y = 8, rowH = 0;
    for (const k of list) { let s = S; for (const p of k.split('.')) s = s[p]; const sc = s.height > 100 ? 2 : 3, w = s.width * sc, h = s.height * sc;
      if (x + w > 890) { x = 8; y += rowH + 8; rowH = 0; } g.drawImage(s, x, y, w, h); x += w + 10; rowH = Math.max(rowH, h); }
    const faces = [[0, 'c'], [0, 'l'], [0, 'grin'], [0, 'drag'], [1, 'puff'], [2, 'c'], [3, 'ouch'], [3, 'c'], [4, 'c'], [4, 'dead']];
    x = 8; y += rowH + 12; for (const [t, m] of faces) { const f = __vc.face(t, m); g.drawImage(f, x, y, f.width * 3, f.height * 3); x += f.width * 3 + 8; }
    return c.toDataURL().split(',')[1];
  });
  fs.writeFileSync(path.join(out, '00-sprites.png'), Buffer.from(sheet, 'base64'));
  console.log('errors:', errs.length ? errs : 'none', 'mode:', await ev(() => __vc.G.mode));
  await b.close();
})();
