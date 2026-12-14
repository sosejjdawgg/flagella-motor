// Molecular machines, built atom-cluster by atom-cluster and drawn the way David Goodsell's "Illustrate" draws
// proteins, but in pixel art.
//
//   1. Every atom cluster is a sphere, rasterised into a depth buffer (plus which sphere won each pixel).
//   2. Outlines come from that buffer, not from geometry: a black line wherever depth jumps (silhouettes), and a
//      darker line wherever two different protein subunits touch, so every subunit of a ring reads on its own.
//   3. Screen-space ambient occlusion: a pixel with nearer neighbours around it sits in a crevice and goes darker.
//      That is what brings out the nooks: the grooves between C-ring subunits, the slot under each stator.
//   4. Colour is never blended. Each part has a five-tone ramp (picked from the molecular-motor reel), and the
//      light level is snapped to it through a 4x4 Bayer dither, so it sits with the rest of the game's pixels.
//
// Models are point lists in nanometres (roughly to scale, from cryo-EM structures: a 34-subunit C-ring 45 nm
// across, 11 MotA5B2 stators, the rod, P and L rings, hook and filament). Parts flagged as rotor turn with the
// motor; a stator's MotA ring turns about its own MotB axis the other way, like a gear on the C-ring.
import { COLORS } from './config.js';

// ---- parts and their ramps (dark -> light) ------------------------------------------------------------------
const PARTS = {
  filament: ['#3a2400', '#7a4f00', '#c88a00', '#f5b70a', '#ffe68a'],   // FliC, flagellin gold
  hook:     ['#2a1e16', '#54402f', '#86684f', '#b8977a', '#e8cdb2'],   // FlgE
  rod:      ['#33291a', '#66583a', '#a08c5c', '#d4bf88', '#fff2c4'],
  pring:    ['#0c2a12', '#1d5428', '#38883a', '#6fc052', '#c2ec86'],   // FlgI, in the cell wall
  lring:    ['#10301a', '#236036', '#3f9a50', '#7ad07a', '#ccf6b4'],   // FlgH, in the outer membrane
  ms:       ['#2a1838', '#523470', '#8458a8', '#b888dc', '#ecc8ff'],   // FliF
  fliG:     ['#161c48', '#2c3c88', '#4a6ccc', '#86a4ff', '#d0dcff'],   // the C-ring's top: the gear teeth
  fliM:     ['#3a1600', '#843a00', '#d46c16', '#ffa436', '#ffdc9c'],
  fliN:     ['#3a0808', '#741212', '#c42626', '#ff584a', '#ffb0a2'],
  export:   ['#3a0004', '#7c000e', '#cc0e28', '#ff4c5c', '#ffc0c8'],   // FlhA, FliI: the red core
  motA:     ['#3a0828', '#76124c', '#c4287c', '#ff5cb2', '#ffc2e4'],   // the stators: pink
  motB:     ['#26263a', '#4c4c6a', '#7c7ca2', '#aeaed2', '#e6e6ff'],
  imHead:   ['#082830', '#1c5864', '#3a96a6', '#7ee6f0', '#d0ffff'],   // inner membrane: pale cyan
  tail:     ['#0e1216', '#1c242a', '#323e46', '#4e5c66', '#76868f'],
  omHead:   ['#182805', '#3a5810', '#7a9c20', '#c4ee48', '#eeffae'],   // outer membrane: lime
  pg:       ['#261e00', '#56460e', '#9a862c', '#d4bc5c', '#fff09c'],   // peptidoglycan mesh
  lps:      ['#182000', '#3a4c0a', '#78881a', '#b4cc3e', '#e4ff96'],   // the sugar fringe
  proton:   ['#06465e', '#1696c6', '#4fe3ff', '#b2f8ff', '#ffffff'],
  cheY:     ['#0c3a18', '#1c742c', '#38ba4a', '#8cff8c', '#e0ffe0'],   // CheY-P: the reverse signal
  alpha:    ['#2a2440', '#544a80', '#8a7cc0', '#bfaee8', '#ece4ff'],   // ATP synthase head: alpha lavender...
  beta:     ['#0c1c46', '#1c3c88', '#3462cc', '#5f90f0', '#b6d0ff'],   // ...beta blue
  gamma:    ['#3a2400', '#7a4f00', '#c88a00', '#f5b70a', '#ffe68a'],
  cring:    ['#3a1800', '#843e00', '#d47016', '#ff9a2a', '#ffd49c'],   // its orange c-ring rotor
  stalk:    ['#062a30', '#145a62', '#2a96a2', '#3fc6d2', '#b6f6fa'],
  atp:      ['#2a1a00', '#7a4f00', '#f5b70a', '#ffd65a', '#ffffff'],
  lyso:     ['#3a1e08', '#8a4a1c', '#e08a3a', '#ffc27a', '#fff0d6'],   // lysozyme: the enzyme burst, warm peach
  lysoSite: ['#2a0a2a', '#5c1a5c', '#a84aa8', '#e08ae0', '#ffd6ff'],   // its active site, in the cleft
  eps:      ['#0e2a08', '#2a5c14', '#5aa02a', '#a6e23a', '#e6ffb0'],   // biofilm sugar (EPS): the slime trail
  capsid:   ['#2a0620', '#681446', '#b8287a', '#ff5ca8', '#ffcce6'],   // phage head: the enemy's pink
  capsidX:  ['#16040e', '#3a0c28', '#6a1c4a', '#9a3a70', '#c880a8'],   // an emptied head, after it has injected
  sheath:   ['#06262a', '#125a5a', '#249a8a', '#56d4b2', '#c0fff0'],   // the contractile tail sheath
  fibre:    ['#1c1c26', '#40404e', '#70707e', '#a8a8b8', '#e8e8f4'],   // baseplate and tail fibres
  dna:      ['#0e3c7a', '#2a6ec8', '#6aa8ff', '#b8dcff', '#ffffff'],   // the cell's own DNA: nucleoid and plasmids
  ribo:     ['#4a2a6e', '#7a52a8', '#ad8ade', '#d8c4ff', '#ffffff'],   // ribosomes, drifting in the cytoplasm
};
const NAMES = Object.keys(PARTS), PI = {}; NAMES.forEach((n, i) => { PI[n] = i; });
/** a part's index in the renderer's part buffer (View.pb) */
export const partId = (name) => PI[name];
const RAMP = NAMES.map((n) => PARTS[n].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]));
const GLOW = new Uint8Array(NAMES.length); for (const n of ['proton', 'cheY', 'atp']) GLOW[PI[n]] = 1;
// what a cutaway removes: 1 = the envelope (membranes, wall, sugar), 2 = rings (only with o.cutRings)
const CUT = new Uint8Array(NAMES.length);
for (const n of ['imHead', 'tail', 'omHead', 'pg', 'lps', 'eps']) CUT[PI[n]] = 1;
for (const n of ['ms', 'fliG', 'fliM', 'fliN', 'pring', 'lring', 'alpha', 'beta', 'cring']) CUT[PI[n]] = 2;
const SWITCH = new Uint8Array(NAMES.length); for (const n of ['fliG', 'fliM', 'fliN', 'cheY']) SWITCH[PI[n]] = 1;   // the C-ring widens when it switches
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** the part tables, for other renderers (the site's WebGL figures draw the same models with the same palette) */
export const partTables = () => ({ names: NAMES, ramps: RAMP, cut: CUT, sw: SWITCH, glow: GLOW, bayer: BAYER });

// ---- a model: flat arrays of spheres -------------------------------------------------------------------------
// spin 0: fixed. 1: turns with the rotor about the y axis. 2: turns about its own axis (cx, cz) at k x the rotor.
const F = 10;
export class Model {
  constructor() { this.a = []; this.n = 0; this.anchors = {}; this.sub = 0; }
  /** add one sphere */
  s(x, y, z, r, part, sub, spin = 0, cx = 0, cz = 0, k = 1) { this.a.push(x, y, z, r, PI[part], sub, spin, cx, cz, k); this.n++; return this; }
  /** a protein: a lumpy cluster of n spheres in an ellipsoid (rx, ry, rz) about (x, y, z) */
  blob(x, y, z, rx, ry, rz, n, ar, part, spin = 0, cx = 0, cz = 0, k = 1, seed = 1) {
    const sub = ++this.sub;
    for (let i = 0; i < n; i++) {
      const u = rnd(seed * 97 + i * 3) * 2 - 1, v = rnd(seed * 89 + i * 7 + 1) * 6.283, w = Math.cbrt(rnd(seed * 83 + i * 11 + 2)) * 0.85;
      const q = Math.sqrt(1 - u * u);
      this.s(x + rx * w * q * Math.cos(v), y + ry * w * u, z + rz * w * q * Math.sin(v), ar * (0.8 + rnd(seed * 71 + i) * 0.4), part, sub, spin, cx, cz, k);
    }
    return sub;
  }
  /** freeze into typed arrays */
  done() {
    const n = this.n, a = this.a;
    this.X = new Float32Array(n); this.Y = new Float32Array(n); this.Z = new Float32Array(n); this.R = new Float32Array(n);
    this.P = new Uint8Array(n); this.S = new Int32Array(n); this.SP = new Uint8Array(n); this.CX = new Float32Array(n); this.CZ = new Float32Array(n); this.K = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = i * F; this.X[i] = a[o]; this.Y[i] = a[o + 1]; this.Z[i] = a[o + 2]; this.R[i] = a[o + 3]; this.P[i] = a[o + 4];
      this.S[i] = a[o + 5]; this.SP[i] = a[o + 6]; this.CX[i] = a[o + 7]; this.CZ[i] = a[o + 8]; this.K[i] = a[o + 9];
    }
    this.a = null; return this;
  }
}
/** a few spheres that change every frame (protons, CheY): same layout, reused without allocating */
export class Dyn {
  constructor(cap = 256) { this.n = 0; this.X = new Float32Array(cap); this.Y = new Float32Array(cap); this.Z = new Float32Array(cap); this.R = new Float32Array(cap); this.P = new Uint8Array(cap); this.S = new Int32Array(cap); this.SP = new Uint8Array(cap); this.CX = new Float32Array(cap); this.CZ = new Float32Array(cap); this.K = new Float32Array(cap); this.cap = cap; }
  clear() { this.n = 0; return this; }
  s(x, y, z, r, part, sub, spin = 0) { if (this.n >= this.cap) return this; const i = this.n++; this.X[i] = x; this.Y[i] = y; this.Z[i] = z; this.R[i] = r; this.P[i] = PI[part]; this.S[i] = sub; this.SP[i] = spin; this.CX[i] = 0; this.CZ[i] = 0; this.K[i] = 1; return this; }
}
function rnd(n) { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }

