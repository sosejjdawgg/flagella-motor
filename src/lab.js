// The molecular showcase: the hero motor on the title screen, the MOTOR LAB, and the baked molecular sprites the
// game itself uses (ATP synthase towers, stator orbs, C-ring hoops). All drawn by mol.js.
import { COLORS, VIEW } from './config.js';
import { ctx, rect, box, text, textO, wrap } from './gfx.js';
import { stick } from './platform.js';
import { View, Dyn, flagellarMotor, atpSynthase, statorGear, cRingUnit, lysozyme, epsStrand, particle, bacterium, cellProtons, phage, motorProtons, motorCheY, synthaseProtons, gearProtons, bake, partId } from './mol.js';

const { BG, FG, GINGER } = COLORS, W = VIEW.W;
const REAL = 2 * Math.PI * 100;          // a real E. coli motor: about 100 turns a second, in radians a second
const BASE = 1.2;                        // our 1x: radians a second on screen

let MOTOR = null, SYN = null, GEAR = null;
function models() {
  if (!MOTOR) { MOTOR = flagellarMotor({ filament: 130, R: 36 }); SYN = atpSynthase(); GEAR = statorGear(); }
}

/** A live molecular view. It re-renders only as often as the device can afford (at least 45 ms apart, about the
 *  rate the rest of the game's sprites animate at) and drops to half resolution, chunky pixels, on slow devices. */
class Live {
  constructor() { this.v = new View(1, 1); this.d = new Dyn(); this.d2 = new Dyn(); this.next = -1; this.cost = 8; this.half = false; this.img = null; this.key = ''; }
  draw(x, y, w, h, t, scene, o) {
    const k = this.half ? 2 : 1, key = w + 'x' + h;
    if (!this.img || t >= this.next || t < this.next - 1 || key !== this.key) {
      this.key = key;
      this.v.size(Math.ceil(w / k), Math.ceil(h / k));
      const t0 = performance.now();
      this.img = this.v.draw(scene(this.d.clear(), this.d2.clear()), { ...o, cx: o.cx / k, cy: o.cy / k, scale: o.scale / k });
      if (o.fade) {                                                     // fade the top out (the filament rises into nothing)
        const src = this.img;
        if (!this.buf || this.buf.width !== src.width || this.buf.height !== src.height) { this.buf = document.createElement('canvas'); this.buf.width = src.width; this.buf.height = src.height; }
        const g = this.buf.getContext('2d'), fh = o.fade / k;
        g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0);
        g.globalCompositeOperation = 'destination-out';
        for (let y = 0; y < fh; y += 1) { if ((y & 1) === 0 || y < fh * 0.5) { g.globalAlpha = 1 - y / fh; g.fillRect(0, y, src.width, 1); } }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        this.img = this.buf;
      }
      this.cost = this.cost * 0.75 + (performance.now() - t0) * 0.25;
      if (!this.half && this.cost > 30) { this.half = true; this.cost = 10; }
      this.next = t + Math.max(0.045, this.cost * 3 / 1000);
    }
    ctx.drawImage(this.img, x, y, this.img.width * k, this.img.height * k);
  }
}

// ---- the title screen's hero ---------------------------------------------------------------------------------
const hero = new Live();
let heroAng = 0, heroLast = 0;
/** the motor, cut open, turning under the title: its filament rises and fades out before it reaches the words */
export function drawHero(y0, h, t) {
  models();
  heroAng += Math.min(0.1, Math.max(0, t - heroLast)) * BASE * 1.3; heroLast = t;
  const yaw = 0.45 + Math.sin(t * 0.21) * 0.3;
  hero.draw(0, y0, W, h, t, (d) => [MOTOR, motorProtons(d, MOTOR, t)],
    { cx: W / 2, cy: h - 48, scale: 2.05, yaw, pitch: 0.16, angle: heroAng, cut: 0, envDim: 1, fade: 56 });
}

