// Live molecular illustrations for the Flagella site, drawn with the game's own renderer (js/mol.js).
// Each figure renders only while it is on screen, at most every ~50 ms, one figure per animation frame.
import { View, Dyn, flagellarMotor, atpSynthase, statorGear, motorProtons, motorCheY, synthaseProtons, gearProtons } from './js/mol.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = 1.5;                                   // rotor speed on screen, radians a second

let M, A, S;
const motor = () => M || (M = flagellarMotor({ filament: 140, R: 36 }));
const synthase = () => A || (A = atpSynthase());
const gear = () => S || (S = statorGear());

/** one live figure: a canvas, its own off-screen View, and a function giving the models and camera for time t */
class Figure {
  constructor(canvas, frame) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.w = +canvas.dataset.w; this.h = +canvas.dataset.h;
    canvas.width = this.w; canvas.height = this.h;
    this.v = new View(this.w, this.h); this.d = new Dyn(); this.d2 = new Dyn();
    this.frame = frame; this.visible = false; this.last = -1; this.after = null;
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { rootMargin: '120px' }).observe(canvas);
  }
  render(t) {
    const [models, cam] = this.frame(t, this.d.clear(), this.d2.clear());
    const img = this.v.draw(models, cam);
    this.g.clearRect(0, 0, this.w, this.h); this.g.drawImage(img, 0, 0);
    this.last = t; this.cam = cam;
    if (this.after) this.after(cam);
  }
}

