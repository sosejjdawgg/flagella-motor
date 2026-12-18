// Renders the adaptive score (src/score.js) offline, through a scripted run, to WAV files you can listen to.
//   node tools/score_preview.cjs [outdir]        (needs Playwright; ffmpeg optional, for MP3s)
// Each clip is a timeline of moods, the same objects main.js hands the score every frame.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..'), out = path.resolve(process.argv[2] || 'score-out');
fs.mkdirSync(out, { recursive: true });

const base = { i: 0, d: 0, rush: 0, gear: 0, power: 0, biome: 0, od: 0, boss: false, dead: false, menu: false, level: 1, hp: 100, shop: {}, shopSum: 0 };
const fullShop = { engine: 1, turbo: 5, heart: 4, immunity: 5, magnet: 5, xp: 5, starter: 2 };
const full = { gear: 6, shop: fullShop, shopSum: 32 };
// [seconds, mood] keyframes; i, d, rush and power ease linearly between keyframes, everything else steps
const CLIPS = {
  // a whole run in about two and a half minutes: the drift, things closing in, a build and drop, two hits, a new area, the boss, death
  'journey': [
    [0, { menu: true }], [12, { menu: true }],
    [12.5, { i: 0.05 }], [35, { i: 0.25, level: 2 }],
    [55, { i: 0.45, level: 3 }], [75, { i: 0.75, power: 0.4, level: 4 }],
    [90, { i: 0.8, power: 0.4, level: 4 }], [90.5, { i: 0.8, power: 0.4, level: 4, hp: 66 }],
    [96, { i: 0.8, power: 0.4, level: 4, hp: 66 }], [96.5, { i: 0.8, d: 1, power: 0.4, level: 4, hp: 32 }],
    [112, { i: 0.7, d: 1, power: 0.4, level: 4, hp: 32 }], [112.5, { i: 0.4, biome: 1, power: 0.5, level: 5, hp: 100 }],
    [124, { i: 0.45, biome: 1, power: 0.5, level: 5, hp: 100 }],
    [124.5, { i: 0.9, boss: true, biome: 1, power: 0.6, level: 6 }], [146, { i: 0.95, boss: true, biome: 1, power: 0.6, level: 6 }],
    [146.5, { dead: true, biome: 1, level: 6, hp: 0 }], [158, { dead: true, biome: 1, level: 6, hp: 0 }],
  ],
  // the same climb with a fully upgraded engine: every proton revs it, so the grooves change, not just the speed
  'journey-full-engine': [
    [0, { menu: true, ...full }], [8, { menu: true, ...full }],
    [8.5, { i: 0.05, rush: 0.9, ...full }], [30, { i: 0.3, rush: 0.95, ...full }],
    [50, { i: 0.55, rush: 0.95, power: 0.5, ...full }], [80, { i: 0.85, rush: 1, power: 0.7, ...full }],
    [100, { i: 0.85, rush: 1, power: 0.7, ...full }],
  ],
  'calm': [[0, { i: 0.05 }], [40, { i: 0.12 }]],
  'emergency': [[0, { i: 0.6 }], [6, { i: 0.6 }], [6.5, { i: 0.6, d: 1, hp: 30 }], [36, { i: 0.6, d: 1, hp: 30 }]],
  'menu-full-shop': [[0, { menu: true, ...full }], [35, { menu: true, ...full }]],
};
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><title>score</title>'); }
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0, async () => {
  const port = server.address().port, b = await chromium.launch(), pg = await b.newPage();
  pg.on('pageerror', (e) => console.error('page error:', e)); pg.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await pg.goto(`http://localhost:${port}/`);
  for (const [name, keys] of Object.entries(CLIPS)) {
    const t0 = Date.now();
    const b64 = await pg.evaluate(async ({ keys, base }) => {
      const { createScore } = await import('/src/score.js');
      const dur = keys[keys.length - 1][0], sr = 44100, ac = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
      const sc = createScore(ac, ac.destination);
      const moodAt = (t) => {
        let k = 0; while (k < keys.length - 1 && keys[k + 1][0] <= t) k++;
        const [ta, a] = keys[k], [tb, bb] = keys[Math.min(k + 1, keys.length - 1)], f = tb > ta ? Math.min(1, (t - ta) / (tb - ta)) : 0;
        const m = { ...base, ...a };
        for (const key of ['i', 'd', 'rush', 'power']) m[key] = (a[key] ?? base[key]) + ((bb[key] ?? base[key]) - (a[key] ?? base[key])) * f;
        return m;
      };
      for (let t = 0; t < dur; t += 1 / 30) sc.update(moodAt(t), t);
      const buf = await ac.startRendering();
      // 16-bit WAV
      const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4));
      const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
      dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
      let peak = 0;
      for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
      console.log('peak', peak.toFixed(3));
      const bytes = new Uint8Array(dv.buffer); let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return [btoa(s), peak];
    }, { keys, base });
    const wav = path.join(out, name + '.wav');
    fs.writeFileSync(wav, Buffer.from(b64[0], 'base64'));
    let mp3 = '';
    try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-b:a', '160k', path.join(out, name + '.mp3')]); mp3 = ' + mp3'; } catch { /* no ffmpeg */ }
    console.log(`${name}: peak ${b64[1].toFixed(2)}, ${((Date.now() - t0) / 1000).toFixed(1)} s${mp3}`);
  }
  await b.close(); server.close();
});