// ---- the MOTOR LAB --------------------------------------------------------------------------------------------
const SPEEDS = [0.25, 0.5, 1, 2, 4];
const CUTS = ['OFF', 'SHELL', 'DEEP'];
const L = { which: 0, yaw: 0.45, pitch: 0.16, zoom: 1, cut: 1, labels: true, speed: 2, dir: 1, vel: BASE, ang: 0, sAng: 0, sw: 0, drag: null, touched: -9, fact: 0, factT: 0, last: 0 };
const lab = new Live();
const SPECS = [
  { tab: 'MOTOR', name: 'BACTERIAL FLAGELLAR MOTOR', scale: 2.4, cy: 0.66, pitch: 0.16,
    state: ['CCW: SWIMMING STRAIGHT', 'CW: TUMBLING'],
    facts: [
      'THE C-RING: 34 FLIG, 34 FLIM AND ABOUT 100 FLIN. IT IS THE ROTOR, 45 NM ACROSS.',
      'AROUND IT, 11 STATORS. EACH IS FIVE MOTA AROUND TWO MOTB, BOLTED TO THE CELL WALL.',
      'PROTONS FALLING THROUGH EACH STATOR TURN ITS MOTA RING, WHICH PUSHES THE C-RING LIKE A GEAR.',
      'THE ROD SPINS INSIDE THE P AND L RINGS: BEARINGS IN THE CELL WALL AND THE OUTER MEMBRANE.',
      'CHEY-P DOCKS ON THE C-RING. IT WIDENS, MEETS THE STATORS FROM THE OTHER SIDE, AND REVERSES.',
      'ABOUT 100 TURNS A SECOND IN E. COLI. THE SODIUM MOTORS OF VIBRIO MANAGE OVER 1,000.',
      'THE EXPORT GATE AT ITS BASE BUILDS THE TAIL: FLAGELLIN IS SHOT UP THE HOLLOW TUBE TO THE TIP.',
    ] },
  { tab: 'SYNTHASE', name: 'ATP SYNTHASE', scale: 4.9, cy: 0.74, pitch: 0.24,
    state: ['MAKING ATP', 'REVERSED: BURNING ATP, PUMPING H+'],
    facts: [
      'PROTONS ENTER AT SUBUNIT A AND TURN THE ORANGE C-RING IN THE MEMBRANE.',
      'THE GOLD GAMMA STALK IS A CRANKSHAFT. IT TURNS INSIDE THE BLUE AND LAVENDER HEAD.',
      'EACH THIRD OF A TURN SQUEEZES ONE BETA SITE: ONE FRESH ATP. THREE PER TURN.',
      'THE TEAL SIDE STALK HOLDS THE HEAD STILL. IT IS THIS MOTOR\'S STATOR.',
      'RUN IT BACKWARDS AND IT BURNS ATP TO PUMP PROTONS OUT.',
      'YOU REMAKE ROUGHLY YOUR OWN BODY WEIGHT IN ATP EVERY DAY.',
    ] },
  { tab: 'STATOR', name: 'ONE STATOR, CLOSE UP', scale: 7.2, cy: 0.5, pitch: 0.42,
    state: ['STATOR CW, ROTOR CCW', 'C-RING SWITCHED: ROTOR CW'],
    facts: [
      'CRYO-EM, 2020: FIVE MOTA (PINK) TURN AROUND A MOTB PAIR (GREY), A WHEEL ON AN AXLE.',
      'MOTB\'S TOP GRIPS THE CELL WALL. THAT ANCHOR IS WHAT LETS THE STATOR PUSH.',
      'BELOW THE MEMBRANE, MOTA MESHES WITH FLIG TEETH (BLUE) ON THE EDGE OF THE C-RING.',
      'TO REVERSE, THE STATOR NEVER CHANGES DIRECTION. THE C-RING SHIFTS TO MEET IT ON ITS OTHER SIDE.',
    ] },
];
export const LAB = L;                     // for the dev tools and headless tests
export function labReset() { L.touched = -9; L.drag = null; L.factT = 0; }

