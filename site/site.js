// Live molecular illustrations for the Flagella site.
// The models come from the game's own builder (js/mol.js). They are drawn with WebGL2 (glmol.js), live at screen
// resolution. Without WebGL2 the figures fall back to the game's pixel renderer.
import { View, Dyn, flagellarMotor, atpSynthase, statorGear, motorProtons, motorCheY, synthaseProtons, gearProtons } from './js/mol.js';
import { GLView, packModel, packDyn } from './glmol.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BASE = 1.5;                                   // rotor speed on screen at 1x, radians a second (~0.24 Hz: ~420x slower than 100 Hz)
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const look = { pixel: true };                       // shared: the game's dithered pixel style by default; the Smooth button switches every figure

// ---- models (built once, shared) ------------------------------------------------------------------------------------
const memo = (f) => { let v; return () => v || (v = f()); };
const heroMotor = memo(() => flagellarMotor({ filament: 140, R: 36 }));
const bigMotor = memo(() => flagellarMotor({ filament: 260, R: 46 }));
const synthase = memo(() => atpSynthase());
const gear = memo(() => statorGear());

// the parts in Fig. 1's list, in order; 10 is the envelope
const GROUPS = ['FILAMENT', 'HOOK', 'L RING', 'P RING', 'ROD', 'STATOR', 'MS RING', 'C RING', 'EXPORT GATE', 'ATPASE', 'ENVELOPE'];
const GROUP_NAMES = ['Filament', 'Hook', 'L ring', 'P ring', 'Rod', 'Stator', 'MS ring', 'C ring', 'Export gate', 'ATPase', 'Membranes and cell wall'];
const ENV = 10;
function motorGroup(p, x, y) {
  switch (p) {
    case 'filament': return 0; case 'hook': return 1; case 'lring': return 2; case 'pring': return 3; case 'rod': return 4;
    case 'motA': case 'motB': return 5; case 'ms': return 6; case 'fliG': case 'fliM': case 'fliN': return 7;
    case 'export': return y < -14 ? 9 : 8;
    default: return ENV;
  }
}
// assembly: the build value (0..7) at which each sphere appears. Rings close round, shafts grow from the bottom up
const around = (x, z) => (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
function motorBirth(fil) {
  return (p, x, y, z) => {
    switch (p) {
      case 'ms': return 0.05 + around(x, z) * 0.5;
      case 'export': return y < -14 ? 1.75 + around(x, z) * 0.2 : 0.55 + around(x, z) * 0.35;
      case 'fliG': return 1.0 + around(x, z) * 0.25;
      case 'fliM': return 1.25 + around(x, z) * 0.25;
      case 'fliN': return 1.5 + around(x, z) * 0.25;
      case 'rod': return 2.05 + (y - 2.5) / 28 * 0.85;
      case 'pring': return 3.05 + around(x, z) * 0.4;
      case 'lring': return 3.5 + around(x, z) * 0.4;
      case 'hook': return 4.05 + (y - 30) / 23 * 0.85;
      case 'filament': return 5.05 + (y - 52) / fil * 0.9;
      case 'motA': case 'motB': return 6.05 + around(x, z) * 0.85;
      default: return -100;                                       // the envelope is there from the start
    }
  };
}

// ---- one live figure ------------------------------------------------------------------------------------------------
const figs = [];
class Fig {
  /** setup(gv) -> meshes; frame(t, dt) -> { cam, u, dyn: [[Dyn, mesh]] } */
  constructor(canvas, opts) {
    this.c = canvas; Object.assign(this, opts);
    const w = +canvas.dataset.w, h = +canvas.dataset.h;
    canvas.style.aspectRatio = opts.aspect || `${w} / ${h}`;
    canvas.classList.add('gl');
    this.gv = null; this.visible = false; this.dirty = true; this.t = 0;
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.dirty = true; }, { rootMargin: '160px' }).observe(canvas);
    figs.push(this);
  }
  init() {
    this.gv = GLView.create(this.c);
    if (!this.gv) return false;
    this.meshes = this.setup(this.gv);
    return true;
  }
  render(dt) {
    if (!this.gv && !this.init()) return;
    const ratio = look.pixel ? Math.min(2, devicePixelRatio || 1) : Math.min(2, Math.max(1.5, devicePixelRatio || 1));
    this.gv.fit(ratio);
    if (!still) this.t += dt;
    const f = this.frame(this.t, still ? 0 : dt);
    if (f.dyn) for (const [d, m] of f.dyn) packDyn(d, m);
    this.u = f.u;
    this.gv.draw(this.meshes, f.cam, f.u, { ...look, ...(f.look || {}) });
    if (this.after) this.after();
    this.dirty = false;
  }
}
const mesh = (gv, model, opts) => { const data = packModel(model, opts), m = gv.mesh(model.n); m.set(data, model.n); m.pack = { data, n: model.n }; return m; };

