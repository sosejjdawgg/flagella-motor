// Canvas, pixel font, sprites. Everything is hard-edged: no arcs, no fillText.
import { VIEW, COLORS, FLAVOUR } from './config.js';
const FLAVOUR_SIGNS = FLAVOUR.BANK_SIGNS;

const { BG, FG, GINGER, ENEMY, VAPE, CASH, TEA } = COLORS;
export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d', { alpha: false });
export const view = { W: VIEW.W, H: VIEW.H_MIN, S: 1, seaZoom: 0.68 };

export function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const h = Math.max(VIEW.H_MIN, Math.min(VIEW.H_MAX, Math.round(VIEW.W * vh / vw)));
  const s = Math.min(vw / VIEW.W, vh / h);
  // draw at the screen's real resolution (a whole multiple of the 360-wide game), so a zoomed-out
  // world can still land every game pixel on whole device pixels
  const S = Math.max(1, Math.min(4, Math.round(s * (window.devicePixelRatio || 1))));
  if (canvas.width !== VIEW.W * S || canvas.height !== h * S) { canvas.width = VIEW.W * S; canvas.height = h * S; }
  view.H = h; view.S = S;
  view.seaZoom = S >= 3 ? Math.round(S * 0.68) / S : 0.68;      // 2/3 on a 3x screen, 3/4 on 4x: crisp
  ctx.setTransform(S, 0, 0, S, 0, 0);
  canvas.style.width = Math.floor(VIEW.W * s) + 'px';
  canvas.style.height = Math.floor(h * s) + 'px';
  ctx.imageSmoothingEnabled = false;
}

function mk(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  return [c, g];
}

export function rect(x, y, w, h, c = FG) { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); }
export function box(x, y, w, h, c = FG, t = 1) {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c); rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}

// ---- 3x5 pixel font ---------------------------------------------------------
const GL = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101111101111', 9: '111101111001110',
  '+': '000010111010000', '-': '000000111000000', '.': '000000000000010', ',': '000000000010100',
  '!': '010010010000010', '?': '110001010000010', ':': '000010000010000', "'": '010010000000000',
  '/': '001001010100100', '%': '101001010100101', '£': '011010111010111', '>': '100010001010100',
  '<': '001010100010001', '(': '010100100100010', ')': '010001001001010', '*': '000101010101000',
  '=': '000111000111000', '#': '101111101111101',
  'µ': '101101101111100', 'Μ': '101101101111100',   // micro sign (and its upper-case form: text() upper-cases)
};
const CH = Object.keys(GL);
const IDX = {}; CH.forEach((c, i) => IDX[c] = i);
const atlases = {};
function atlas(color) {
  if (atlases[color]) return atlases[color];
  const [c, g] = mk(CH.length * 4, 5);
  g.fillStyle = color;
  CH.forEach((ch, i) => { for (let p = 0; p < 15; p++) if (GL[ch][p] === '1') g.fillRect(i * 4 + p % 3, (p / 3) | 0, 1, 1); });
  return atlases[color] = c;
}
export function textW(str, s = 1) { return String(str).length * 4 * s - s; }
/** align: 0 left, 0.5 centre, 1 right */
export function text(str, x, y, s = 1, color = FG, align = 0, g = ctx) {
  str = String(str).toUpperCase();
  x = Math.round(x - textW(str, s) * align); y = Math.round(y);
  const at = atlas(color);
  for (let i = 0; i < str.length; i++) {
    const k = IDX[str[i]];
    if (k !== undefined) g.drawImage(at, k * 4, 0, 3, 5, x + i * 4 * s, y, 3 * s, 5 * s);
  }
}
/** text with a black outline so it reads over anything */
export function textO(str, x, y, s = 1, color = FG, align = 0) {
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) text(str, x + dx, y + dy, s, BG, align);
  text(str, x, y, s, color, align);
}
export function wrap(str, maxChars) {
  const out = []; let line = '';
  for (const w of str.split(' ')) {
    if (line && (line + ' ' + w).length > maxChars) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
  }
  if (line) out.push(line);
  return out;
}

