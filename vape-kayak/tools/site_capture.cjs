// Captures the website's art straight from the real game: every sprite (scaled up crisp, transparent) and
// fresh screenshots of each part of the game, at phone resolution.
//   node tools/site_capture.cjs        -> docs/media/sprites/*.png, docs/media/shots/*.png
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), out = path.join(root, '..', 'docs', 'vape-kayak', 'media');
fs.mkdirSync(path.join(out, 'sprites'), { recursive: true }); fs.mkdirSync(path.join(out, 'shots'), { recursive: true });

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.addInitScript(() => {
    localStorage.setItem('vapekayak.v1', JSON.stringify({ sound: false, runs: 9, seenIntro: true, best: 4210, bestDist: 2450, cash: 840, shop: { engine: 1, turbo: 2, heart: 1 } }));
    let cb = null, t = 0; window.requestAnimationFrame = (f) => { cb = f; return 1; };
    window.__step = (n) => { for (let i = 0; i < n; i++) { const f = cb; t += 1000 / 60; if (f) f(t); } };
  });
  await pg.goto('file://' + path.join(root, 'vape-kayak.html')); await pg.waitForTimeout(500);
  const ev = (f, a) => pg.evaluate(f, a), step = (k) => ev((k) => __step(k), k);
  const save = (file, b64) => fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  const shot = async (name) => save(path.join(out, 'shots', name + '.png'), await ev(() => document.getElementById('game').toDataURL('image/png').split(',')[1]));

  // ---- sprites, x4, nearest-neighbour
  const list = { kayak: 'kayak.0', vape: 'vape.0', bigvape: 'bigVape.0', cash: 'cash', tea: 'tea', swan: 'swan', pap: 'pap', tumble: 'tumble',
    piranha: 'piranha', mozzie: 'mozzie', croc: 'croc', puffer: 'puffer', gull: 'gull', cutter: 'cutter', orca: 'orca', fin: 'orcaFin',
    lighthouse: 'lighthouse', trolley: 'trolley', barrel: 'barrel', cone: 'cone', barge: 'barge.70', pier: 'pier', palm: 'palm', cactus: 'cactus' };
  for (const [name, key] of Object.entries(list)) {
    const d = await ev(([key, sc]) => {
      let s = __vc.SPR; for (const k of key.split('.')) s = s[k];
      const c = document.createElement('canvas'); c.width = s.width * sc; c.height = s.height * sc;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height);
      return c.toDataURL('image/png').split(',')[1];
    }, [key, name === 'lighthouse' || name === 'orca' || name === 'cutter' || name === 'barge' ? 3 : 4]);
    save(path.join(out, 'sprites', name + '.png'), d);
  }
  for (const [tier, mode] of [[0, 'c'], [0, 'grin'], [0, 'drag'], [2, 'puff'], [3, 'ouch'], [4, 'dead']]) {
    const d = await ev(([tier, mode]) => {
      const s = __vc.face(tier, mode), c = document.createElement('canvas'); c.width = s.width * 4; c.height = s.height * 4;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL().split(',')[1];
    }, [tier, mode]);
    save(path.join(out, 'sprites', `face-${tier}-${mode}.png`), d);
  }

  // ---- screenshots
  await step(60); await shot('title');
  await ev(() => { __vc.newRun(); const G = __vc.G; G.bot = true; G.god = true; G.weapons.cloud = 2; });
  await step(60 * 9); await shot('canal');
  await ev(() => { const G = __vc.G; G.bot = false; G.xp = G.xpNeed; }); await step(30);
  if (await ev(() => __vc.G.mode) === 'levelup') await shot('levelup');
  await ev(() => { __vc.G.bot = true; }); await step(60);
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 4, nova: 2, storm: 2 }; G.passives = { rings: 3, extra: 1 }; G.level = 12; __vc.devJump(900); G.bot = true; });
  await step(60 * 7); await shot('desert');
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 6, trail: 5, nova: 5, storm: 5 }; G.evo = { cloud: true, storm: true, nova: true, trail: true }; G.passives = { rings: 5, extra: 3, lungs: 3, chain: 3 }; G.level = 32; __vc.devJump(2200); G.bot = true; });
  await step(60 * 7); await shot('volcano');
  // the open sea: horde, lighthouse beam
  await ev(() => { const G = __vc.G; G.weapons = { cloud: 5, storm: 3, nova: 2 }; G.evo = {}; G.passives = { rings: 3, extra: 1 }; G.level = 26; __vc.devJump(2560); G.bot = true; G.lighthouses = 1; });   // past the Snake: no boss here
  await step(60 * 12); await shot('sea-opening');
  await ev(() => { __vc.devJump(2900); __vc.G.lighthouses = 1; __vc.G.seaT = 70; }); await step(60 * 16); await shot('sea-horde');
  await ev(() => { __vc.G.orcaT = 0; }); await step(60 * 1.7); await shot('whales');
  await ev(() => { __vc.fleet(5); }); await step(60 * 5); await shot('fleet');
  // the Snake: arrival card, the fight, walls down
  await ev(() => { __vc.newRun(); const G = __vc.G; G.god = true; G.bot = false; __vc.devJump(2780); G.lighthouses = 1; });
  await step(30); await ev(() => { __vc.enemies.n = 0; __vc.devBoss(); });
  await step(60 * 1.6); await shot('snake-arrival');
  await step(60 * 1.5); await shot('snake-rules');
  await step(60 * 3.6); await ev(() => { __vc.G.bot = true; }); await step(60 * 6); await shot('snake-fight');
  await ev(() => { const B = __vc.G.boss; if (B) { B.hp = 1; B.wrap = true; B.breakT = 0; B.inv = 99; } __vc.G.tailN = 7; }); await step(60 * 4); await shot('snake-walls-down');
  // shop
  await ev(() => { __vc.G.boss = null; __vc.G.mode = 'shop'; }); await step(40); await shot('shop');
  console.log('captured', errs.length ? errs : 'ok');
  await b.close();
})();