// ---- orbit: drag to turn, pinch / ctrl+wheel / buttons to zoom ------------------------------------------------------
function orbit(el, cam, o = {}) {
  const pts = new Map(); let pinch = 0, moved = 0;
  cam.touched = -1e9;
  const touch = () => { cam.touched = performance.now(); if (o.fig) o.fig.dirty = true; };
  // On a touchscreen a figure starts asleep (touch-action pan-y): one-finger swipes scroll the page, and the browser
  // leaves two-finger gestures to us. A tap, or two fingers, wakes it (.live: touch-action none, one finger turns it,
  // two pinch); it sleeps again when scrolled away, after a quiet spell, or with its Done button. Mouse and pen as before.
  let live = false, idle = 0;
  const done = document.createElement('button');
  done.type = 'button'; done.className = 'live-done mono'; done.textContent = 'Done'; done.hidden = true;
  (el.closest('.stage') || el.parentElement).appendChild(done);
  const setLive = (on) => {
    live = on; el.classList.toggle('live', on); done.hidden = !on;
    const fig = el.closest('figure'); if (fig) fig.classList.toggle('is-live', on);
    clearTimeout(idle); if (on) idle = setTimeout(() => setLive(false), 12000);
  };
  done.addEventListener('click', (e) => { e.stopPropagation(); setLive(false); });
  new IntersectionObserver(([en]) => { if (live && en.intersectionRatio < 0.4) setLive(false); }, { threshold: [0, 0.4] }).observe(el);
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button:not(.marker), input, .card')) return;   // a finger on a part's number can still start a pinch
    if (e.pointerType === 'touch' && !live) {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size < 2) { moved = 0; return; }                                 // one finger: maybe a tap, maybe a scroll
      setLive(true);                                                           // two fingers: wake straight into a pinch
      for (const id of pts.keys()) { try { el.setPointerCapture(id); } catch (_) { /* that finger already lifted */ } }
      const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 10; touch(); return;
    }
    if (live) setLive(true);                                                   // restart the quiet-spell timer
    pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; el.setPointerCapture(e.pointerId); touch();
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (e.pointerType === 'touch' && !live) { moved += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]); pts.set(e.pointerId, [e.clientX, e.clientY]); return; }
    if (pts.size === 2 && o.zoom) {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch > 0) cam.dist = clamp(cam.dist * pinch / d, o.zoom[0], o.zoom[1]);
      pinch = d; moved += 10; touch(); return;
    }
    const k = 3 / el.clientWidth, dx = e.clientX - p[0], dy = e.clientY - p[1];
    moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw -= dx * k * 1.4; cam.pitch = clamp(cam.pitch + dy * k, -1.45, 1.45);
    pts.set(e.pointerId, [e.clientX, e.clientY]); touch();
  });
  const up = (e) => {
    const was = pts.has(e.pointerId); pts.delete(e.pointerId); pinch = 0;
    if (was && moved < 6 && e.type === 'pointerup' && !e.target.closest('.marker')) {   // a tapped number handles itself
      if (e.pointerType === 'touch' && !live) { setLive(true); touch(); }   // the first tap wakes it
      if (o.click) o.click(e);
    }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  if (o.zoom) {
    el.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey || document.fullscreenElement)) { if (o.hint) o.hint(); return; }
      e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0015), o.zoom[0], o.zoom[1]); touch();
    }, { passive: false });
  }
}