// ---- sprite building --------------------------------------------------------
/** add a 1px black outline around every opaque pixel */
function outlined(src, col = BG, thin = false) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = mk(w + 2, h + 2);
  if (col === BG && !thin) {                       // chunky black backing behind every pixel
    g.fillStyle = col;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) g.fillRect(x, y, 3, 3);
    g.drawImage(src, 1, 1);
    return c;
  }
  // coloured outline: a thin stroke on the OUTSIDE of the silhouette only. Holes inside the shape go black,
  // so eyes, gaps and other details stay readable.
  const W2 = w + 2, H2 = h + 2, solid = new Uint8Array(W2 * H2), outside = new Uint8Array(W2 * H2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) solid[(y + 1) * W2 + x + 1] = 1;
  const stack = [0]; outside[0] = 1;
  while (stack.length) {
    const i = stack.pop(), x = i % W2, y = (i / W2) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W2 || ny >= H2) continue;
      const j = ny * W2 + nx; if (!solid[j] && !outside[j]) { outside[j] = 1; stack.push(j); }
    }
  }
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const i = y * W2 + x; if (solid[i]) continue;
    if (!outside[i]) { g.fillStyle = BG; g.fillRect(x, y, 1, 1); continue; }
    if ((x > 0 && solid[i - 1]) || (x < W2 - 1 && solid[i + 1]) || (y > 0 && solid[i - W2]) || (y < H2 - 1 && solid[i + W2])) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  g.drawImage(src, 1, 1);
  return c;
}
/** a black silhouette of a sprite, grown by `grow` px: drawn underneath so it reads over white fog */
function halo(src, grow) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = mk(w + grow * 2, h + grow * 2); g.fillStyle = BG;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) {
    g.fillRect(x, y + grow, 1 + grow * 2, 1); g.fillRect(x + grow, y, 1, 1 + grow * 2);
  }
  return c;
}
function doubled(src) { const [c, g] = mk(src.width * 2, src.height * 2); g.drawImage(src, 0, 0, c.width, c.height); return c; }
/** '#' white, 'o' flagellin gold, 'x' black, 'g' sugar lime, 'b' chaperone violet, 'c' phage teal, 'p' tau magenta,
 *  'u' vesicle blue, 'a' amyloid amber, 'v' proton cyan, 'r' red, anything else transparent */