/** a 1-pixel leader line */
function line(x0, y0, x1, y1, c, dash = false) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  for (let i = 0; i <= n; i++) { if (dash && (i >> 1) & 1) continue; const k = n ? i / n : 0; rect(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), 1, 1, c); }
}
/** the "it's underneath" sign: a small down-pointing triangle */
function chev(x, y, c) { rect(x, y, 5, 1, c); rect(x + 1, y + 1, 3, 1, c); rect(x + 2, y + 2, 1, 1, c); }
/** which proteins each label names, so we can tell if any of it is on screen where the leader points */
const ANCHOR_PARTS = {
  FILAMENT: ['filament'], HOOK: ['hook'], 'L RING': ['lring'], 'P RING': ['pring'], ROD: ['rod'], 'MS RING': ['ms'],
  STATOR: ['motA', 'motB'], 'C RING': ['fliN', 'fliM', 'fliG'], 'EXPORT GATE': ['export'], ATPASE: ['export'],
  'F1 HEAD': ['alpha', 'beta'], 'GAMMA STALK': ['gamma'], 'C-RING ROTOR': ['cring'], 'SUBUNIT A': ['stalk'], 'SIDE STALK': ['stalk'],
  MOTA: ['motA'], MOTB: ['motB'], 'FLIG TEETH': ['fliG'], MEMBRANE: ['imHead', 'tail'],
};
/** can you actually see the labelled part? Reads the last render's part buffer in a small window round the leader's
 *  end: visible if that protein is the front surface somewhere in it. Hidden if it is behind something (a membrane,
 *  another ring) or its near side has been cut away. Unknown labels count as visible */
function seen(name, px, py) {
  const ids = (ANCHOR_PARTS[name] || []).map(partId); if (!ids.length) return true;
  const V = lab.v, k = lab.half ? 2 : 1, r = Math.max(1, Math.round(4 / k)), cx = Math.round(px / k), cy = Math.round(py / k);
  for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) {
    if (xx < 0 || yy < 0 || xx >= V.w || yy >= V.h) continue;
    const q = yy * V.w + xx; if (V.ib[q] >= 0 && ids.includes(V.pb[q])) return true;
  }
  return false;
}
/** callouts: labels stacked down each side, leader lines to the parts */
function callouts(model, o, vx, vy, vw, vh) {
  const pts = [];
  for (const [name, [x, y, z]] of Object.entries(model.anchors)) {
    const [px, py] = lab.v.project(x, y, z, { ...o, angle: 0 });
    const sx = vx + px, sy = vy + py;
    if (sx < vx + 4 || sx > vx + vw - 4 || sy < vy + 14 || sy > vy + vh - 30) continue;
    pts.push({ name, sx, sy, left: sx < vx + vw / 2, vis: seen(name, px, py) });
  }
  const DIM = '#7a6a3a', DIMTXT = '#8a8a8a';
  if (pts.some((p) => !p.vis)) {                                        // the key, under the view's caption
    chev(vx + 5, vy + 16, DIM); text('= HIDDEN BEHIND OR CUT AWAY', vx + 13, vy + 15, 1, DIMTXT);
  }
  for (const left of [true, false]) {
    const side = pts.filter((p) => p.left === left).sort((a, b) => a.sy - b.sy);
    let prev = vy + 25;                                                 // below the caption and the key
    for (const p of side) { p.ly = Math.max(p.sy - 3, prev); prev = p.ly + 11; }
    for (let i = side.length - 1; i >= 0; i--) { const lim = (i === side.length - 1 ? vy + vh - 34 : side[i + 1].ly - 11); if (side[i].ly > lim) side[i].ly = lim; }
    for (const p of side) {
      const v = p.vis, tw = p.name.length * 4 + 3 + (v ? 0 : 7), bx = left ? vx + 3 : vx + vw - 3 - tw;
      const ex = left ? bx + tw : bx;
      if (v) { line(ex, p.ly + 3, p.sx, p.sy, BG); line(ex, p.ly + 2, p.sx, p.sy - 1, GINGER); rect(p.sx - 1, p.sy - 1, 3, 3, BG); rect(p.sx, p.sy, 1, 1, FG); }
      else { line(ex, p.ly + 2, p.sx, p.sy - 1, DIM, true); box(p.sx - 2, p.sy - 2, 5, 5, DIM, 1); }   // dashed to a hollow mark: it's in there, under something
      rect(bx, p.ly - 1, tw, 8, BG); box(bx - 1, p.ly - 2, tw + 2, 10, v ? GINGER : DIM, 1);
      if (v) text(p.name, bx + 2, p.ly + 1, 1, FG);
      else { chev(bx + 2, p.ly + 1, DIM); text(p.name, bx + 9, p.ly + 1, 1, DIMTXT); }
    }
  }
}