// ==== the figures =====================================================================================================
function explorerFig() {
  const fig = $('#fig-anatomy'), stage = $('[data-stage]', fig), items = $$('#parts li'), markersEl = $('.markers', stage);
  const tip = $('.tip', stage), card = $('.card', stage), readout = $('[data-readout]'), dirState = $('[data-dirstate]'), hintEl = $('[data-hint]');
  const HOME = { target: [0, 20, 0], yaw: 0.55, pitch: 0.18, dist: 185, fov: 0.5, depth: 420, fitW: 1.15 };
  const cam = { ...HOME, target: [...HOME.target] };
  const st = { speed: 1, protons: true, dir: 1, vel: BASE, ang: 0, sAng: 0, amt: 0, hover: null, sel: null, cut: 40, pt: 0 };
  const d = new Dyn(), d2 = new Dyn();
  const cutOf = (v) => v <= 40 ? [lerp(60, 0, v / 40), 1e4] : v <= 80 ? [0, lerp(60, 0, (v - 40) / 40)] : [lerp(0, -60, (v - 80) / 20), 0];
  const cutName = (v) => v < 3 ? 'Closed' : v <= 40 ? 'Membranes cut' : v < 80 ? 'Rings opening' : v < 97 ? 'Rings cut' : 'Membranes off';
  let packs = null;
  const marks = items.map((li, i) => {
    const m = document.createElement('button'); m.className = 'marker'; m.tabIndex = -1; m.textContent = i + 1; m.setAttribute('aria-label', li.querySelector('b').textContent);
    m.addEventListener('click', (e) => { e.stopPropagation(); select(i); });
    m.addEventListener('mouseenter', () => { st.hover = i; sync(); }); m.addEventListener('mouseleave', () => { st.hover = null; sync(); });
    markersEl.appendChild(m); return m;
  });
  const hiOf = () => st.sel ?? st.hover;
  function sync() {
    const h = hiOf();
    items.forEach((li, i) => li.classList.toggle('on', i === h));
    marks.forEach((m, i) => m.classList.toggle('on', i === h));
    F.dirty = true;
  }
  function select(i) {
    st.sel = st.sel === i || i === null || i === undefined ? null : i;
    if (st.sel === null || st.sel === ENV) { card.hidden = st.sel === null; if (st.sel === ENV) card.innerHTML = `<b>${GROUP_NAMES[ENV]}</b><span>The inner membrane, the peptidoglycan cell wall and the outer membrane with its sugar fringe. Click again to let go.</span>`; }
    else {
      const li = items[st.sel];
      card.innerHTML = `<span class="mono">${st.sel + 1}</span>` + li.innerHTML.replace(/<b>(.*?)<\/b>/, '<b>$1</b><span>') + '</span>';
      card.hidden = false;
      const list = items[0].parentElement, li2 = items[st.sel];
      if (list.scrollHeight > list.clientHeight + 4) list.scrollTo({ top: li2.offsetTop - list.offsetTop - 40, behavior: still ? 'auto' : 'smooth' });
    }
    sync();
  }
  card.addEventListener('click', () => select(null));
  items.forEach((li, i) => {
    li.tabIndex = 0;
    li.addEventListener('mouseenter', () => { st.hover = i; sync(); });
    li.addEventListener('mouseleave', () => { st.hover = null; sync(); });
    li.addEventListener('click', () => { gone(); select(i); });
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } });
  });
  let hintT = 0, goal = null;
  const cta = $('[data-cta]', stage);
  const gone = () => { if (cta && !cta.classList.contains('gone')) cta.classList.add('gone'); };
  if (cta && matchMedia('(pointer: coarse)').matches) {            // touchscreens: the figure wakes on a tap (see orbit)
    $('.cta-big', cta).textContent = 'Tap to explore'; $('.cta-small', cta).textContent = 'Then drag to turn it';
  }
  stage.addEventListener('pointerdown', gone);
  $$('.toolbar button, .toolbar input, .zoom button', fig).forEach((e) => e.addEventListener('pointerdown', gone));
  const glide = (g) => { goal = g; cam.touched = performance.now() + 5000; };
  const F = new Fig($('#anatomy'), {
    aspect: 'auto',
    setup(gv) {
      const m = bigMotor(), main = mesh(gv, m, { group: motorGroup });
      packs = [main.pack];
      return [main, gv.mesh(96), gv.mesh(64)];
    },
    frame(t, dt) {
      if (performance.now() - cam.touched > 4000 && st.speed > 0 && hiOf() === null) cam.yaw += dt * 0.12;
      if (goal) {                                                   // a guided view: glide the camera there
        const k = still ? 1 : Math.min(1, dt * 2.6); let left = 0;
        for (const key of ['yaw', 'pitch', 'dist']) if (goal[key] !== undefined) { cam[key] += (goal[key] - cam[key]) * k; left += Math.abs(goal[key] - cam[key]); }
        if (goal.target) for (let j = 0; j < 3; j++) { cam.target[j] += (goal.target[j] - cam.target[j]) * k; left += Math.abs(goal.target[j] - cam.target[j]) * 0.05; }
        if (left < 0.002) goal = null;
      }
      st.vel += (st.dir * BASE * st.speed - st.vel) * Math.min(1, dt * 4);
      st.ang += st.vel * dt; st.sAng += BASE * st.speed * dt; st.pt += 0.8 * st.speed * dt;
      st.amt += ((st.dir < 0 ? 1 : 0) - st.amt) * Math.min(1, dt * 3);
      if (still) { st.amt = st.dir < 0 ? 1 : 0; }
      const [ce, cr] = cutOf(st.cut), m = bigMotor();
      if (performance.now() > hintT && !hintEl.classList.contains('quiet') && performance.now() - cam.touched > 2500) hintEl.classList.add('quiet');
      return {
        cam,
        u: { angle: st.ang, sAngle: st.sAng, switch: st.amt, cutEnv: ce, cutRing: cr, hi: hiOf() ?? -1 },
        dyn: [[st.protons ? motorProtons(d.clear(), m, st.pt) : d.clear(), this.meshes[1]], [st.amt > 0.04 ? motorCheY(d2.clear(), st.amt) : d2.clear(), this.meshes[2]]],
      };
    },
    after() {
      const anchors = { ...bigMotor().anchors, FILAMENT: [9, 62, 0] }, W = this.gv.cssW, H = this.gv.cssH;
      items.forEach((li, i) => {
        const a = anchors[li.dataset.part], m = marks[i], p = a && this.gv.project(a[0], a[1], a[2]);
        const off = !p || p[0] < 8 || p[1] < 8 || p[0] > W - 8 || p[1] > H - 8;
        m.style.display = off ? 'none' : ''; if (off) return;
        m.style.left = p[0] + 'px'; m.style.top = p[1] + 'px';
      });
    },
  });
  F.animated = () => st.speed > 0 || Math.abs(st.vel) > 0.01 || goal !== null || performance.now() - cam.touched < 600;
  orbit(stage, cam, {
    fig: F, zoom: [45, 900],
    hint() { hintEl.classList.remove('quiet'); hintT = performance.now() + 2500; cam.touched = performance.now() - 2400; },
    click(e) {
      if (!F.gv || !packs) return;
      const r = F.c.getBoundingClientRect(), g = F.gv.pick(packs, e.clientX - r.left, e.clientY - r.top, F.u);
      select(g === null ? null : g);
    },
  });
  // hover: what's under the pointer
  let hx = -1, hy = -1, raf = 0;
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) { tip.hidden = true; return; }
    const r = F.c.getBoundingClientRect(); hx = e.clientX - r.left; hy = e.clientY - r.top;
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0; if (!F.gv || !packs) return;
      const g = F.gv.pick(packs, hx, hy, F.u);
      if (g === null) { tip.hidden = true; if (st.hover !== null) { st.hover = null; sync(); } stage.style.cursor = ''; return; }
      tip.hidden = false; tip.textContent = GROUP_NAMES[g]; tip.style.transform = `translate(${hx + 14}px, ${hy + 12}px)`;
      stage.style.cursor = 'pointer';
      if (st.hover !== g) { st.hover = g; sync(); }
    });
  });
  stage.addEventListener('pointerleave', () => { tip.hidden = true; if (st.hover !== null) { st.hover = null; sync(); } });
  // controls
  const cutIn = $('[data-cutaway]', fig), cutLabel = $('[data-cutlabel]', fig);
  const setCut = (v) => { st.cut = v; cutIn.value = v; cutLabel.textContent = cutName(v); F.dirty = true; };
  cutIn.addEventListener('input', () => setCut(+cutIn.value));
  const dirBtn = $('[data-dir]', fig);
  dirBtn.addEventListener('click', () => {
    st.dir = -st.dir; dirBtn.setAttribute('aria-pressed', st.dir < 0); dirBtn.textContent = st.dir < 0 ? 'Remove CheY-P' : 'Add CheY-P';
    dirState.textContent = st.dir < 0 ? 'CheY-P (green) is bound and the rotor runs clockwise: the cell tumbles. The stators keep turning the same way.' : 'Running counter-clockwise, seen from outside: the cell swims.';
    F.dirty = true; cam.touched = performance.now() - 3000;
  });
  const prBtn = $('[data-protons]', fig);
  prBtn.addEventListener('click', () => { st.protons = !st.protons; prBtn.setAttribute('aria-pressed', st.protons); F.dirty = true; });
  const speedBtns = $$('[data-speed]', fig);
  const setSpeed = (v) => {
    st.speed = v; speedBtns.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.speed === v));
    readout.textContent = v === 0 ? 'Paused' : `${Math.round(100 / (BASE * v / (2 * Math.PI)) / 10) * 10}× slower than life`;
    F.dirty = true;
  };
  speedBtns.forEach((b) => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));
  setSpeed(still ? 0 : 1);
  $$('[data-zoom]', fig).forEach((b) => b.addEventListener('click', () => { cam.dist = clamp(cam.dist * (+b.dataset.zoom > 0 ? 1.3 : 1 / 1.3), 45, 900); cam.touched = performance.now(); F.dirty = true; }));
  $('[data-reset]', fig).addEventListener('click', () => { Object.assign(cam, HOME, { target: [...HOME.target] }); cam.touched = performance.now(); select(null); F.dirty = true; });
  const fullBtn = $('[data-full]', fig);
  if (!stage.requestFullscreen) fullBtn.hidden = true;
  fullBtn.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else stage.requestFullscreen().catch(() => {}); });
  document.addEventListener('fullscreenchange', () => { F.dirty = true; });
  // guided views
  const tours = $$('[data-tour]'), near = (yaw) => yaw + Math.round((cam.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;   // turn the short way round
  const TOURS = {
    open: () => { setCut(88); select(null); glide({ yaw: near(0.55), pitch: 0.22, dist: 175, target: [0, 12, 0] }); },
    stators: () => { setCut(40); select(5); glide({ yaw: near(0.9), pitch: 0.42, dist: 135, target: [0, 0, 0] }); },
    reverse: () => { dirBtn.click(); setCut(40); glide({ yaw: near(0.4), pitch: -0.95, dist: 165, target: [0, -6, 0] }); },
    rotor: () => { setCut(60); select(7); glide({ yaw: near(0.3), pitch: -0.7, dist: 150, target: [0, -8, 0] }); },
    far: () => { setCut(40); select(0); glide({ yaw: near(0.55), pitch: 0.12, dist: 400, target: [8, 125, 0] }); },
  };
  tours.forEach((b) => b.addEventListener('click', () => {
    gone(); tours.forEach((x) => x.classList.toggle('on', x === b));
    TOURS[b.dataset.tour](); F.dirty = true;
    const r = stage.getBoundingClientRect();                       // keep the motor in sight
    if (r.top < 60 || r.top > innerHeight * 0.5) scrollBy({ top: r.top - 68, behavior: still ? 'auto' : 'smooth' });
  }));
  $('[data-reset]', fig).addEventListener('click', () => { goal = null; setCut(40); tours.forEach((x) => x.classList.remove('on')); });
  const styleBtn = $('[data-style]', fig);
  styleBtn.addEventListener('click', () => {
    look.pixel = !look.pixel; styleBtn.setAttribute('aria-pressed', !look.pixel);
    document.documentElement.classList.toggle('smooth', !look.pixel);
    figs.forEach((f) => { f.dirty = true; });
  });
  stage.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (k) { e.preventDefault(); cam.yaw += k[0]; cam.pitch = clamp(cam.pitch + k[1], -1.45, 1.45); }
    else if (e.key === '+' || e.key === '=') cam.dist = clamp(cam.dist / 1.2, 45, 900);
    else if (e.key === '-') cam.dist = clamp(cam.dist * 1.2, 45, 900);
    else if (e.key === 'Escape') select(null);
    else return;
    cam.touched = performance.now(); F.dirty = true;
  });
}