const ART = { o: GINGER, x: BG, g: CASH, b: TEA, r: '#c8102e', c: '#3fb6c8', p: '#ff3fb4', u: '#5b6cff', a: '#ff8a2a', v: VAPE };
function art(rows, outline = true) {
  const [c, g] = mk(Math.max(...rows.map(r => r.length)), rows.length);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) {
    const ch = r[x]; if (ch === '.' || ch === ' ') continue;
    g.fillStyle = ART[ch] || FG; g.fillRect(x, y, 1, 1);
  } });
  return outline ? outlined(c, outline === true ? BG : outline) : c;
}
function hash(n) { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
export { hash };

/** the player: a rod-shaped bacterium seen from above, front up. Double membrane (white outside, gold inside), a dark
 *  crowded cytoplasm with ribosomes and a gold nucleoid, a magenta eyespot at the front, and at the back the motor:
 *  a gold rotor with pink stators, spinning a helical gold flagellum. frame 0/1 = the helix half a turn apart */
function makeCell(frame) {
  const [c, g] = mk(25, 40), cx = 12, top = 1, bot = 27, R = 7;
  const hw = (y) => { if (y < top || y > bot) return -1; const d = y < top + R ? top + R - y : y > bot - R ? y - (bot - R) : 0; return Math.round(Math.sqrt(Math.max(0, R * R - d * d))); };
  const shape = (k, col) => {                                  // the capsule, shrunk by k pixels
    g.fillStyle = col;
    for (let y = top + k; y <= bot - k; y++) { let w = 99; for (let d = -k; d <= k; d++) w = Math.min(w, hw(y + d)); w -= k; if (w >= 0) g.fillRect(cx - w, y, w * 2 + 1, 1); }
  };
  shape(0, FG); shape(1, GINGER); shape(2, BG);
  const P = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  for (let t = 0; t < 22; t++) { const a = t / 22 * 6.283; P(cx + Math.round(Math.sin(a * 2) * 3), 13 + Math.round(Math.cos(a) * 4), GINGER); }   // the nucleoid: a looped DNA tangle
  for (const [x, y] of [[-4, 7], [3, 9], [-3, 20], [4, 18], [0, 23], [-4, 13], [4, 13]]) P(cx + x, y, VAPE);                       // ribosomes
  P(cx + 1, top + 3, '#ff3fd0', 2, 2);                                                                                    // the eyespot
  P(cx - 3, bot - 1, GINGER, 7, 2); P(cx - 4, bot - 1, '#ff3fb4'); P(cx + 4, bot - 1, '#ff3fb4'); P(cx - 2, bot - 2, '#ff3fb4'); P(cx + 2, bot - 2, '#ff3fb4');   // rotor + stators
  for (let y = bot + 1; y < 40; y++) {                                                                                   // the flagellum: a turning helix
    const ph = (y - bot) * 0.72 + frame * Math.PI, x = cx + Math.round(Math.sin(ph) * 3 * Math.min(1, (y - bot) / 4));
    P(x, y, Math.cos(ph) > 0 ? GINGER : '#a87a00', 2, 1);
  }
  return outlined(c, BG, true);
}

/** a spinning pickup: fn(u, v) gives the colour at a point in the item's own frame (or nothing) */
function makeSpin(size, fn, n = 16) {
  const c0 = (size - 1) / 2, frames = [];
  for (let f = 0; f < n; f++) {
    const a = f / n * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), [c, g] = mk(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x - c0) * cs + (y - c0) * sn, v = -(x - c0) * sn + (y - c0) * cs, col = fn(u, v);
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
    frames.push(outlined(c));
  }
  return frames;
}
/** a proton: a cyan ion with a white plus, turning */
const proton = (u, v) => u * u + v * v > 16 ? null : ((Math.abs(u) < 0.7 && Math.abs(v) < 2.6) || (Math.abs(v) < 0.7 && Math.abs(u) < 2.6)) ? FG : VAPE;
/** ATP: a violet adenine ring, a white sugar, and a tail of three gold phosphates */
const atp = (u, v) => {
  if ((u + 6) * (u + 6) + v * v <= 12) return Math.abs(u + 6) + Math.abs(v) < 1.5 ? BG : '#8f6bff';
  if (Math.abs(u + 1.5) <= 1.5 && Math.abs(v) <= 1.6) return FG;
  for (const k of [2.6, 6, 9.4]) if ((u - k) * (u - k) + v * v <= 3) return GINGER;
  return null;
};