// ---- the renderer --------------------------------------------------------------------------------------------
/** one off-screen view with its own buffers. draw() returns its canvas (transparent where there's nothing) */
export class View {
  constructor(w, h) { this.size(w, h); }
  size(w, h) {
    w = Math.max(1, w | 0); h = Math.max(1, h | 0);
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.g = this.c.getContext('2d');
    this.img = this.g.createImageData(w, h); this.zb = new Float32Array(w * h); this.ib = new Int32Array(w * h); this.sb = new Float32Array(w * h);
    this.pb = new Uint8Array(w * h); this.ub = new Int32Array(w * h);
  }
  /** camera: o = { cx, cy (screen px of the model origin), scale (px per nm), yaw, pitch, angle (rotor),
   *  cut (depth: membranes nearer than this are gone), cutRings (rings too), wedge (only cut right of this x: a quarter wedge),
   *  envDim (push the envelope back by n tones), sAngle (stators: they keep turning one way when the rotor reverses),
   *  switch (0..1: the C-ring's switch to clockwise, it widens), ao, aoT, edge, fog } */
  project(x, y, z, o, spin = 0) {
    if (spin === 1) { const c = Math.cos(o.angle), s = Math.sin(o.angle), nx = x * c + z * s; z = -x * s + z * c; x = nx; }
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
    return [o.cx + x1 * o.scale, o.cy - (y * cp + z1 * sp) * o.scale, z1 * cp - y * sp, z1];
  }
  draw(models, o) {
    const { w, h, zb, ib, sb, pb, ub } = this, D = this.img.data;
    zb.fill(1e9); ib.fill(-1);
    const cyw = Math.cos(o.yaw), syw = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), s = o.scale;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle), sAng = o.sAngle === undefined ? o.angle : o.sAngle, sw = 1 + (o.switch || 0) * 0.07;
    let dmin = 1e9, dmax = -1e9;
    const minR = o.minR || 0;                                       // tiny sprites: no sphere smaller than this many pixels
    const base = 0;
    for (let mi = 0; mi < models.length; mi++) {
      const m = models[mi]; if (!m || !m.n) continue;
      const { X, Y, Z, R, P, S, SP, CX, CZ, K } = m;
      for (let i = 0; i < m.n; i++) {
        let x = X[i], y = Y[i], z = Z[i];
        const spin = SP[i];
        if (spin === 1) { const nx = x * ca + z * sa; z = -x * sa + z * ca; x = nx; if (sw !== 1 && SWITCH[P[i]]) { x *= sw; z *= sw; } }
        else if (spin === 2) { const a = (K[i] < 0 ? sAng : o.angle) * K[i], c = Math.cos(a), sn = Math.sin(a), dx = x - CX[i], dz = z - CZ[i]; x = CX[i] + dx * c + dz * sn; z = CZ[i] - dx * sn + dz * c; }
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        const cu = CUT[P[i]];
        if (o.cut !== undefined && cu && (cu === 1 || o.cutRings) && z1 < o.cut && (o.wedge === undefined || x1 > o.wedge)) continue;   // cutaway: the front half (or a front quarter wedge) of every ring and membrane is gone
        const sx = o.cx + x1 * s, sY = o.cy - (y * cp + z1 * sp) * s, d = z1 * cp - y * sp, r = R[i], pr = Math.max(minR, r * s);
        if (sx + pr < 0 || sx - pr >= w || sY + pr < 0 || sY - pr >= h) continue;
        if (d < dmin) dmin = d; if (d > dmax) dmax = d;
        const id = base + i, part = P[i], sub = S[i] + mi * 1000000;
        if (pr < 0.75) {                                            // smaller than a pixel: one pixel
          const px = sx | 0, py = sY | 0; if (px < 0 || py < 0 || px >= w || py >= h) continue;
          const k = py * w + px; if (d < zb[k]) { zb[k] = d; ib[k] = id; sb[k] = 0.6; pb[k] = part; ub[k] = sub; }
          continue;
        }
        const inv = 1 / pr, x0 = Math.max(0, Math.floor(sx - pr)), x9 = Math.min(w - 1, Math.ceil(sx + pr)), y0 = Math.max(0, Math.floor(sY - pr)), y9 = Math.min(h - 1, Math.ceil(sY + pr));
        for (let py = y0; py <= y9; py++) {
          const dy = (py + 0.5 - sY) * inv, dy2 = dy * dy; if (dy2 > 1) continue;
          let k = py * w + x0;
          for (let px = x0; px <= x9; px++, k++) {
            const dx = (px + 0.5 - sx) * inv, q = dx * dx + dy2; if (q > 1) continue;
            const nz = Math.sqrt(1 - q), dd = d - nz * r;
            if (dd < zb[k]) { zb[k] = dd; ib[k] = id; sb[k] = -dx * 0.42 - dy * 0.5 + nz * 0.78; pb[k] = part; ub[k] = sub; }   // light from the upper left, in front
          }
        }
      }
    }
    // ---- post: outlines, ambient occlusion, ramps, dither ----
    const T = o.edge || 2.2, aoT = o.aoT || 1.6, aoR = Math.max(2, Math.round((o.ao || 2.6) * s)), fog = o.fog === undefined ? 0.35 : o.fog, span = Math.max(1, dmax - dmin);
    const outer = !!o.outer, envDim = o.envDim || 0, q7 = aoR * 0.7 | 0, OX = [aoR, -aoR, 0, 0, q7, -q7, q7, -q7], OY = [0, 0, aoR, -aoR, q7, q7, -q7, -q7];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, p4 = k * 4, id = ib[k];
      if (id < 0) { D[p4 + 3] = 0; continue; }
      const d = zb[k], part = pb[k], sub = ub[k], glow = GLOW[part];
      let edge = false, seam = false;
      for (let n = 0; n < 4; n++) {
        const nx = n === 0 ? x - 1 : n === 1 ? x + 1 : x, ny = n === 2 ? y - 1 : n === 3 ? y + 1 : y;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { if (outer) continue; edge = true; break; }
        const kk = ny * w + nx;
        if (ib[kk] < 0) { if (outer) continue; edge = true; break; }          // outer: the silhouette line goes outside (added later), not over thin parts
        if (zb[kk] > d + T) { edge = true; break; }
        if (ub[kk] !== sub && zb[kk] > d - 0.3) seam = true;
      }
      let v;
      if (glow) v = 0.78 + sb[k] * 0.3;
      else {
        let occ = 0;
        for (let n = 0; n < 8; n++) { const ax = x + OX[n], ay = y + OY[n]; if (ax < 0 || ay < 0 || ax >= w || ay >= h) continue; const kk = ay * w + ax; if (ib[kk] >= 0 && zb[kk] < d - aoT) occ++; }
        v = 0.34 + sb[k] * 0.62 - occ * 0.075 - fog * (d - dmin) / span;
      }
      let lvl = Math.floor(v * 5 + BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5);
      if (seam && !glow) lvl -= 2;
      if (envDim && CUT[part] === 1) lvl -= envDim;
      lvl = lvl < 0 ? 0 : lvl > 4 ? 4 : lvl;
      if (edge && !(glow && o.glowNoEdge)) { D[p4] = 0; D[p4 + 1] = 0; D[p4 + 2] = 0; D[p4 + 3] = 255; continue; }
      const c = RAMP[part][lvl];
      D[p4] = c[0]; D[p4 + 1] = c[1]; D[p4 + 2] = c[2]; D[p4 + 3] = 255;
    }
    this.g.putImageData(this.img, 0, 0);
    return this.c;
  }
}