/** drag to orbit */
function orbit(el, state) {
  let p = null;
  el.addEventListener('pointerdown', (e) => { p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); state.touched = performance.now(); });
  el.addEventListener('pointermove', (e) => {
    if (!p) return;
    const k = 3 / el.clientWidth;
    state.yaw += (e.clientX - p[0]) * k * 1.4; state.pitch = Math.max(-1.4, Math.min(1.4, state.pitch + (e.clientY - p[1]) * k));
    p = [e.clientX, e.clientY]; state.touched = performance.now(); if (still) figs.forEach((f) => { f.last = -1; });
  });
  const up = () => { p = null; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

const figs = [];
const $ = (s) => document.querySelector(s);

// ---- hero: the motor cut open, turning, its filament rising off the top ----
figs.push(new Figure($('#hero'), (t, d) => [
  [motor(), motorProtons(d, motor(), t * 0.8)],
  { cx: 160, cy: 262, scale: 2.2, yaw: 0.5 + Math.sin(t * 0.17) * 0.35, pitch: 0.16, angle: t * BASE, cut: 0, envDim: 1 },
]));

// ---- fig 1: anatomy, with numbered markers on the parts ----
const ana = { yaw: 0.5, pitch: 0.18, touched: -1e9, deep: false };
const stage = $('#fig-anatomy .stage'), markersEl = $('#fig-anatomy .markers'), items = [...document.querySelectorAll('#parts li')];
orbit(stage, ana);
const marks = items.map((li, i) => { const m = document.createElement('span'); m.className = 'marker'; m.textContent = i + 1; markersEl.appendChild(m); return m; });
items.forEach((li, i) => {
  li.addEventListener('mouseenter', () => { li.classList.add('on'); marks[i].classList.add('on'); });
  li.addEventListener('mouseleave', () => { li.classList.remove('on'); marks[i].classList.remove('on'); });
});
const anatomy = new Figure($('#anatomy'), (t, d) => {
  if (performance.now() - ana.touched > 3500) ana.yaw += 0.004;
  return [[motor(), motorProtons(d, motor(), t * 0.8)],
    { cx: 180, cy: 228, scale: 3.0, yaw: ana.yaw, pitch: ana.pitch, angle: t * BASE, cut: 0, envDim: 1, cutRings: ana.deep, wedge: ana.deep ? 0 : undefined }];
});
anatomy.after = (cam) => {
  const anchors = { ...motor().anchors, FILAMENT: [9, 66, 0] }, W = anatomy.w, H = anatomy.h;   // the filament's label, lower down where it's in frame
  items.forEach((li, i) => {
    const a = anchors[li.dataset.part]; if (!a) return;
    const [x, y] = anatomy.v.project(a[0], a[1], a[2], { ...cam, angle: 0 });
    const m = marks[i], off = x < 0 || y < 0 || x > W || y > H;
    m.style.display = off ? 'none' : '';
    m.style.left = (x / W * 100) + '%'; m.style.top = (y / H * 100) + '%';
  });
};
figs.push(anatomy);
const cutBtn = $('[data-cut]');
cutBtn.addEventListener('click', () => { ana.deep = !ana.deep; cutBtn.setAttribute('aria-pressed', ana.deep); cutBtn.textContent = ana.deep ? 'Close it up' : 'Cut deeper'; anatomy.last = -1; });

// ---- fig 2: one stator ----
const st = { yaw: 0.45, pitch: 0.22, touched: -1e9 };
orbit($('#stator'), st);
figs.push(new Figure($('#stator'), (t, d) => {
  if (performance.now() - st.touched > 3500) st.yaw = 0.3 + Math.sin(t * 0.25) * 0.35;
  return [[gear(), gearProtons(d, t * 0.8)], { cx: 150, cy: 124, scale: 5.0, yaw: st.yaw, pitch: st.pitch, angle: t * BASE, cut: 0, envDim: 0 }];
}));

// ---- fig 3: the switch, seen from inside the cell ----
const sw = { dir: 1, vel: BASE, ang: 0, sAng: 0, amt: 0, lt: 0 };
const swBtn = $('[data-switch]'), swState = $('#switch-state');
swBtn.addEventListener('click', () => {
  sw.dir = -sw.dir; swBtn.setAttribute('aria-pressed', sw.dir < 0);
  swBtn.textContent = sw.dir < 0 ? 'Remove CheY-P' : 'Add CheY-P';
  if (still) { sw.amt = sw.dir < 0 ? 1 : 0; sw.vel = sw.dir * BASE; figs.forEach((f) => { f.last = -1; }); }
});
figs.push(new Figure($('#switch'), (t, d, d2) => {
  const dt = Math.min(0.1, Math.max(0, t - sw.lt)); sw.lt = t;
  sw.vel += (sw.dir * BASE - sw.vel) * Math.min(1, dt * 4); sw.ang += sw.vel * dt; sw.sAng += BASE * dt;
  sw.amt += ((sw.dir < 0 ? 1 : 0) - sw.amt) * Math.min(1, dt * 3);
  const txt = Math.abs(sw.vel) < BASE * 0.9 ? 'Switching…' : sw.dir > 0 ? 'Running counter-clockwise: the cell swims.' : 'Clockwise, CheY-P bound (green): the cell tumbles.';
  if (swState.textContent !== txt) swState.textContent = txt;
  return [[motor(), motorProtons(d, motor(), sw.sAng / BASE * 0.8), sw.amt > 0.04 ? motorCheY(d2, sw.amt) : null],
    { cx: 150, cy: 92, scale: 2.7, yaw: 0.4, pitch: -0.95, angle: sw.ang, sAngle: sw.sAng, switch: sw.amt, cut: 0, envDim: 1 }];
}));

// ---- fig 4: ATP synthase, head opened ----
figs.push(new Figure($('#atp'), (t, d) => [
  [synthase(), synthaseProtons(d, t * 0.7)],
  { cx: 130, cy: 192, scale: 4.4, yaw: 0.45 + Math.sin(t * 0.2) * 0.4, pitch: 0.22, angle: t * BASE * 1.2, cut: 0, cutRings: true, wedge: 0, envDim: 0 },
]));

// ---- the loop: one figure per frame, round robin, each at most every 50 ms ----
let next = 0;
const t0 = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const t = still ? 2 : (now - t0) / 1000;
  for (let k = 0; k < figs.length; k++) {
    const f = figs[(next + k) % figs.length];
    if (f.visible && (f.last < 0 || (!still && t - f.last > 0.05))) { f.render(t); next = (next + k + 1) % figs.length; break; }
  }
}
requestAnimationFrame(loop);