function statorFig() {
  const cam = { target: [0, 2, 0], yaw: 0.45, pitch: 0.22, dist: 92, fov: 0.5, depth: 100 }, d = new Dyn();
  const F = new Fig($('#stator'), {
    setup: (gv) => [mesh(gv, gear(), { wrap: true }), gv.mesh(16)],
    frame(t) {
      if (performance.now() - cam.touched > 3500) cam.yaw = 0.3 + Math.sin(t * 0.25) * 0.35;
      return { cam, u: { angle: t * BASE, cutEnv: 0, cutRing: 1e4 }, look: { envDim: 0 }, dyn: [[gearProtons(d.clear(), t * 0.8), this.meshes[1]]] };
    },
  });
  orbit($('#stator'), cam, { fig: F });
}

function switchFig() {
  const sw = { dir: 1, vel: BASE, ang: 0, sAng: 0, amt: 0 }, d = new Dyn(), d2 = new Dyn();
  const swBtn = $('[data-switch]'), swState = $('#switch-state');
  const F = new Fig($('#switch'), {
    setup: (gv) => [mesh(gv, heroMotor()), gv.mesh(64), gv.mesh(64)],
    frame(t, dt) {
      sw.vel += (sw.dir * BASE - sw.vel) * Math.min(1, dt * 4); sw.ang += sw.vel * dt; sw.sAng += BASE * dt;
      sw.amt += ((sw.dir < 0 ? 1 : 0) - sw.amt) * Math.min(1, dt * 3);
      if (still) sw.amt = sw.dir < 0 ? 1 : 0;
      const txt = Math.abs(sw.vel) < BASE * 0.9 ? 'Switching…' : sw.dir > 0 ? 'Running counter-clockwise: the cell swims.' : 'Clockwise, CheY-P bound (green): the cell tumbles.';
      if (swState.textContent !== txt) swState.textContent = txt;
      return {
        cam: { target: [0, -6, 0], yaw: 0.4, pitch: -0.95, dist: 150, fov: 0.5, depth: 160 },
        u: { angle: sw.ang, sAngle: sw.sAng, switch: sw.amt, cutEnv: 1e4, cutRing: 1e4 },
        dyn: [[motorProtons(d.clear(), heroMotor(), sw.sAng / BASE * 0.8), this.meshes[1]], [sw.amt > 0.04 ? motorCheY(d2.clear(), sw.amt) : d2.clear(), this.meshes[2]]],
      };
    },
  });
  swBtn.addEventListener('click', () => {
    sw.dir = -sw.dir; swBtn.setAttribute('aria-pressed', sw.dir < 0);
    swBtn.textContent = sw.dir < 0 ? 'Remove CheY-P' : 'Add CheY-P';
    if (still) { sw.vel = sw.dir * BASE; swState.textContent = sw.dir > 0 ? 'Running counter-clockwise: the cell swims.' : 'Clockwise, CheY-P bound (green): the cell tumbles.'; }
    F.dirty = true;
  });
}