// ---- builders ------------------------------------------------------------------------------------------------
/** a lipid bilayer disc (heads, tails, heads) at height y, radius R, with holes where things pass through */
function bilayer(m, y, R, head, holes, half = 2.6, step = 2.7) {
  const sub = ++m.sub, tsub = ++m.sub;
  for (let gz = -R; gz <= R; gz += step * 0.866) {
    const row = Math.round(gz / (step * 0.866));
    for (let gx = -R + ((row & 1) ? step / 2 : 0); gx <= R; gx += step) {
      const r = Math.hypot(gx, gz); if (r > R) continue;
      let hit = false; for (const [hx, hz, hr] of holes) if (Math.hypot(gx - hx, gz - hz) < hr) { hit = true; break; }
      if (hit) continue;
      const j = rnd(row * 131 + Math.round(gx * 7));
      m.s(gx + j * 0.6, y + half + j * 0.4, gz, 1.35, head, sub);
      m.s(gx - j * 0.6, y - half - j * 0.4, gz, 1.35, typeof head === 'string' && head === 'omHead' ? 'imHead' : head, sub);
      if (((row + Math.round(gx)) & 1) === 0) { m.s(gx, y + 0.9, gz, 0.95, 'tail', tsub); m.s(gx, y - 0.9, gz, 0.95, 'tail', tsub); }
    }
  }
}
/** call fn for n subunits round a ring: fn(i, cos, sin, angle) */
function ring(n, fn, phase = 0) { for (let i = 0; i < n; i++) { const a = phase + i / n * Math.PI * 2; fn(i, Math.cos(a), Math.sin(a), a); } }

/** The bacterial flagellar motor in its envelope. y = 0 is the inner membrane; +y points out of the cell.
 *  opts: { envelope (membranes, wall, sugar fringe), filament (length in nm), R (membrane radius) } */