/** the MOTOR LAB screen. ui: the main loop's immediate-mode widgets. Returns true when BACK is pressed */
export function labScreen(ui, t, H) {
  models();
  const dt = Math.min(0.1, Math.max(0, t - L.last)); L.last = t;
  const spec = SPECS[L.which], model = [MOTOR, SYN, GEAR][L.which];
  rect(0, 0, W, H, BG);
  // header and model tabs
  textO('MOTOR LAB', 8, 8, 4, GINGER);
  text('BUILT SPHERE BY SPHERE', W - 8, 10, 1, FG, 1); text('FROM CRYO-EM STRUCTURES', W - 8, 18, 1, FG, 1);
  SPECS.forEach((s, i) => {
    if (ui.button(8 + i * 116, 34, 112, 26, s.tab, { inv: i === L.which })) {
      L.which = i; L.yaw = 0.45; L.pitch = s.pitch; L.zoom = 1; L.fact = 0; L.factT = 0; L.touched = -9;
    }
  });
  // the view
  const vx = 0, vy = 66, vw = W, vh = H - 66 - 156;
  // drag to orbit (only drags that start inside the view)
  if (stick.on) {
    if (!L.drag && stick.sy > vy && stick.sy < vy + vh) L.drag = { x: stick.x, y: stick.y };
    if (L.drag) {
      L.yaw += (stick.x - L.drag.x) * 0.012; L.pitch = Math.max(-1.45, Math.min(1.45, L.pitch + (stick.y - L.drag.y) * 0.012));
      L.drag.x = stick.x; L.drag.y = stick.y; L.touched = t;
    }
  } else L.drag = null;
  if (t - L.touched > 4) L.yaw += dt * 0.12;                                 // idle: a slow turntable
  // motion: the rotor eases through zero when it reverses; stators always turn the same way
  const sp = SPEEDS[L.speed] * BASE;
  L.vel += (L.dir * sp - L.vel) * Math.min(1, dt * 5);
  L.ang += L.vel * dt; L.sAng += sp * dt;
  L.sw += ((L.dir < 0 ? 1 : 0) - L.sw) * Math.min(1, dt * 4);
  const ph = L.ang / BASE / 1.3;                                             // proton/ATP flow follows the rotor
  const o = { cx: vw / 2, cy: vh * spec.cy, scale: spec.scale * L.zoom, yaw: L.yaw, pitch: L.pitch, angle: L.ang, sAngle: L.sAng, switch: L.which === 0 ? L.sw : 0,
    cut: L.cut ? 0 : undefined, cutRings: L.cut === 2, wedge: L.cut === 2 ? 0 : undefined, envDim: L.cut ? 1 : 0 };
  if (L.which === 2) o.cy += (L.zoom - 1) * vh * 0.1;
  const scene = L.which === 0 ? (d, d2) => [MOTOR, motorProtons(d, MOTOR, L.sAng / BASE / 1.3), L.sw > 0.05 ? motorCheY(d2, L.sw) : null]
    : L.which === 1 ? (d) => [SYN, synthaseProtons(d, ph)]
    : (d) => [GEAR, gearProtons(d, L.sAng / BASE / 1.3)];
  rect(vx, vy, vw, vh, '#05060c');
  for (let i = 0; i < 40; i++) { const sx = (i * 97 + 13) % vw, sy = (i * 53 + ((t * (4 + (i % 3) * 3)) | 0)) % vh; rect(vx + sx, vy + sy, 1, 1, i % 4 ? '#1a2030' : '#2c3850'); }   // drifting cytoplasm
  ctx.save(); ctx.beginPath(); ctx.rect(vx, vy, vw, vh); ctx.clip();
  lab.draw(vx, vy, vw, vh, t, scene, o);
  if (L.labels) callouts(model, o, vx, vy, vw, vh);
  ctx.restore();
  box(vx, vy, vw, vh, FG, 1);
  // overlays: name, state, speed
  textO(spec.name, vx + 6, vy + 4, 1, FG);
  const st = spec.state[L.dir > 0 ? 0 : 1], flip = Math.abs(L.vel) < sp * 0.9;
  textO(flip ? 'SWITCHING...' : st, vx + vw - 6, vy + 4, 1, L.dir > 0 ? GINGER : '#8cff8c', 1);
  // a rotating fact
  L.factT += dt; if (L.factT > 6) { L.factT = 0; L.fact++; }
  const lines = wrap(spec.facts[L.fact % spec.facts.length], 44);
  const fy = vy + vh - 6 - lines.length * 8;
  rect(vx + 1, fy - 4, vw - 2, lines.length * 8 + 9, 'rgba(0,0,0,0.72)');
  lines.forEach((l, i) => text(l, vx + 6, fy + i * 8, 1, FG));
  if (t - L.touched > 4 && ((t * 2) | 0) & 1) textO('DRAG TO ORBIT', vx + vw / 2, vy + 16, 1, FG, 0.5);
  // controls
  let y = vy + vh + 8;
  if (ui.button(8, y, 44, 32, '-', { scale: 3 })) { L.zoom = Math.max(0.5, L.zoom / 1.25); L.touched = t; }
  if (ui.button(56, y, 44, 32, '+', { scale: 3 })) { L.zoom = Math.min(3, L.zoom * 1.25); L.touched = t; }
  if (ui.button(104, y, 130, 32, 'CUT: ' + CUTS[L.cut], { inv: L.cut > 0 })) L.cut = (L.cut + 1) % 3;
  if (ui.button(238, y, 114, 32, 'LABELS', { inv: L.labels })) L.labels = !L.labels;
  y += 38;
  if (ui.button(8, y, 44, 32, '<<', { disabled: L.speed === 0 })) L.speed--;
  if (ui.button(56, y, 44, 32, '>>', { disabled: L.speed === SPEEDS.length - 1 })) L.speed++;
  if (ui.button(104, y, 248, 32, L.dir > 0 ? 'REVERSE' : 'FORWARD', { scale: 3, inv: true })) L.dir = -L.dir;
  y += 36;
  text('SHOWN ' + Math.round(REAL / sp).toLocaleString('en-GB') + 'X SLOWER THAN LIFE', W / 2, y, 1, FG, 0.5);
  return ui.button(8, H - 44, W - 16, 38, 'BACK', { scale: 3 });
}