/** a microtubule segment (code: barge), 30 wide: thirteen protofilaments in tan stripes, tubulin joints every 6px */
function makeBarge(len) {
  const w = 30, [c, g] = mk(w, len);
  for (let y = 0; y < len; y++) {
    const inset = y < 3 ? 3 - y : y > len - 4 ? y - (len - 4) : 0;
    for (let x = inset; x < w - inset; x++) {
      const pf = ((x - 1) / 2.2) | 0, joint = ((y + pf * 2) % 8) === 0;
      g.fillStyle = joint ? BG : (pf & 1) ? '#d9c389' : '#a88f52'; g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = FG; g.fillRect(0, 3, 1, len - 6); g.fillRect(w - 1, 3, 1, len - 6);       // highlights down the tube's edges
  return outlined(c);
}
function makeSandbar(seed) {
  const w = 60, h = 20, [c, g] = mk(w, h);
  g.fillStyle = FG;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = ((x - 29.5) / 30) ** 2 + ((y - 9.5) / 10) ** 2;
    if (d > 1) continue;
    if (d > 0.72 || hash(seed * 7919 + y * 61 + x) < 0.22) g.fillRect(x, y, 1, 1);
  }
  return c;
}
/** a septum (code: pier): a slab of membrane, lipid heads top and bottom, tails in between */
function makePier() {
  // taller than the bridge deck (22) so it always pokes out above and below it, and pink like the toxic membranes:
  // a solid thing you must not swim into, never mistaken for the see-through deck
  const H = 32, [c, g] = mk(14, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < 14; x++) {
    const head = y < 4 || y > H - 5, mid = y === H / 2 - 1 || y === H / 2;
    g.fillStyle = head ? (((x + (y >> 1)) & 1) ? '#ff8fc8' : '#ff4fa8') : mid ? '#3a0a24' : (x & 1) ? '#c43a82' : '#6a1440';
    g.fillRect(x, y, 1, 1);
  }
  return outlined(c);
}

const discs = new Map();
/** hard-edged disc. style 0 solid, 1 checker + rim, 2 sparse dots, 3 rim only */
export function disc(r, style) {
  r = Math.max(1, Math.min(150, r | 0));
  const key = r * 4 + style;
  let c = discs.get(key);
  if (c) return c;
  const s = r * 2 + 1; let g;
  [c, g] = mk(s, s);
  const img = g.createImageData(s, s), d = img.data, r2 = r * r + r * 0.8, rin = (r - 1.2) * (r - 1.2);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const q = (x - r) * (x - r) + (y - r) * (y - r);
    if (q > r2) continue;
    const rim = q >= rin;
    const on = style === 0 || (style === 1 && (rim || ((x + y) & 1) === 0)) || (style === 2 && (x & 1) === 0 && (y & 1) === 0 && (((x + y) >> 1) & 1) === 0) || (style === 3 && rim);
    if (on) { const i = (y * s + x) * 4; d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
  discs.set(key, c);
  return c;
}
export function drawDisc(x, y, r, style) { const c = disc(r, style); ctx.drawImage(c, Math.round(x) - (c.width >> 1), Math.round(y) - (c.height >> 1)); }
export function draw(s, x, y) { ctx.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2)); }

// ---- status-bar portrait: 36x44, drawn by code so every expression shares one cell ----
const faces = {};
/** a cartoon bacterium, face on: a capsule with a gold double membrane, pili for hair, big eyes and a nucleoid below
 *  the mouth. tier 0 (fine) .. 4 (falling apart). mode: 'c' | 'l' | 'r' (gaze), 'ouch', 'grin', 'drag' (pumping
 *  protons in), 'puff' (venting them), 'dead' */