export function flagellarMotor(opts = {}) {
  const m = new Model(), env = opts.envelope !== false, R = opts.R || 46, fil = opts.filament === undefined ? 150 : opts.filament;
  const STATORS = 11, SR = 26.5;
  // C-ring (FliG / FliM / FliN), 34 copies: a bell hanging under the membrane, the rotor's big wheel
  ring(34, (i, c, s) => {
    m.blob(c * 22.5, -16.5, s * 22.5, 1.9, 2.4, 1.9, 5, 1.55, 'fliN', 1, 0, 0, 1, 1000 + i);
    m.blob(c * 21.5, -10.5, s * 21.5, 1.8, 3.0, 1.8, 6, 1.6, 'fliM', 1, 0, 0, 1, 2000 + i);
    m.blob(c * 21.0, -4.6, s * 21.0, 1.7, 1.6, 1.7, 4, 1.45, 'fliG', 1, 0, 0, 1, 3000 + i);
    m.blob(c * 23.4, -3.8, s * 23.4, 1.1, 1.0, 1.1, 2, 1.1, 'fliG', 1, 0, 0, 1, 3500 + i);   // the torque helix: what the stators push on
  });
  // MS-ring (FliF), 34 copies, set in the inner membrane: the rotor's mounting plate
  ring(34, (i, c, s) => {
    const sub = ++m.sub;
    for (const [r, y, ar] of [[7, 1.2, 1.4], [10, 0.4, 1.5], [13, -0.4, 1.5], [16, -1.6, 1.3], [10, 3.4, 1.3]]) m.s(c * r, y, s * r, ar, 'ms', sub, 1);
  }, 0.05);
  // the rod: a driveshaft up through the periplasm, a hollow helical stack
  for (let y = 2.5, row = 0; y < 30; y += 1.6, row++) ring(5, (i, c, s) => m.s(c * 2.8, y, s * 2.8, 1.25, 'rod', 50000 + ((row >> 2) * 5 + i), 1), row * 0.62);
  // the hook: a short curved universal joint. It turns with the rotor, so it wobbles
  const hook = (t) => [Math.sin(t * Math.PI / 2) * 7, 30 + t * 22];
  for (let k = 0, row = 0; k <= 1; k += 1 / 14, row++) {
    const [hx, hy] = hook(k);
    ring(11, (i, c, s) => m.s(hx + c * 6.2, hy, s * 6.2, 1.75, 'hook', 60000 + ((row >> 1) * 11 + i), 1), row * 0.29);
  }
  // the filament (FliC): eleven protofilaments in a hollow tube, coiled into a helix. Turning it is what swims
  for (let y = 52, row = 0; y < 52 + fil; y += 2.1, row++) {
    const ramp = Math.min(1, (y - 52) / 24), ph = (y - 52) * 0.06, hx = 7 + Math.cos(ph) * 9 * ramp, hz = Math.sin(ph) * 9 * ramp;
    ring(11, (i, c, s) => m.s(hx + c * 5.6, y, hz + s * 5.6, 1.6, 'filament', 70000 + ((row >> 1) * 11 + i), 1), row * 0.31);
  }
  // fixed parts: the P ring (cell wall) and L ring (outer membrane): bushings the rod spins inside
  ring(26, (i, c, s) => { const sub = ++m.sub; for (const r of [8.5, 11]) { m.s(c * r, 13.5, s * r, 1.55, 'pring', sub); m.s(c * r, 15.8, s * r, 1.45, 'pring', sub); } });
  ring(26, (i, c, s) => { const sub = ++m.sub; for (const r of [9, 11.8]) { m.s(c * r, 23.4, s * r, 1.6, 'lring', sub); m.s(c * r, 26.2, s * r, 1.5, 'lring', sub); } }, 0.1);
  // the export gate (FlhA nonamer) and the ATPase (FliI hexamer) under it, tied to the C-ring by FliH spokes
  ring(9, (i, c, s) => m.blob(c * 6.2, -7.5, s * 6.2, 2.4, 2.2, 2.4, 6, 1.6, 'export', 0, 0, 0, 1, 4000 + i));
  ring(6, (i, c, s) => m.blob(c * 3.6, -21, s * 3.6, 2.2, 2.6, 2.2, 6, 1.5, 'export', 0, 0, 0, 1, 4100 + i));
  for (let y = -18.5; y < -10; y += 1.4) m.s(0, y, 0, 1.15, 'export', 4200);
  ring(6, (i, c, s) => { const sub = ++m.sub; for (let r = 5.5; r < 20; r += 1.6) m.s(c * r, -19 + (r - 5.5) * 0.05, s * r, 0.85, 'export', sub); }, 0.26);
  // stators: MotA5 rings that spin about a MotB2 axle anchored in the wall: eleven little engines round the rotor
  const stators = [];
  ring(STATORS, (i, c, s) => {
    const sx = c * SR, sz = s * SR; stators.push([sx, sz]);
    ring(5, (j, c2, s2) => m.blob(sx + c2 * 3.1, -1.5, sz + s2 * 3.1, 1.5, 4.2, 1.5, 6, 1.35, 'motA', 2, sx, sz, -2.6, 5000 + i * 7 + j), i * 0.9);
    const b = ++m.sub;
    for (const off of [-0.9, 0.9]) for (let y = 1; y < 13; y += 1.1) m.s(sx + off * -s + Math.sin(y * 0.8) * 0.3, y, sz + off * c, 0.75, 'motB', b);
    m.blob(sx, 13.2, sz, 2.2, 1.3, 2.2, 5, 1.25, 'motB', 0, 0, 0, 1, 5900 + i);                // its anchor in the cell wall
  }, 0.12);
  m.stators = stators;
  if (env) {
    const holes = [[0, 0, 17.5], ...stators.map(([x, z]) => [x, z, 5])];
    bilayer(m, 0, R, 'imHead', holes);                                                         // inner membrane
    const pg = ++m.sub, pg2 = ++m.sub;                                                          // the cell wall: glycan strands and peptide bridges
    for (let gz = -R; gz <= R; gz += 4.2) for (let gx = -R; gx <= R; gx += 1.5) { const r = Math.hypot(gx, gz); if (r > R || r < 12.5) continue; m.s(gx, 14.6 + Math.sin(gx * 0.5 + gz) * 0.4, gz, 0.95, 'pg', pg); }
    for (let gx = -R; gx <= R; gx += 6.3) for (let gz = -R; gz <= R; gz += 1.6) { const r = Math.hypot(gx, gz); if (r > R || r < 12.5 || (Math.round(gz / 1.6) & 3)) continue; m.s(gx, 14.6, gz, 0.8, 'pg', pg2); }
    bilayer(m, 24.8, R, 'omHead', [[0, 0, 13.5]]);                                             // outer membrane
    for (let gz = -R; gz <= R; gz += 4.6) for (let gx = -R; gx <= R; gx += 4.6) {               // the sugar fringe (LPS) on the outside
      const j = rnd(Math.round(gx * 13 + gz * 7)), x0 = gx + j * 2, z0 = gz + rnd(Math.round(gz * 5 - gx)) * 2, r = Math.hypot(x0, z0);
      if (r > R - 2 || r < 16) continue;
      const sub = ++m.sub, len = 4 + ((j * 4) | 0);
      for (let k = 0; k < len; k++) m.s(x0 + Math.sin(k * 1.3 + j * 6) * 0.8, 28.6 + k * 1.5, z0 + Math.cos(k * 1.1 + j * 5) * 0.8, 0.85, 'lps', sub);
    }
  }
  m.anchors = {
    FILAMENT: [7, 52 + Math.min(fil, 90) * 0.7, 0], HOOK: [5, 42, 0], 'L RING': [-12, 25, 0], 'P RING': [-10, 14.6, 0], ROD: [0, 20, 0],
    'MS RING': [-14, -0.5, 0], STATOR: [stators[2][0], 0, stators[2][1]], 'C RING': [-22.5, -11, 0], 'EXPORT GATE': [0, -8, 0], ATPASE: [0, -21, 0],
  };
  return m.done();
}

/** ATP synthase: protons flowing through the c-ring turn it and the gamma stalk; the stalk twists the
 *  alpha3/beta3 head, and every 120 degrees a beta site lets go of a fresh ATP */