// ---- baked sprites for the game -------------------------------------------------------------------------------
export const MOLSPR = { synthase: null, stator: new Map(), unit: null, lyso: null, eps: null, proton: new Map(), motA: null };
/** ATP synthase towers: 24 frames of a tall-stalked synthase, laid over the plinth of the old sprite so the beam,
 *  hit box and lamp position all stay where they were. lampY: the lamp's y in the sprite; base: the plinth sprite */
export function bakeSynthase(base, lampY) {
  const w = base.width, h = base.height, membraneY = lampY + 90, scale = 2.05;
  const lift = (membraneY - lampY) / scale - 24;
  const m = atpSynthase({ lift, R: 14 });
  const frames = bake(m, w + 12, h, { cx: (w + 12) / 2, cy: membraneY, scale, yaw: 0.35, pitch: 0.18, edge: 1.6, ao: 1.8 }, 24, Math.PI * 2,
    (f) => synthaseProtons(new Dyn(32), f * 3, 1, m.head));
  MOLSPR.synthase = frames.map((fr) => {
    const c = document.createElement('canvas'); c.width = w + 12; c.height = h; const g = c.getContext('2d');
    g.drawImage(base, 0, membraneY + 12, w, h - membraneY - 12, 6, membraneY + 12, w, h - membraneY - 12);    // keep the old plinth
    g.drawImage(fr, 0, 0); return c;
  });
}
/** recolour a baked frame into a gold ramp by brightness, keeping its shading and alpha */
function goldTint(src) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d');
  g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = (d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15) / 255;
    const [r, gg, b] = l < 0.12 ? [122, 79, 0] : l < 0.3 ? [214, 150, 8] : l < 0.5 ? [245, 183, 10] : l < 0.7 ? [255, 214, 90] : [255, 244, 200];
    d[i] = r; d[i + 1] = gg; d[i + 2] = b;
  }
  g.putImageData(im, 0, 0); return c;
}
/** Stator Ring orbs: a MotA5B2 stator seen from above, spinning on its axle (8 frames cover one fifth of a turn) */
export function statorFrames(r) {
  const key = Math.max(4, Math.round(r));
  let f = MOLSPR.stator.get(key);
  if (!f) {
    if (!statorFrames.m) statorFrames.m = statorGear({ bare: true });
    const s = key * 2 + 4;
    f = bake(statorFrames.m, s, s, { cx: s / 2, cy: s / 2, scale: key / 5.2, yaw: 0, pitch: 1.25, edge: 3, ao: 1.4, fog: 0.1, minR: Math.min(2.2, 0.9 + key * 0.08) }, 8, -Math.PI * 2 / 5 / 4);
    f = f.map(goldTint);                                  // yours, so flagellin gold: pink is kept for things that hurt you
    MOLSPR.stator.set(key, f);
  }
  return f;
}
/** C-ring hoops: one FliG/FliM/FliN subunit, seen from 8 angles; a hoop is a ring of them */
export function unitFrames() {
  if (!MOLSPR.unit) MOLSPR.unit = bake(cRingUnit(), 14, 16, { cx: 7, cy: 8, scale: 1.05, yaw: 0, pitch: 0.7, edge: 3, ao: 1.2, fog: 0 }, 8, Math.PI * 2);
  return MOLSPR.unit;
}
/** draw a C-ring hoop of radius r at (x, y), turning */
export function drawHoop(x, y, r, t, k = 1) {
  const fr = unitFrames(), n = Math.max(5, Math.min(34, Math.round(r * 6.283 / 7 * k * k))), spin = t * 2.4;   // k < 1: a sparser hoop
  for (let i = 0; i < n; i++) {
    const a = spin + i / n * 6.283, f = fr[((((a / 6.283) * 8) | 0) % 8 + 8) % 8];
    ctx.drawImage(f, Math.round(x + Math.cos(a) * r - 7), Math.round(y + Math.sin(a) * r - 8));
  }
}