export function face(tier, mode) {
  const key = tier + mode;
  if (faces[key]) return faces[key];
  const [c, g] = mk(36, 44);
  const P = (x, y, w = 1, h = 1, col = BG) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // pili: the cell's hair, wilting as it takes damage
  for (const [x, lean] of [[7, -1], [12, -1], [18, 0], [24, 1], [29, 1]]) for (let k = 0; k < 6; k++) {
    if (tier >= 3 && hash(x * 7 + k) < tier * 0.12) continue;
    P(x + Math.round(lean * k * 0.5) + (tier >= 2 ? Math.round(k * k * 0.06) : 0), 5 - k, 1, 1, GINGER);
  }
  // the capsule: gold outside, white membrane, pale cytoplasm
  const body = (k, col) => { for (let y = 5 + k; y < 44; y++) { const d = Math.max(0, 15 - y), w = 15 - k - Math.round(d * d / 16); if (w > 0) P(18 - w, y, w * 2, 1, col); } };
  body(0, GINGER); body(2, FG); body(3, '#e9f6f8');
  for (let i = 0; i < 26; i++) { const x = 6 + ((hash(i * 41) * 24) | 0), y = 8 + ((hash(i * 59) * 33) | 0); if (y < 15 || y > 30 || x < 9 || x > 26) P(x, y, 1, 1, '#9fd8e0'); }   // ribosomes
  for (let t = 0; t < 30; t++) { const a = t / 30 * 6.283; P(18 + Math.round(Math.sin(a * 2) * 7), 37 + Math.round(Math.cos(a) * 3), 1, 1, GINGER); }   // nucleoid
  P(26, 10, 2, 2, '#ff3fd0');                                                                 // the eyespot, like a freckle
  const dead = mode === 'dead', ouch = mode === 'ouch', grin = mode === 'grin', drag = mode === 'drag', puff = mode === 'puff';
  const gaze = mode === 'l' ? 0 : mode === 'r' ? 2 : 1, browY = ouch ? 15 : 16;
  for (const ex of [12, 20]) {
    const left = ex === 12;
    if (dead) { for (let i = 0; i < 4; i++) { P(ex + i, 18 + i); P(ex + 3 - i, 18 + i); } continue; }
    P(ex, browY, 4, 1);
    if (tier >= 3 && !ouch) P(left ? ex + 3 : ex, browY + 1, 1, 1);                              // worried
    if (tier >= 4 && !left && !ouch) { P(ex - 1, 20, 6, 1); continue; }                         // swollen shut
    P(ex - 1, 18, 6, 1); P(ex - 1, 19, 1, 2); P(ex + 4, 19, 1, 2); P(ex, 21, 4, 1);
    P(ex + gaze, 19, 2, 2);
    if (drag) P(ex, 19, 4, 1);                                                                    // eyes half shut: the motor's spinning up
  }
  if (drag) {                                                                                     // protons streaming in
    P(16, 26, 4, 3); P(17, 27, 2, 1, '#e9f6f8');
    for (let i = 0; i < 4; i++) { P(21 + i * 3, 28 + i * 3, 2, 2, VAPE); P(21 + i * 3, 28 + i * 3, 1, 1, FG); }
  } else if (puff) {                                                                              // venting spent ions: cyan bubbles
    P(17, 26, 3, 3); P(18, 27, 1, 1, '#e9f6f8');
    for (const [cx, cy, r] of [[24, 28, 3], [29, 24, 4], [30, 32, 3]])
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        const q = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (q <= r * r + 1) P(x, y, 1, 1, q >= (r - 1) * (r - 1) ? VAPE : ((x + y) & 1) ? FG : '#e9f6f8');
      }
  } else if (ouch) { P(16, 26, 5, 4); P(17, 27, 3, 2, '#ff3fb4'); }
  else if (grin) { P(13, 26, 1, 1); P(22, 26, 1, 1); P(14, 27, 8, 1); P(15, 29, 6, 1); P(14, 28, 1, 1); P(21, 28, 1, 1); }
  else if (tier >= 3 && !dead) { P(14, 26, 8, 3); for (let x = 15; x < 21; x += 2) P(x, 27, 1, 1, FG); }   // gritted teeth
  else if (dead) P(15, 28, 6, 1);
  else { P(15, 27, 6, 1); P(16, 28, 4, 1); }
  // damage: dents, then holes in the membrane, then leaking
  if (tier >= 1) { P(23, 23); P(24, 24); P(10, 23); }
  if (tier >= 2) { for (let y = 21; y < 24; y++) for (let x = 24; x < 28; x++) if ((x + y) & 1) P(x, y); P(4, 20, 2, 3); }
  if (tier >= 3) { P(30, 14, 3, 4); P(3, 30, 3, 3); for (let i = 0; i < 6; i++) P(31 + (i & 1), 18 + i * 2, 1, 1, VAPE); }
  if (tier >= 4 || dead) { for (let y = 9; y < 42; y++) for (let x = 6; x < 30; x++) if ((x & 1) === 0 && (y & 1) === 0 && hash(x * 5 + y * 3) < 0.25) P(x, y); P(2, 36, 4, 5); P(31, 8, 3, 5); }
  return faces[key] = c;
}