export function atpSynthase(opts = {}) {
  const m = new Model(), env = opts.envelope !== false, R = opts.R || 26, L = opts.lift || 0;
  ring(10, (i, c, s) => { const sub = ++m.sub; for (let y = -4; y <= 4; y += 1.6) { m.s(c * 3.4, y, s * 3.4, 1.25, 'cring', sub, 1); m.s(c * 5.6, y, s * 5.6, 1.35, 'cring', sub, 1); } });
  m.blob(8.8, -0.5, 0, 2.4, 4.4, 3.2, 14, 1.4, 'stalk', 0, 0, 0, 1, 77);                            // subunit a: where protons enter
  for (let y = 4; y < 26 + L; y += 1.2) m.s(Math.sin(y * 0.4) * 0.9, y, Math.cos(y * 0.4) * 0.9, 1.35, 'gamma', 88, 1);   // gamma: the crankshaft
  m.blob(0, 6.5, 0, 3, 1.8, 3, 8, 1.3, 'gamma', 1, 0, 0, 1, 89);                                  // epsilon, on its foot
  ring(6, (i, c, s) => m.blob(c * 6.2, 24 + L, s * 6.2, 3.6, 6, 3.6, 22, 1.75, i & 1 ? 'beta' : 'alpha', 0, 0, 0, 1, 300 + i), 0.3);
  m.blob(0, 32 + L, 0, 3.2, 1.8, 3.2, 8, 1.4, 'stalk', 0, 0, 0, 1, 99);                               // delta cap
  const b = ++m.sub;
  for (let y = 2; y < 31 + L; y += 1.1) { const x = 9.6 - Math.max(0, y - 24 - L) * 0.9; m.s(x, y, 0.8, 0.8, 'stalk', b); m.s(x, y, -0.8, 0.8, 'stalk', b); }   // the peripheral stalk: the stator that holds the head still
  if (env) bilayer(m, 0, R, 'imHead', [[0, 0, 6.8], [8.8, 0, 3.6]]);
  m.head = 24 + L;
  m.anchors = { 'F1 HEAD': [-7, 26 + L, 0], 'GAMMA STALK': [0, 12, 0], 'C-RING ROTOR': [-5, 0, 0], 'SUBUNIT A': [9, -3, 0], 'SIDE STALK': [9.5, 18, 0] };
  return m.done();
}

/** a stator close up: one MotA5 ring spinning on its MotB2 axle, meshing like a gear with the C-ring's teeth below */
export function statorGear(opts = {}) {
  const m = new Model(), RC = 30, bare = !!opts.bare;                                                                    // the C-ring's centre is 30 nm behind us
  ring(5, (j, c, s) => {
    const sub = ++m.sub;
    for (let h = 0; h < 4; h++) {                                                                  // each MotA: a bundle of four helices
      const a = j / 5 * 6.283 + h * 0.5, r = 3.2 + (h & 1) * 1.6;
      for (let y = -6; y <= 5; y += 1.05) m.s(Math.cos(a) * r + Math.sin(y + h) * 0.25, y, Math.sin(a) * r, 0.95, 'motA', sub, 2, 0, 0, -4);
    }
  });
  const b = ++m.sub;
  for (const off of [-0.8, 0.8]) for (let y = -4; y < (bare ? 6 : 18); y += 0.9) m.s(off, y, Math.sin(y * 0.5) * 0.3, 0.7, 'motB', b);
  if (!bare) m.blob(0, 19, 0, 3.2, 1.8, 3.2, 10, 1.2, 'motB', 0, 0, 0, 1, 5);                      // its anchor in the cell wall
  if (!bare) for (let a = -0.62; a <= 0.62; a += 0.062) {                                                       // a sweep of C-ring under it: FliG teeth, FliM below
    const cz = RC - 3, x = Math.sin(a) * RC, z = cz - Math.cos(a) * RC, i = Math.round(a * 100);
    m.blob(x, -8.6, z, 1.5, 1.2, 1.5, 4, 1.1, 'fliG', 2, 0, cz, 0.6, 9000 + i);
    m.blob(x * 1.03, -8.2, z - 1.8, 0.9, 0.8, 0.9, 2, 0.9, 'fliG', 2, 0, cz, 0.6, 9200 + i);       // the tooth: FliG's torque helix
    m.blob(x, -13, z + 0.4, 1.5, 2.6, 1.5, 5, 1.2, 'fliM', 2, 0, cz, 0.6, 9100 + i);
  }
  if (!bare) bilayer(m, 0, 15, 'imHead', [[0, 0, 7]], 2.6, 2.3);
  m.anchors = { MOTA: [-5, 4, 0], MOTB: [0, 13, 0], 'FLIG TEETH': [-8, -8.4, 1], MEMBRANE: [12, 2.6, 0] };
  return m.done();
}

/** one C-ring subunit, FliG on FliM on FliN: the in-game ring weapons are made of these */
export function cRingUnit() {
  const m = new Model(), sp = (x, y, r, part, sub) => m.s(x, y, 0, r, part, sub, 1);       // spin 1: bake() turns it to face any way
  sp(0, -6, 2.5, 'fliN', 1); sp(0.4, -3.2, 2.1, 'fliN', 1);
  sp(0, -0.2, 2.6, 'fliM', 2); sp(-0.3, 2.6, 2.2, 'fliM', 2);
  sp(0, 5.6, 2.3, 'fliG', 3); sp(2.4, 6.6, 1.5, 'fliG', 4);                                 // FliG, and its torque helix: the tooth
  return m.done();
}

/** lysozyme: two lobes either side of a deep cleft where the sugar chain it cuts lies. About 4.5 nm */
export function lysozyme() {
  const m = new Model();
  m.blob(-1.1, 0.2, 0, 1.6, 1.9, 1.6, 9, 1.0, 'lyso', 1, 0, 0, 1, 11);          // alpha domain
  m.blob(1.3, -0.3, 0.2, 1.3, 1.6, 1.4, 7, 0.95, 'lyso', 1, 0, 0, 1, 12);       // beta domain
  m.blob(0.1, 0.4, -1.2, 0.5, 0.7, 0.4, 3, 0.55, 'lysoSite', 1, 0, 0, 1, 13);   // the active site, glimpsed in the cleft
  return m.done();
}
/** a strand of biofilm sugar: a branching chain of glucose rings, about 9 nm long */
export function epsStrand(seed = 1) {
  const m = new Model(), sub = ++m.sub;
  let x = -4.5, y = 0, z = 0;
  for (let i = 0; i < 9; i++) {
    m.s(x, y, z, 0.75, 'eps', sub + (i & 1), 1);
    if (rnd(seed * 31 + i) < 0.3) m.s(x + 0.3, y + 1.2, z + 0.4, 0.6, 'eps', sub + 2, 1);   // a side branch
    x += 1.05; y += (rnd(seed * 17 + i) - 0.5) * 1.1; z += (rnd(seed * 13 + i) - 0.5) * 1.1;
  }
  return m.done();
}
/** a single glowing particle (a proton: in water, really H3O+) */
export function particle(part = 'proton', r = 1) { return new Model().s(0, 0, 0, r, part, 1).done(); }