function assemblyFig() {
  const FIL = 140, m = heroMotor(), cam = { target: [3, 36, 0], yaw: 0.5, pitch: 0.12, dist: 215, fov: 0.5, depth: 220 }, frame = { y: 0, d: 120 };
  const steps = $$('[data-steps] li'), stepEl = $('[data-bstep]'), playBtn = $('[data-bplay]');
  const st = { b: 0, goal: 7, playing: !still, hold: 0, spin: 0, ang: 0, started: false };
  const d = new Dyn(), d2 = new Dyn();
  const LABEL = ['MS ring and export gate', 'C ring and ATPase', 'Rod', 'P and L rings', 'Hook', 'Filament, grown at its tip', 'Stators dock: it turns'];
  // where the central channel runs, at height y, and how high the structure reaches at build value b
  const axis = (y) => {
    if (y < 30) return [0, 0];
    if (y < 52) return [Math.sin((y - 30) / 22 * Math.PI / 2) * 7, 0];
    const ramp = Math.min(1, (y - 52) / 24), ph = (y - 52) * 0.06;
    return [7 + Math.cos(ph) * 9 * ramp, Math.sin(ph) * 9 * ramp];
  };
  const tipAt = (b) => b < 2 ? -8 : b < 3 ? 2.5 + (b - 2.05) / 0.85 * 28 : b < 4 ? 30 : b < 5 ? 30 + clamp((b - 4.05) / 0.85, 0, 1) * 23 : 53 + clamp((b - 5.05) / 0.9, 0, 1) * FIL;
  const cargoPart = (b) => b > 2 && b < 3 ? 'rod' : b > 4 && b < 5 ? 'hook' : b > 5 && b < 6 ? 'filament' : null;
  function show() {
    const k = clamp(Math.ceil(st.b - 0.02), 1, 7);
    steps.forEach((li, i) => li.classList.toggle('on', i === k - 1));
    const txt = `Step ${k} of 7 · ${LABEL[k - 1]}`;
    if (stepEl.textContent !== txt) stepEl.textContent = txt;
  }
  const F = new Fig($('#assembly'), {
    setup: (gv) => [mesh(gv, m, { birth: motorBirth(FIL) }), gv.mesh(64), gv.mesh(32)],
    frame(t, dt) {
      if (!st.started) { st.started = true; if (still) st.b = 7; }
      if (st.playing) {
        if (st.b >= 7) { st.hold += dt; if (st.hold > 6) { st.b = 0; st.hold = 0; } }
        else st.b = Math.min(7, st.b + dt * 0.36);
      } else if (st.b !== st.goal) {
        const s = Math.sign(st.goal - st.b) * dt * 1.6; st.b = Math.abs(st.goal - st.b) < Math.abs(s) ? st.goal : st.b + s;
      }
      const run = clamp((st.b - 6.6) / 0.4, 0, 1);
      st.spin += ((run > 0.99 ? 1 : 0) - st.spin) * Math.min(1, dt * 1.5); st.ang += st.spin * BASE * dt;
      if (performance.now() - cam.touched > 3500) cam.yaw = 0.5 + Math.sin(t * 0.15) * 0.3;
      // the camera rises and pulls back as the structure grows
      const top = clamp(tipAt(Math.min(st.b, 6)), 14, 53 + FIL), fy = clamp((top - 30) / 2 + 10, 2, 44), fd = clamp((top + 30) * 1.2 + 60, 165, 262);
      const k = Math.min(1, dt * 1.6);
      frame.y += (fy - frame.y) * k; frame.d += (fd - frame.d) * k;
      cam.target[1] = frame.y; cam.target[0] = top > 52 ? 3 : 0;
      if (performance.now() - cam.touched > 3500) cam.dist = frame.d;
      show();
      // cargo: subunits on their way up the channel, from under the gate to the growing tip
      d.clear(); const part = cargoPart(st.b);
      if (part) {
        const top = tipAt(st.b);
        for (let j = 0; j < 7; j++) {
          const ph = ((t * 0.5 + j / 7) % 1), y = -30 + ph * (top + 30), [x, z] = axis(Math.max(0, y));
          d.s(x, y, z, 1.25, part, 900000 + j);
        }
      }
      d2.clear();
      if (st.b > 6) motorProtons(d2, m, t * 0.8 * st.spin);
      return {
        cam,
        u: { angle: st.ang, sAngle: st.ang, build: st.b, cutEnv: 0, cutRing: 0, lift: 0 },
        dyn: [[d, this.meshes[1]], [st.spin > 0.05 ? d2 : d2.clear(), this.meshes[2]]],
      };
    },
  });
  const setPlay = (p) => { st.playing = p; playBtn.setAttribute('aria-pressed', p); playBtn.textContent = p ? 'Pause' : 'Play'; F.dirty = true; };
  playBtn.addEventListener('click', () => { if (!st.playing && st.b >= 7) st.b = 0; st.hold = 0; setPlay(!st.playing); });
  steps.forEach((li, i) => {
    const go = () => { setPlay(false); st.goal = i + 1; if (st.goal < st.b - 0.01) st.b = i; F.dirty = true; };
    li.addEventListener('click', go);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  F.animated = () => true;
  orbit($('#assembly'), cam, { fig: F });
  setPlay(!still);
}

function atpFig() {
  const cam = { target: [0, 14, 0], yaw: 0.45, pitch: 0.22, dist: 120, fov: 0.5, depth: 100 }, d = new Dyn();
  const F = new Fig($('#atp'), {
    setup: (gv) => [mesh(gv, synthase()), gv.mesh(16)],
    frame(t) {
      if (performance.now() - cam.touched > 3500) cam.yaw = 0.45 + Math.sin(t * 0.2) * 0.4;
      return { cam, u: { angle: t * BASE * 1.2, cutEnv: 0, cutRing: 0 }, look: { envDim: 0 }, dyn: [[synthaseProtons(d.clear(), t * 0.7), this.meshes[1]]] };
    },
  });
  orbit($('#atp'), cam, { fig: F });
}

// ---- start: WebGL2, or the game's pixel renderer as a fallback ------------------------------------------------------
const probe = document.createElement('canvas').getContext('webgl2');
if (probe) {
  explorerFig(); statorFig(); switchFig(); assemblyFig(); atpFig();
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const f of figs) {
      if (!f.visible) continue;
      const anim = !still && (f.animated ? f.animated() : true);
      if (anim || f.dirty) f.render(dt);
    }
  };
  requestAnimationFrame(loop);
  window.__figs = figs;
} else {
  pixelFallback();
}