/** ATP synthase (code: lighthouse), 44 x 148: the reel's power turbine standing in a membrane. A blue and lavender
 *  F1 head (the beam shines from the gold rotor at its heart), a gold central stalk, a teal side stalk, an orange
 *  c-ring rotor set in the bilayer, and a membrane plinth */
export const LIGHTHOUSE_LAMP_Y = 22;     // lamp centre, measured from the sprite's top (after the outline)
function makeLighthouse() {
  const Wd = 44, Ht = 148, cx = 22, [c, g] = mk(Wd, Ht);
  const P = (x, y, w, h, col = FG) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // F1 head: a ring of six lobes, alternating alpha (lavender) and beta (blue), around the gold gamma
  for (let y = 2; y < 44; y++) for (let x = 0; x < Wd; x++) {
    const dx = x - cx, dy = (y - 22) * 1.05, r = Math.hypot(dx, dy); if (r > 20) continue;
    const lobe = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 3)) | 0, bump = r > 17.5 + Math.cos((Math.atan2(dy, dx) * 6)) * 2.5;
    if (bump) continue;
    P(x, y, 1, 1, r < 6 ? (r < 3 ? FG : GINGER) : (lobe & 1) ? '#4f7fe0' : '#bfaee8');
    if (r > 6 && hash(x * 31 + y * 7) < 0.18) P(x, y, 1, 1, (lobe & 1) ? '#2f4fa8' : '#8f7fc0');   // the atoms' texture
  }
  P(cx - 2, 42, 5, 60, GINGER); P(cx + 1, 42, 1, 60, '#a87a00');                       // central stalk (gamma)
  for (let y = 36; y < 104; y++) P(cx + 15 - Math.round(Math.max(0, y - 80) * 0.15), y, 2, 1, '#3fb6c8');   // peripheral stalk
  P(cx + 9, 100, 8, 4, '#3fb6c8');                                                       // subunit a, in the membrane
  // the membrane: two rows of lipid heads, tails between
  for (let x = 0; x < Wd; x++) { P(x, 104, 1, 2, (x & 1) ? FG : VAPE); P(x, 120, 1, 2, (x & 1) ? VAPE : FG); for (let y = 106; y < 120; y++) if ((x & 1) && y !== 112 && y !== 113) P(x, y, 1, 1, '#7f8f94'); }
  // c-ring rotor, set in the bilayer
  for (let y = 98; y < 126; y++) { const hw = 9; for (let x = cx - hw; x <= cx + hw; x++) P(x, y, 1, 1, ((x - cx + 20) % 3) ? '#ff9a2a' : '#c86a10'); }
  P(cx - 10, 97, 21, 1, '#ffc07a');
  // plinth: the rest of the membrane patch, stepped like a pier
  P(cx - 18, 128, 37, 4, '#cfcfcf'); P(cx - 21, 132, 43, 4, '#9f9f9f'); P(cx - 22, 136, 45, 10, '#7f8f94');
  for (let x = cx - 22; x < cx + 23; x += 2) P(x, 136, 1, 1, FG);
  return outlined(c);
}

/** a kinesin convoy (code: orca), side-on, walking right: a big blue cargo vesicle riding on a gold stalk, two gold
 *  heads stepping along underneath. Kinesin can't be stopped: it hauls cargo at 100 steps a second */