/** The player: a rod-shaped bacterium swimming head-first (+y), its motor laid open at the rear pole like the title's
 *  cutaway, so every turning part shows. Out from the body, in order: C ring (FliN red, FliM orange, FliG blue),
 *  the stators (pink MotA spinning on grey MotB posts) round the MS ring, the inner membrane, the wall and P ring,
 *  the outer membrane and L ring, the hook, the filament. Each tier the motor grows and gains parts:
 *    0 prototype: a bare 8-part rotor in one membrane, a pale stub of a flagellum
 *    1 a real motor: 12-part C ring with FliG, MS ring, 4 stators, both membranes, a gold filament
 *    2 14-part C ring, 6 stators, export gate and ATPase on spokes, the wall and P ring, two flagella in a bundle
 *    3 16-part C ring, 8 stators, L ring and sugar fringe, three flagella, two lateral motors on the flanks
 *    4 MEGAMOTOR: a double 18-part C ring, 11 stators wider than the cell, four flagella, four lateral motors
 *  Protons for the stators come in as a Dyn (cellProtons), so they can fall through, frame by frame. */
export const CELL = { R: 6.5, H: 3.4 };
export function bacterium(tier = 0) {
  const m = new Model(), { R, H } = CELL, step = 1.85;
  const g = [0.6, 0.74, 0.85, 0.94, 1][tier], q = (v) => v * g, rr = (v) => v * Math.max(0.82, g);
  const top = -H - R * 0.45;                                               // where the body is opened, onto the motor
  const at = (d) => top - 1.0 - d * g * 1.35;                                           // d: depth out of the cell, tier-4 units
  // the envelope, layer by layer: each tier wraps the cell in one more. Inner membrane, then the peptidoglycan wall,
  // the outer membrane, its sugar fringe, and finally a capsule. The bake cuts the near half away, so the layers show
  // as nested rims round a window onto the cytoplasm. Open at the rear, round the motor
  const shell = (rad, part, sr, st, keep = 1, seed = 1) => {
    const sub = ++m.sub;
    for (let y = -H - rad + 0.5, row = 0; y <= H + rad - 0.4; y += st * 0.82, row++) {
      if (y < top + 0.4) continue;
      const dy = y > H ? y - H : y < -H ? y + H : 0, r = Math.sqrt(Math.max(0, rad * rad - dy * dy));
      const n = Math.max(3, Math.round(6.283 * r / st));
      for (let i = 0; i < n; i++) {
        if (keep < 1 && rnd(seed * 131 + row * 53 + i * 7) > keep) continue;
        const a = (i + (row & 1) * 0.5) / n * 6.283;
        m.s(Math.cos(a) * r, y, Math.sin(a) * r, sr, part, sub);
      }
    }
    m.s(0, H + rad - 0.2, 0, sr * 1.1, part, sub);
  };
  shell(R - 1.7, 'imHead', 0.75, 1.15);                                          // inner membrane: always
  if (tier >= 1) shell(R - 0.85, 'pg', 0.6, 1.3, 0.8, 3);                        // the wall: a mesh, with gaps
  if (tier >= 2) shell(R, 'omHead', 0.8, 1.3);                                   // outer membrane: the green barrier
  if (tier >= 3) shell(R + 0.95, 'lps', 0.5, 1.4, 0.45, 7);                      // its sugar fringe
  if (tier >= 4) shell(R + 1.9, 'eps', 0.55, 1.6, 0.35, 11);                     // a capsule round it all
  // inside: the nucleoid, a supercoiled loop of DNA turning slowly with the motor
  const ir = R - 2.6;
  for (let t = 0; t < 6.283; t += 0.045) {
    const lx = Math.cos(t) * ir * 0.62, ly = 0.6 + Math.sin(t) * (H + ir * 0.55), c9 = Math.cos(9 * t), s9 = Math.sin(9 * t);
    m.s(lx + c9 * 0.75 * Math.cos(t), ly + c9 * 0.75 * Math.sin(t), s9 * 0.9, 0.55, 'dna', 1200 + ((t * 3) | 0), 1);
  }
  // ribosomes: little two-part blobs, each circling its own patch of cytoplasm, more of them as the cell grows
  const nr = [7, 9, 12, 14, 16][tier];
  for (let i = 0; i < nr; i++) {
    const a = rnd(i * 41 + 5) * 6.283, rr2 = (0.55 + rnd(i * 13 + 2) * 0.4) * ir, y = -H + 0.8 + rnd(i * 29 + 9) * (H * 2 + ir * 0.8);
    const x = Math.cos(a) * rr2, z = Math.sin(a) * rr2, cx = x * 0.8, cz = z * 0.8, k = (i & 1 ? 1 : -1) * (1 + (i % 3 === 0));
    m.s(x, y, z, 0.8, 'ribo', 1300 + i, 2, cx, cz, k); m.s(x + 0.55, y + 0.6, z, 0.6, 'ribo', 1300 + i, 2, cx, cz, k);
  }
  if (tier >= 2) for (let j = 0; j < tier - 1; j++) {                            // plasmids: small rings of DNA, spinning
    const px = (j & 1 ? 1 : -1) * ir * 0.45, py = H - 0.4 - j * 1.6;
    ring(9, (i, c, s2) => m.s(px + c * 0.9, py + s2 * 0.9, 0, 0.42, 'dna', 1400 + j, 2, px, 0, 2));
  }
  if (tier >= 3) for (let j = 0; j < 2 + tier - 3; j++)                         // ATP-rich granules, glowing
    m.s((j & 1 ? -1 : 1) * ir * 0.3, -H + 1.2 + j * 2.1, 0.6, 0.55, 'atp', 1450 + j, 1);
  // C ring: the rotor's big wheel, each subunit a stack FliN / FliM / FliG with the torque helix sticking out
  const N = [8, 12, 14, 16, 18][tier], cr = q(6);
  ring(N, (i, c, s) => {
    m.s(c * cr * 0.96, at(0.6), s * cr * 0.96, rr(1.05), 'fliN', 300 + i, 1);
    m.s(c * cr, at(1.9), s * cr, rr(1.1), 'fliM', 300 + i, 1);
    if (tier >= 1) { m.s(c * cr * 0.95, at(3.1), s * cr * 0.95, rr(0.95), 'fliG', 300 + i, 1); m.s(c * (cr + rr(0.8)), at(3.3), s * (cr + rr(0.8)), rr(0.6), 'fliG', 300 + i, 1); }
  });
  if (tier >= 4) ring(N, (i, c, s) => {                                        // the MEGAMOTOR's second, outer C ring
    m.s(c * (cr + 1.5), at(1.0), s * (cr + 1.5), 0.85, 'fliN', 340 + i, 1); m.s(c * (cr + 1.5), at(2.1), s * (cr + 1.5), 0.85, 'fliM', 340 + i, 1);
  }, 0.5 / N * 6.283);
  // the export gate and the FliI ATPase hanging inside the C ring on FliH spokes (static, like the real one)
  if (tier >= 2) {
    ring(6, (i, c, s) => m.s(c * q(1.1), at(0.5), s * q(1.1), rr(0.75), 'export', 380));
    ring(5, (i, c, s) => m.s(c * q(1.4), at(2.4), s * q(1.4), rr(0.8), 'export', 381));
    ring(6, (i, c, s) => { for (let r = q(1.6); r < cr - 0.6; r += 0.7) m.s(c * r, at(0.7), s * r, 0.34, 'export', 382 + i); }, 0.3);
  }
  // MS ring in the inner membrane: the rotor's mounting plate
  if (tier >= 1) ring(Math.round(N * 0.8), (i, c, s) => { m.s(c * q(3.4), at(4.1), s * q(3.4), rr(0.8), 'ms', 390 + i, 1); m.s(c * q(2.2), at(4.6), s * q(2.2), rr(0.7), 'ms', 390 + i, 1); });
  // a membrane collar: a disc of heads, with holes for the rod and the stators
  const holes = [];
  const collar = (d, rad, part, hole, under = null) => {
    const sub = ++m.sub, st = 1.5;
    for (let gz = -rad; gz <= rad; gz += st * 0.87) for (let gx = -rad + ((Math.round(gz / st) & 1) ? st / 2 : 0); gx <= rad; gx += st) {
      const r = Math.hypot(gx, gz); if (r > rad || r < hole) continue;
      if (holes.some(([hx, hz]) => Math.hypot(gx - hx, gz - hz) < 1.1)) continue;
      m.s(gx, at(d), gz, 0.95, part, sub);
      if (under) m.s(gx, at(d) + 0.85, gz, 0.95, under, sub);
    }
  };
  // stators: MotA rings spinning on MotB posts anchored up in the wall. Protons fall through them; they turn the rotor
  const ns = [0, 4, 6, 8, 11][tier], sr = cr + (tier >= 4 ? 2.6 : rr(1.7));
  m.stators = [];
  ring(ns, (i, c, s) => {
    const sx = c * sr, sz = s * sr; m.stators.push([sx, sz]); holes.push([sx, sz]);
    for (let j = 0; j < 3; j++) { const a = j * 2.094; m.s(sx + Math.cos(a) * 0.7, at(3.6), sz + Math.sin(a) * 0.7, 0.72, 'motA', 500 + i, 2, sx, sz, -3); }
    for (let d = 4.5; d < (tier >= 2 ? 7.2 : 5.6); d += 0.7) m.s(sx, at(d), sz, 0.42, 'motB', 600 + i);
  }, 0.2);
  const rad = Math.max(cr + 1.2, sr + 1.2);
  collar(4.8, rad, 'imHead', rad - 2.4, 'tail');                                                  // inner membrane
  if (tier >= 2) { collar(7.2, rad - 0.4, 'pg', rad - 2.2); ring(12, (i, c, s) => m.s(c * q(1.75), at(7.2), s * q(1.75), rr(0.7), 'pring', 860 + i)); }
  if (tier >= 1) collar(9.4, rad - 0.2, 'omHead', rad - 2.6, 'imHead');                           // outer membrane
  if (tier >= 3) {
    ring(12, (i, c, s) => m.s(c * q(1.85), at(9.4), s * q(1.85), rr(0.75), 'lring', 870 + i));
    for (let k = 0; k < 14; k++) {                                                               // the sugar fringe, hanging off the outer membrane
      const a = k * 2.4, r = 3 + rnd(k * 9) * (rad - 3.5), sub = ++m.sub;
      for (let j = 0; j < 3; j++) m.s(Math.cos(a) * r, at(9.4) - 0.9 - j * 0.75, Math.sin(a) * r, 0.55, 'lps', sub);
    }
  }
  // the rod: a driveshaft from the C ring out through the membranes, and the hook on the end
  const out = tier >= 1 ? 9.4 : 4.8;
  for (let d = 2.6, k = 0; d < out + 0.8; d += 0.65, k++) ring(4, (i, c, s) => m.s(c * 0.6, at(d), s * 0.6, 0.48, 'rod', 395 + k, 1), k * 0.6);
  const hookLen = tier ? 3.2 : 1.8, y0 = at(out) - 1.2;
  for (let k = 0; k < hookLen; k += 0.65) ring(5, (i, c, s) => m.s(c * 0.9 + k * 0.25, y0 - k, s * 0.9, 0.75, 'hook', 800 + ((k * 3) | 0) * 5 + i, 1), k);
  // the polar flagella, a bundle turning together
  const nf = [1, 1, 2, 3, 4][tier], len = [10, 15, 19, 23, 27][tier];   // short: the cell is the star, not the tail
  const fr = [0.9, 1.05, 1.1, 1.15, 1.2][tier];
  const A = [1.4, 2.1, 2.5, 2.8, 3.1][tier], part = tier ? 'filament' : 'hook', yh = y0 - hookLen, hx = hookLen * 0.25;
  for (let f = 0; f < nf; f++) {
    const th = f / nf * 6.283, b = nf > 1 ? 0.9 : 0;
    for (let sd = 0; sd < len; sd += 0.75) {
      const amp = A * Math.min(1, sd / 6), ph = sd * 0.45 + th;
      m.s(hx * Math.max(0, 1 - sd / 6) + b * Math.cos(th) + amp * Math.cos(ph), yh - sd, b * Math.sin(th) + amp * Math.sin(ph), fr * (sd > len - 3 ? 0.8 : 1), part, 900 + f * 100 + ((sd / 3) | 0), 1);
    }
  }
  // lateral motors on the flanks (tier 3+): little open motors, C ring and stators turning, each with its own flagellum
  const lats = tier >= 4 ? [[-1, 3.2], [1, 3.2], [-1, -2.6], [1, -2.6]] : tier >= 3 ? [[-1, 0.4], [1, 0.4]] : [];
  lats.forEach(([sd, ly], li) => {
    const cx = sd * (R + 0.9), cz = -0.6, b = 1000 + li * 20;
    ring(8, (i, c, s) => m.s(cx + c * 1.4, ly, cz + s * 1.4, 0.62, i & 1 ? 'fliM' : 'fliN', b + i, 2, cx, cz, 1), li);
    ring(6, (i, c, s) => m.s(cx + c * 1.0, ly - 0.8, cz + s * 1.0, 0.5, 'fliG', b + i, 2, cx, cz, 1), li + 0.3);
    ring(4, (i, c, s) => m.s(cx + c * 2.2, ly - 0.5, cz + s * 2.2, 0.55, 'motA', b + 10 + i, 2, cx, cz, -3), li + 0.4);
    for (let t = 0; t < 16; t += 0.7) {
      const amp = 1.2 * Math.min(1, t / 4), ph = t * 0.55, x = cx + sd * t * 0.28 + amp * Math.cos(ph), z = cz + amp * Math.sin(ph);
      m.s(x, ly - 1.6 - t * 0.85, z, 0.6, 'filament', 1100 + li * 10 + ((t / 3) | 0), 2, cx, cz, 1);
    }
  });
  m.yb = at(3.6);
  m.extent = { front: H + R + 2.6, back: -yh + len + A, side: Math.max(R + (lats.length ? 6.5 : 2.6), rad + 1) };
  return m.done();
}
/** protons falling through a cell's stators, out of the wall and down the channel into the cell. u: 0..1 through the loop */
export function cellProtons(d, model, u) {
  const st = model.stators || [];
  for (let i = 0; i < st.length; i++) for (let j = 0; j < 2; j++) {
    const ph = ((u * 3 + j / 2 + i * 0.37) % 1 + 1) % 1, [sx, sz] = st[i];
    d.s(sx * 1.08, model.yb - 3.4 + ph * 4.2, sz * 1.08, ph > 0.85 ? 0.35 : 0.5, 'proton', 860000 + i * 2 + j);
  }
  return d;
}