/** no WebGL2: draw each figure with the game's software renderer, as the site did before */
function pixelFallback() {
  document.documentElement.classList.add('no-gl');
  $$('[data-style], .zoom, [data-hint], [data-cta], .tours, .toolbar .seg, [data-cutaway]').forEach((e) => { e.hidden = true; });
  const views = [];
  const add = (id, frame) => {
    const c = $(id), g = c.getContext('2d'), w = +c.dataset.w, h = +c.dataset.h; c.width = w; c.height = h;
    views.push({ c, g, v: new View(w, h), frame, d: new Dyn(), d2: new Dyn() });
  };
  let dir = 1;
  $('[data-switch]').addEventListener('click', () => { dir = -dir; });
  add('#anatomy', (t, d) => [[heroMotor(), motorProtons(d, heroMotor(), t * 0.8)], { cx: 180, cy: 228, scale: 3.0, yaw: 0.5 + t * 0.1, pitch: 0.18, angle: t * BASE, cut: 0, envDim: 1 }]);
  add('#stator', (t, d) => [[gear(), gearProtons(d, t * 0.8)], { cx: 150, cy: 124, scale: 5.0, yaw: 0.3 + Math.sin(t * 0.25) * 0.35, pitch: 0.22, angle: t * BASE, cut: 0, envDim: 0 }]);
  add('#switch', (t, d, d2) => [[heroMotor(), motorProtons(d, heroMotor(), t * 0.8), dir < 0 ? motorCheY(d2, 1) : null], { cx: 150, cy: 92, scale: 2.7, yaw: 0.4, pitch: -0.95, angle: t * BASE * dir, sAngle: t * BASE, switch: dir < 0 ? 1 : 0, cut: 0, envDim: 1 }]);
  add('#assembly', (t, d) => [[heroMotor(), motorProtons(d, heroMotor(), t * 0.8)], { cx: 150, cy: 262, scale: 2.0, yaw: 0.5, pitch: 0.12, angle: t * BASE, cut: 0, cutRings: true, envDim: 1 }]);
  add('#atp', (t, d) => [[synthase(), synthaseProtons(d, t * 0.7)], { cx: 130, cy: 192, scale: 4.4, yaw: 0.45 + Math.sin(t * 0.2) * 0.4, pitch: 0.22, angle: t * BASE * 1.2, cut: 0, cutRings: true, wedge: 0, envDim: 0 }]);
  let i = 0; const t0 = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const t = still ? 2 : (now - t0) / 1000, f = views[i++ % views.length], r = f.c.getBoundingClientRect();
    if (r.bottom < -100 || r.top > innerHeight + 100) return;
    const [models, cam] = f.frame(t, f.d.clear(), f.d2.clear());
    f.g.clearRect(0, 0, f.c.width, f.c.height); f.g.drawImage(f.v.draw(models, cam), 0, 0);
  };
  requestAnimationFrame(loop);
}