function makeOrcaSide() {
  const [c, g] = mk(46, 26), P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  for (let y = 0; y < 22; y++) for (let x = 0; x < 30; x++) {                            // the cargo vesicle
    const q = Math.hypot(x - 15, y - 10.5); if (q > 10.5) continue;
    P(x, y, 1, 1, q > 9.3 ? FG : hash(x * 13 + y * 7) < 0.2 ? '#8f9bff' : '#5b6cff');
  }
  P(9, 5, 3, 2, FG); P(8, 7, 1, 2, FG);                                                   // a glint
  for (let k = 0; k < 12; k++) P(24 + k, 14 + (k >> 2), 2, 2, (k & 1) ? GINGER : '#a87a00');   // the coiled-coil stalk
  for (const [x, y] of [[34, 18], [40, 21]]) { P(x, y, 5, 4, GINGER); P(x + 1, y + 1, 3, 2, '#ffd65a'); }   // two heads, hand over hand
  P(36, 17, 2, 2, GINGER); P(39, 19, 2, 3, GINGER);
  return outlined(c, FG);
}
/** what you see before a convoy breaks through: the top of its vesicle */
function makeOrcaFin() {
  const [c, g] = mk(12, 12); g.fillStyle = '#5b6cff';
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (Math.hypot(x - 5.5, y - 11.5) < 6.5) g.fillRect(x, y, 1, 1);
  g.fillStyle = FG; g.fillRect(3, 6, 2, 1);
  return outlined(c, FG);
}
/** an amoeba (code: croc): a big lobed blob with pseudopods, a nucleus and a food vacuole. Facing down the screen */
function makeAmoeba() {
  const [c, g] = mk(15, 19), P = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < 19; y++) for (let x = 0; x < 15; x++) {
    const dx = (x - 7) / 7, dy = (y - 9) / 9, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
    if (r > 0.78 + 0.22 * Math.sin(a * 5 + 1) * Math.cos(a * 2)) continue;
    P(x, y, hash(x * 17 + y * 3) < 0.15 ? '#cfe8d0' : FG);
  }
  for (const [x, y] of [[6, 7], [7, 7], [6, 8], [7, 8], [8, 8], [7, 9]]) P(x, y, BG);       // nucleus
  P(9, 12, '#a6e23a'); P(10, 12, '#a6e23a'); P(9, 13, '#a6e23a');                       // a swallowed sugar
  return outlined(c, ENEMY);
}