/** A T4-like bacteriophage, the reel's lunar lander: a faceted head full of DNA on a contractile tail, standing on
 *  six jointed legs. y = 0 is the baseplate; +y is up the tail to the head.
 *  c: sheath contraction 0..1 (the head sinks, the inner tube punches out below). legs: 0 dangling, 1 planted.
 *  empty: the head after injecting */
export function phage(c = 0, legs = 0, empty = false) {
  const m = new Model(), L = 11, sh = L * (1 - 0.55 * c), poke = L - sh;
  // sheath: 12 rings of 6, twisting; contracted it is short and fat
  const rs = 1.9 + 0.9 * c;
  for (let k = 0; k < 12; k++) ring(6, (i, cs, sn) => m.s(cs * rs, 0.9 + (k + 0.5) * sh / 12, sn * rs, 0.95 + 0.25 * c, 'sheath', 100 + (k >> 1), 1), k * (0.45 + 0.4 * c));
  for (let y = -poke; y < 0.9 + sh; y += 0.9) m.s(0, y, 0, 0.75, 'rod', 90, 1);                          // the inner tube
  // collar and the head: an elongated icosahedron, shaded facet by facet
  const top = 0.9 + sh;
  ring(6, (i, cs, sn) => m.s(cs * 2.2, top + 0.5, sn * 2.2, 0.8, 'fibre', 95, 1));
  const hy = top + 1.6 + 6.8, t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const n = Math.hypot(...v); return v.map((q) => q / n); });
  const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const seen = new Set(), N = 4, part = empty ? 'capsidX' : 'capsid';
  FACES.forEach((f, fi) => {
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N - a; b++) {
      const w = [a / N, b / N, (N - a - b) / N];
      let x = 0, y = 0, z = 0; for (let q = 0; q < 3; q++) { x += V[f[q]][0] * w[q]; y += V[f[q]][1] * w[q]; z += V[f[q]][2] * w[q]; }
      const n = Math.hypot(x, y, z), key = Math.round(x / n * 50) + ',' + Math.round(y / n * 50) + ',' + Math.round(z / n * 50);
      if (seen.has(key)) continue; seen.add(key);
      const vert = w.some((q) => q === 1);                                                               // the 12 corners: pentons, a shade darker
      m.s(x / n * 4.6, hy + y / n * 6.6, z / n * 4.6, vert ? 1.25 : 1.1, part, vert ? 200 : 210 + fi, 1);
    }
  });
  // baseplate
  ring(6, (i, cs, sn) => m.blob(cs * 2.8, 0.1, sn * 2.8, 1.1, 0.6, 1.1, 3, 0.85, 'fibre', 1, 0, 0, 1, 300 + i));
  // six long tail fibres: hip, knee, foot. Dangling they hang loose; planted, the knees rise and the feet grip
  ring(6, (i, cs, sn) => {
    const hip = [cs * 3.2, 0.2, sn * 3.2];
    const kOut = 2.2 + 3.6 * legs, kUp = -5.2 + 7.6 * legs, sway = (1 - legs) * Math.sin(i * 2.1) * 1.2;
    const knee = [cs * (3.2 + kOut) + sway * -sn, 0.2 + kUp, sn * (3.2 + kOut) + sway * cs];
    const fOut = 6.6 + 2.4 * legs, foot = [cs * fOut, -6 - (1 - legs) * 3.5, sn * fOut];
    const seg = (A, B, n) => { for (let k = 0; k <= n; k++) { const u = k / n; m.s(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u, 0.5, 'fibre', 400 + i, 1); } };
    seg(hip, knee, 8); seg(knee, foot, 9); m.s(...knee, 0.75, 'fibre', 400 + i, 1);
    if (legs > 0.6) m.s(cs * 2.2, -1.6, sn * 2.2, 0.6, 'fibre', 450 + i, 1);                                  // short fibres: the anchors
  }, 0.3);
  m.top = hy + 6.8;
  return m.done();
}