// ---- the other weapons: molecular clouds ----------------------------------------------------------------------
const hsh = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
function molSprites() {
  if (MOLSPR.lyso) return;
  const tumble = { cx: 8, cy: 8, scale: 2.1, yaw: 0, pitch: 0.7, edge: 2, ao: 0.9, fog: 0 };
  MOLSPR.lyso = bake(lysozyme(), 16, 16, tumble, 12);                                                // 12 tumbling frames
  MOLSPR.eps = [1, 2, 3].map((seed) => bake(epsStrand(seed), 24, 18, { cx: 12, cy: 9, scale: 2.1, yaw: 0, pitch: 0.5, edge: 2, ao: 0.9, fog: 0, minR: 1.2 }, 8));
  MOLSPR.motA = bake(statorGear({ bare: true }), 14, 14, { cx: 7, cy: 7, scale: 0.9, yaw: 0, pitch: 0.8, edge: 2, ao: 0.9, fog: 0, minR: 1.1 }, 6);
}
/** a glowing proton sprite of radius r pixels */
export function protonSprite(r) {
  const key = Math.max(1, Math.min(6, Math.round(r)));
  let c = MOLSPR.proton.get(key);
  if (!c) { const s = key * 2 + 4; c = bake(particle('proton', 1), s, s, { cx: s / 2, cy: s / 2, scale: key, yaw: 0, pitch: 0, glowNoEdge: false }, 1)[0]; MOLSPR.proton.set(key, c); }
  return c;
}
/** a puff of protons venting from the cell (replaces the old white smoke rings): a few small protons drifting apart
 *  and fading. t: 0..1 through its life, r: its size in pixels */