export const SPR = {};
export function buildSprites() {
  SPR.kayak = [makeCell(0), makeCell(1)];                                 // the player (code still says kayak)
  SPR.kayakHalo = SPR.kayak.map((k) => halo(k, 1));                      // keeps the cell readable inside the enzyme fog
  SPR.vape = makeSpin(11, proton);                                       // proton: +1
  SPR.bigVape = makeSpin(21, atp);                                       // ATP: +5
  SPR.barge = { 70: makeBarge(70), 90: makeBarge(90), 110: makeBarge(110) };
  SPR.sandbar = [makeSandbar(1), makeSandbar(2), makeSandbar(3)];        // lipid rafts
  SPR.pier = makePier();
  SPR.cash = art([                                                      // sugar: a glucose ring, oxygen at the top
    '....g#g....', '...gg.gg...', '..gg...gg..', '.gg.....gg.', 'gg.......gg', 'gg...g...gg', 'gg.......gg', '.gg.....gg.',
    '..gg...gg..', '...gg.gg...', '....ggg....', '.....g.....', '....g.g....']);
  SPR.tea = art([                                                       // a chaperone: a two-ring barrel with its lid
    '...#######...', '..#########..', '.bbbbbbbbbbb.', '.b#b#b#b#b#b.', '.bbbbbbbbbbb.', '.xxxxxxxxxxx.', '.bbbbbbbbbbb.',
    '.b#b#b#b#b#b.', '.bbbbbbbbbbb.', '..bbbbbbbbb..']);
  SPR.lighthouse = makeLighthouse();                                    // ATP synthase. Not food
  SPR.heart = art(['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], false);
  SPR.heartEmpty = art(['.##.##.', '#..#..#', '#.....#', '.#...#.', '..#.#..', '...#...'], false);
  SPR.swan = art([                                                      // phage: an icosahedral head on a tail with legs
    '..ccccc..', '.cc#c#cc.', 'cc#ccc#cc', '.cc#c#cc.', '..ccccc..', '....#....', '...#x#...', '....#....', '...###...', '..#.#.#..', '.#..#..#.'], ENEMY);
  SPR.pap = art([                                                       // antibody: the Y that tags you
    '#.........#', '##.......##', '.##.....##.', '..##...##..', '...##.##...', '....###....', '.....#.....', '....###....', '.....#.....', '....###....'], ENEMY);
  SPR.tumble = art([                                                    // tau tangle
    '..pp..pp..', '.p..pp..p.', 'p..p..p..p', '.pp.pp.pp.', 'p..p..p..p', '.pp.pp.pp.', 'p..p..p..p', '.p..pp..p.', '..pp..pp..'], ENEMY);
  SPR.piranha = art([                                                   // Bdellovibrio: a fast little hunter with one flagellum
    '.#####......', '#######..o..', '#x######o.o.', '#######.o..o', '.#####......'], ENEMY);
  SPR.mozzie = art(['#...#', '.#.#.', '..p..', '.#.#.', '#...#'], ENEMY);   // free radical
  SPR.puffer = art([                                                    // spore: a hard coat shrugs off most enzyme
    '.#..#..#..#.', '..########..', '#.##xxxx##.#', '.##xoooox##.', '###xoooox###', '.##xoooox##.', '#.##xxxx##.#', '..########..', '.#..#..#..#.'], ENEMY);
  SPR.gull = art(['..###..', '.#####.', '.#####.', '.ppppp.', '.ppppp.', '..ppp..'], ENEMY);   // antibiotic capsule
  SPR.orca = doubled(makeOrcaSide());                                   // kinesin convoy: big, unstoppable
  SPR.orcaFin = doubled(makeOrcaFin());
  SPR.cutter = doubled(art([                                            // jumbo phage: big head, long tail, fibres. It fires DNA
    '....ccccc....', '...ccc#ccc...', '..ccc###ccc..', '.ccc#####ccc.', 'ccc#######ccc', 'ccc#######ccc', '.ccc#####ccc.', '..ccc###ccc..',
    '...ccc#ccc...', '....ccccc....', '.....###.....', '.....#x#.....', '.....###.....', '.....#x#.....', '.....###.....', '.....#x#.....',
    '.....###.....', '....#####....', '...#..#..#...', '..#...#...#..', '.#....#....#.'], ENEMY));
  SPR.croc = makeAmoeba();
  SPR.trolley = doubled(art([                                           // amyloid plaque: a clump of fibres
    '.a..a...a...', 'aaa.aa.aaa..', '.aaaaaaaaaa.', 'aa.aaaaa.aaa', '.aaaa.aaaaa.', 'aaaaaaa.aa..', '.aa.aaaaaaa.', '..a..aa..a..']));
  SPR.barrel = art(['..####..', '.######.', '########', '.######.', '..xxxx..', '.######.', '########', '.######.']);   // ribosome: two subunits
  SPR.cone = art(['.p...p..', 'pp..pp..', '.ppp.pp.', '..ppp.pp', '.pp.ppp.', 'pp...pp.', '.p....p.']);              // misfolded protein
  SPR.cactus = art(['#.#.#.', '.###..', '..#...', '..#...', '..#.#.', '..###.', '..#...', '.###..'], false);                // chemoreceptor
  SPR.palm = art(['#...#.#..', '.#.#..#..', '..#..#...', '..##.#...', '...###...', '....#....', '....#....', '...###...', '..#####..'], false);   // dendrite
  SPR.lamp = art(['.###.', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '.###.'], false);                         // porin
  SPR.signs = FLAVOUR_SIGNS.map((word) => {                             // little membrane labels
    const w = word.length * 4 + 3, [c, g] = mk(w, 14);
    g.fillStyle = FG; g.fillRect(0, 0, w, 9); g.fillRect((w >> 1) - 1, 9, 2, 5);
    g.fillStyle = BG;
    for (let i = 0; i < word.length; i++) { const gl = GL[word[i]]; if (gl) for (let p = 0; p < 15; p++) if (gl[p] === '1') g.fillRect(2 + i * 4 + p % 3, 2 + ((p / 3) | 0), 1, 1); }
    return c;
  });
  SPR.bollard = art(['.##.', '####', '.##.', '.#.#', '.#.#'], false);   // a single lipid: head and two tails
}