// ---- animated extras ------------------------------------------------------------------------------------------
/** protons pouring down through each stator's channel (they are what drives it) */
export function motorProtons(d, model, t, rate = 1) {
  for (let i = 0; i < model.stators.length; i++) {
    const [sx, sz] = model.stators[i];
    for (let j = 0; j < 3; j++) {
      const ph = ((t * 0.55 * rate + j / 3 + i * 0.37) % 1 + 1) % 1, y = 13 - ph * 26, sw = Math.sin(ph * 12 + i) * 0.9;
      d.s(sx + sw, y, sz - sw, ph > 0.85 ? 1.1 : 1.45, 'proton', 800000 + i * 3 + j);
    }
  }
  return d;
}
/** CheY-P docking on the C-ring: amount 0..1. When enough are on, the motor flips */
export function motorCheY(d, amount) {
  for (let i = 0; i < 34; i++) {
    if (rnd(i * 37 + 5) > amount) continue;
    const a = i / 34 * 6.283 + 0.09;
    d.s(Math.cos(a) * 25, -11, Math.sin(a) * 25, 1.5, 'cheY', 810000 + i, 1);
  }
  return d;
}
export function synthaseProtons(d, t, rate = 1, head = 24) {
  for (let j = 0; j < 5; j++) {
    const ph = ((t * 0.6 * rate + j / 5) % 1 + 1) % 1, y = -12 + ph * 16;
    d.s(8.8 + Math.sin(ph * 9 + j) * 1.2, y, 3.6 - ph * 2, 1, 'proton', 820000 + j);
  }
  for (let j = 0; j < 3; j++) {                                                                      // fresh ATP leaving the head
    const ph = ((t * 0.18 * rate + j / 3) % 1 + 1) % 1, a = j * 2.094 + 0.6, r = 9 + ph * 16;
    if (ph > 0.05) d.s(Math.cos(a) * r, head + ph * 4, Math.sin(a) * r, 1.3 - ph * 0.4, 'atp', 830000 + j);
  }
  return d;
}
export function gearProtons(d, t, rate = 1) {
  for (let j = 0; j < 6; j++) {
    const ph = ((t * 0.7 * rate + j / 6) % 1 + 1) % 1, a = j * 1.2;
    d.s(Math.cos(a) * 1.6, 9 - ph * 20, Math.sin(a) * 1.6 + 1.5, 0.9, 'proton', 840000 + j);
  }
  return d;
}

// ---- sprite atlases for the game -----------------------------------------------------------------------------
/** pre-render n frames of a model turning (angles over one full repeat) into canvases. Used for small sprites. */
export function bake(model, w, h, o, n, repeat = Math.PI * 2, extra = null) {
  const v = new View(w, h), out = [];
  for (let f = 0; f < n; f++) {
    const dyn = extra ? extra(f / n) : null;
    const c = v.draw(dyn ? [model, dyn] : [model], { ...o, angle: f / n * repeat });
    const copy = document.createElement('canvas'); copy.width = w; copy.height = h; copy.getContext('2d').drawImage(c, 0, 0);
    out.push(copy);
  }
  return out;
}
export const MOL_COLORS = { gold: COLORS.GINGER };