export function drawVent(x, y, r, id, t) {
  molSprites();
  const n = 3 + (id % 3), sp = protonSprite(t < 0.4 ? 1.6 : 1.2);
  ctx.globalAlpha = Math.max(0, 0.85 * (1 - t));
  for (let k = 0; k < n; k++) {
    const a = hsh(id * 17 + k) * 6.283, d = (0.3 + hsh(id * 31 + k) * 0.7) * r * (0.6 + t * 1.6);
    ctx.drawImage(sp, Math.round(x + Math.cos(a) * d - sp.width / 2), Math.round(y + Math.sin(a) * d - sp.height / 2));
  }
  ctx.globalAlpha = 1;
}
/** ZORYA DEFENCE: a capsule of sugar beads round the cell, drawn behind it. charge 0..1 (1 = ready) */
export function drawCapsule(x, y, R, charge, t) {
  const n = 22, on = Math.floor(charge * n), spin = t * 0.6;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 - 1.571 + (charge >= 1 ? spin : 0), wob = charge >= 1 ? Math.sin(t * 3 + i * 1.7) * 0.8 : 0;
    const px = Math.round(x + Math.cos(a) * (R + wob)), py = Math.round(y + Math.sin(a) * (R + wob));
    ctx.globalAlpha = i < on ? (charge >= 1 ? 0.75 : 0.5) : 0.14;
    ctx.fillStyle = i < on ? (i & 1 ? '#a6e23a' : '#e6ffb0') : '#5aa02a';
    ctx.fillRect(px - 1, py - 1, 2, 2);
  }
  ctx.globalAlpha = 1;
}
/** LYSOZYME BURST: a cloud of tumbling lysozyme. density 0..1 (it thins out as it fades) */
export function drawLysoCloud(x, y, r, id, t, density) {
  molSprites();
  const n = Math.min(Math.round(46 * density * density), Math.max(3, Math.round(r * r / 55 * density))), fr = MOLSPR.lyso;   // a faded cloud is a sparse one too
  for (let k = 0; k < n; k++) {
    const a = hsh(id * 131 + k) * 6.283, d = Math.sqrt(hsh(id * 71 + k * 3)) * (r - 5), wob = t * (1.5 + hsh(k * 7 + id) * 2);
    const px = x + Math.cos(a + wob * 0.15) * d, py = y + Math.sin(a + wob * 0.15) * d;
    ctx.drawImage(fr[((wob * 4 + k * 5) | 0) % 12], Math.round(px - 8), Math.round(py - 8));
  }
}
/** a stator popping: its MotA subunits fly apart */
export function drawStatorPop(x, y, r, id, age) {
  molSprites();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + id, d = 3 + age * 70;
    ctx.drawImage(MOLSPR.motA[(k + ((age * 20) | 0)) % 6], Math.round(x + Math.cos(a) * d - 7), Math.round(y + Math.sin(a) * d - 7));
  }
}
/** SLIME TRAIL: a patch of biofilm sugar, strands tangled together */
export function drawSlime(x, y, r, id, t, density) {
  molSprites();
  const n = Math.min(14, Math.max(2, Math.round(r * r / 70 * density)));
  for (let k = 0; k < n; k++) {
    const a = hsh(id * 97 + k) * 6.283, d = Math.sqrt(hsh(id * 53 + k)) * (r - 6), set = MOLSPR.eps[(id + k) % 3];
    ctx.drawImage(set[((t * 3 + k * 3) | 0) % 8], Math.round(x + Math.cos(a) * d - 12), Math.round(y + Math.sin(a) * d - 9));
  }
}
/** PROTON PULSE: an expanding shell of protons, a ring of big ones and a haze of small ones inside */
export function drawPulse(x, y, r, id, thin, k = 1) {
  const n = Math.max(12, (r * 0.45 * k) | 0), big = protonSprite(3.5), small = protonSprite(1.6);
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283 + id;
    ctx.drawImage(big, Math.round(x + Math.cos(a) * r - big.width / 2), Math.round(y + Math.sin(a) * r - big.height / 2));
  }
  if (r < 150) {
    const m = Math.min(60 * k * k, (r * r / (thin ? 260 : 120)) | 0);
    for (let k = 0; k < m; k++) {
      const a = hsh(id * 13 + k) * 6.283, d = (0.35 + hsh(id * 29 + k) * 0.6) * (r - 6);
      ctx.drawImage(small, Math.round(x + Math.cos(a) * d - small.width / 2), Math.round(y + Math.sin(a) * d - small.height / 2));
    }
  }
}

