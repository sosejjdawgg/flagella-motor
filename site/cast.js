// The game's own sprites, live on the site: a kinesin you power with ATP, and a "meet the cast" gallery.
// Sprites come straight from src/gfx.js (copied to js/gfx.js by the build), so the site and the game always match.
// gfx.js looks for a <canvas id="game"> when it loads; the page carries a hidden one for it.
import { buildSprites, SPR, KIN_U } from './js/gfx.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
buildSprites();

/** draw a sprite canvas centred, at a whole-number scale, onto a pixel canvas */
function blit(g, img, cx, cy, s) { g.drawImage(img, Math.round(cx - img.width * s / 2), Math.round(cy - img.height * s / 2), img.width * s, img.height * s); }
function pixelCanvas(cv) { const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return g; }

// ---------------------------------------------------------------------------------------------------------------
// 1. The kinesin walk: a microtubule track; every ATP you give it buys one 8 nm step. With none, it stands still.
// ---------------------------------------------------------------------------------------------------------------
const walk = document.querySelector('[data-walk]');
if (walk) {
  const cv = walk.querySelector("canvas"), g = pixelCanvas(cv), S = 3;       // drawn at 3x: big enough to watch the feet
  const atpEl = walk.querySelector('[data-atp]'), stepsEl = walk.querySelector('[data-steps-done]'), btn = walk.querySelector('[data-feed]');
  let W = 0, H = 0, trackY = 0;
  const fit = () => {                                                        // one canvas pixel per CSS pixel, so the 3x pixels stay crisp
    W = cv.width = Math.max(200, Math.round(cv.clientWidth)); H = cv.height = Math.max(120, Math.round(cv.clientHeight));
    g.imageSmoothingEnabled = false; trackY = H - 30;
  };
  fit(); addEventListener('resize', fit);
  const F = SPR.kinesin, n = F.length;
  // one step = half a walk cycle (each cycle is two steps, the body moving 2 * KIN_U)
  const st = { atp: 6, steps: 0, phase: 0, x: 40, drops: [] };
  const STEP_TIME = 0.45;                                                     // seconds per step, slowed down to watch
  function feed(k = 1) {
    st.atp = Math.min(30, st.atp + k);
    st.drops.push({ x: st.x + 30 + Math.random() * 30, y: -14, vy: 0, life: 1 });
    sync();
  }
  function sync() { atpEl.textContent = st.atp; stepsEl.textContent = st.steps; walk.classList.toggle('empty', st.atp === 0); }
  btn.addEventListener('click', () => feed(3));
  cv.addEventListener('click', () => feed(1));
  function drawTrack() {
    // a microtubule lying flat: alpha/beta tubulin dimers, KIN_U apart, the same greens as the game
    for (let x = 0; x < W; x += 2) for (let y = 0; y < 18; y += 3) {
      const d = Math.floor((x / S) / (KIN_U / 2)), pf = ((y / 3) | 0) & 1, beta = d & 1;
      g.fillStyle = ((x / S) % KIN_U === 0) ? '#123a2a' : beta ? (pf ? '#5fb888' : '#3f8a64') : (pf ? '#bff0cc' : '#8fd0a8');
      g.fillRect(x, trackY + y, 2, 3);
    }
  }
  let last = performance.now(), visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(cv);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    // keep walking while there is ATP, and always finish a step once it has started
    if (st.atp > 0 || st.phase % 0.5 !== 0) {
      const before = st.phase;
      st.phase += dt / STEP_TIME * 0.5 * (reduce ? 0.5 : 1);
      if (Math.floor(before * 2) !== Math.floor(st.phase * 2)) {           // finished a step
        st.phase = Math.floor(st.phase * 2) / 2; st.steps++;
        if (st.atp > 0) st.atp--;                                            // one ATP per step, as in the real thing
        sync();
      }
    }
    const cyc = Math.floor(st.phase), p = st.phase - cyc;
    let x0 = st.x + cyc * KIN_U * 2 * S;
    const span = W + 80;
    x0 = ((x0 % span) + span) % span - 60;                                 // walks off the right, back in on the left
    g.clearRect(0, 0, W, H);
    drawTrack();
    const [img, ox, oy] = F[Math.min(n - 1, (p * n) | 0)];
    g.drawImage(img, Math.round(x0 - ox * S), Math.round(trackY + 2 - oy * S), img.width * S, img.height * S);
    // ATP falling in to the motor heads
    for (const d of st.drops) {
      d.vy += 420 * dt; d.y += d.vy * dt; d.x += (x0 + 12 - d.x) * Math.min(1, dt * 4);
      if (d.y > trackY - 8) d.life -= dt * 4;
      const fr = SPR.bigVape[((now / 50) | 0) & 15];
      g.globalAlpha = Math.max(0, d.life); blit(g, fr, d.x, d.y, 2); g.globalAlpha = 1;
    }
    st.drops = st.drops.filter((d) => d.life > 0);
  }
  sync();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Meet the cast: each card animates its sprite; tap one and it does its thing.
// ---------------------------------------------------------------------------------------------------------------
const CAST = {
  cell: (t) => SPR.kayak[((t * 8) | 0) & 1],
  proton: (t) => SPR.vape[((t * 14) | 0) & 15],
  atp: (t) => SPR.bigVape[((t * 10) | 0) & 15],
  synthase: () => SPR.lighthouse,
  kinesin: (t) => { const f = SPR.kinesin; return f[((t * 0.9 % 1) * f.length) | 0][0]; },
  phage: () => SPR.swan,
  antibody: () => SPR.pap,
  hunter: () => SPR.piranha,
};
const cards = [...document.querySelectorAll('[data-cast]')];
const live = cards.map((el) => {
  const cv = el.querySelector('canvas'), g = pixelCanvas(cv), kind = el.dataset.cast, c = { el, cv, g, kind, boost: 0, hop: 0, seen: false };
  const poke = () => { c.boost = 1.6; c.hop = 1; el.classList.add('poked'); setTimeout(() => el.classList.remove('poked'), 600); };
  el.addEventListener('click', poke);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } });
  return c;
});
if (live.length) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { const c = live.find((l) => l.el === e.target); if (c) c.seen = e.isIntersecting; }));
  live.forEach((c) => io.observe(c.el));
  let last = performance.now();
  const clock = new Map(live.map((c) => [c, Math.random() * 4]));
  (function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const c of live) {
      if (!c.seen) continue;
      const speed = reduce ? 0.3 : 1 + c.boost * 3;
      clock.set(c, clock.get(c) + dt * speed);
      c.boost = Math.max(0, c.boost - dt); c.hop = Math.max(0, c.hop - dt * 2.5);
      const t = clock.get(c), img = CAST[c.kind](t), { width: W, height: H } = c.cv;
      const s = Math.max(1, Math.floor(Math.min((W - 8) / img.width, (H - 8) / img.height)));
      const bob = reduce ? 0 : Math.round(Math.sin(t * 2.2) * 2) - Math.round(Math.sin(c.hop * Math.PI) * 10);
      c.g.clearRect(0, 0, W, H);
      blit(c.g, img, W / 2, H / 2 + bob, s);
    }
  })(last);
}