// ---- the player: a bacterium whose motor evolves through the run ---------------------------------------------
export const CELL_TIERS = [
  { level: 1, name: 'PROTOTYPE MOTOR' },
  { level: 4, name: 'FIRST STATORS: A REAL MOTOR' },
  { level: 9, name: 'TWO FLAGELLA, ONE BUNDLE' },
  { level: 16, name: 'THREE FLAGELLA. PROTONS POURING IN' },
  { level: 25, name: 'MEGAMOTOR: ELEVEN STATORS' },
];
/** a 1-pixel black edge round a sprite, drawn under it so the cell reads inside the enzyme fog */
function haloOf(src) {
  const c = document.createElement('canvas'); c.width = src.width + 2; c.height = src.height + 2; const g = c.getContext('2d');
  for (let dx = 0; dx <= 2; dx++) for (let dy = 0; dy <= 2; dy++) g.drawImage(src, dx, dy);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = BG; g.fillRect(0, 0, c.width, c.height);
  return c;
}
/** 8 frames of each tier, centred on the cell's body so it turns about its middle, not its tail */
export const CELL_FRAMES = 40;
const CELL_CUT = -1.2;                         // the near side of the envelope is cut away: a window onto the cytoplasm               // a whole turn: the rotor's subunits step a fraction of their spacing per frame
export function bakeCells() {
  MOLSPR.cell = [0, 1, 2, 3, 4].map((tier) => {
    const m = bacterium(tier), e = m.extent, s = 1.9, d = new Dyn(64);   // big enough to see inside
    const w = Math.ceil(e.side * 2 * s) + 6, h = Math.ceil(Math.max(e.front, e.back) * 2 * s) + 6;
    const raw = bake(m, w, h, { cx: w / 2, cy: h / 2, scale: s, yaw: 0.25, pitch: 0.35, edge: 1.3, ao: 0.85, aoT: 1.0, fog: 0.08, minR: 0.75, outer: true, cut: CELL_CUT, envDim: 1 },
      CELL_FRAMES, -Math.PI * 2, (u) => cellProtons(d.clear(), m, u));
    const frames = raw.map((r) => { const c = haloOf(r); c.getContext('2d').drawImage(r, 1, 1); return c; });   // its own 1-pixel outline
    return { frames, halo: frames.map(haloOf) };
  });
}
/** which tier the cell has reached: by level, or MEGAMOTOR outright */
export function cellTier(G) {
  if (G.devTier >= 0) return G.devTier;                     // developer override
  if (G.evo && G.evo.storm) return 4;
  let t = 0; for (let i = 0; i < CELL_TIERS.length; i++) if (G.level >= CELL_TIERS[i].level) t = i;
  return t;
}
/** the cell's current sprite (halo: its black edge). The filaments turn faster the faster it swims */
export function cellSprite(G, halo = false, tier = cellTier(G)) {
  const c = MOLSPR.cell && MOLSPR.cell[tier]; if (!c) return null;
  const turns = 1.1 + (G.speed || 100) / 220 + (G.dashT > 0 ? 1.2 : 0);                    // turns a second, on screen
  const f = ((G.t * turns * CELL_FRAMES) | 0) % CELL_FRAMES;
  return (halo ? c.halo : c.frames)[f];
}

// ---- phages landing on the shore ------------------------------------------------------------------------------
/** frames, all with the tail pointing down: float (12, turning), land (5, legs planting), inject (6, sheath
 *  contracting), spent (1). tip: pixels from the sprite's centre down to its feet */
export const PHAGE = { float: null, land: null, inject: null, spent: null, tip: 0 };
export function bakePhage() {
  const s = 1.5, w = 46, h = 66, mid = 10.5, pitch = 0.25, cy = h / 2 + mid * s * Math.cos(pitch);
  const cam = { cx: w / 2, cy, scale: s, yaw: 0.3, pitch, edge: 2, ao: 1.3, aoT: 1.1, fog: 0.15, minR: 0.8, outer: true };
  const fin = (raw) => raw.map((r) => { const c = haloOf(r); c.getContext('2d').drawImage(r, 1, 1); return c; });
  PHAGE.float = fin(bake(phage(0, 0), w, h, cam, 12));
  PHAGE.land = fin([0.2, 0.4, 0.6, 0.8, 1].map((k) => bake(phage(0, k), w, h, cam, 1)[0]));
  PHAGE.inject = fin([0.15, 0.35, 0.55, 0.75, 0.9, 1].map((k) => bake(phage(k, 1), w, h, cam, 1)[0]));
  PHAGE.spent = fin([bake(phage(1, 1, true), w, h, cam, 1)[0]]);
  PHAGE.tip = Math.round((mid + 6) * s * Math.cos(pitch)) + 1;
}
