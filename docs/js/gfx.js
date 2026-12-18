// Canvas, pixel font, sprites. Everything is hard-edged: no arcs, no fillText.
import { VIEW, COLORS } from './config.js';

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
export function halo(src, grow) {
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
/** like art() but with its own palette: each character maps to a colour, '.' is transparent */
function pal(rows, colours) {
  const [c, g] = mk(Math.max(...rows.map(r => r.length)), rows.length);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = colours[r[x]] || (r[x] === '#' ? FG : null); if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  return c;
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
      const beta = (((y + pf * 3) / 6) | 0) & 1;                  // alpha/beta tubulin dimers, staggered along the helix
      g.fillStyle = joint ? '#123a2a' : beta ? ((pf & 1) ? '#5fb888' : '#3f8a64') : ((pf & 1) ? '#bff0cc' : '#8fd0a8'); g.fillRect(x, y, 1, 1);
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

/** a channel protein (lines the gap in a lock's membrane wall): a barrel of gold helices, top to bottom */
function makeChannel() {
  const [c, g] = mk(8, 18);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 8; x++) {
    const helix = x < 3 ? 0 : x > 4 ? 1 : -1; if (helix < 0) continue;                  // two helices, the pore between
    const band = ((y + helix * 2) % 4) < 2;
    g.fillStyle = band ? (x === 0 || x === 5 ? '#fff0b0' : GINGER) : '#a87a00'; g.fillRect(x, y, 1, 1);
  }
  return outlined(c);
}
/** what you see before a convoy breaks through: the top of its vesicle, a bilayer dome */
function makeOrcaFin() {
  const [c, g] = mk(14, 8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 14; x++) {
    const q = Math.hypot(x - 6.5, y - 8); if (q > 7.4) continue;
    g.fillStyle = q > 6.2 ? ((Math.atan2(y - 8, x - 6.5) * 4) & 1 ? '#f0dcff' : '#b48cff') : q > 4.8 ? '#5a3a8a' : '#24143a'; g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = FG; g.fillRect(3, 3, 2, 1);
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

/** a kinesin walking hand over hand, side-on, heading +x along a microtubule at y = 0 (the sprite's bottom edge).
 *  p: 0..1 through one cycle of two steps; each head strides 2 * KIN_U (one tubulin dimer is KIN_U), the body KIN_U
 *  per step. big: the giant convoy version (bigger cargo, no track). Returns [canvas, ox, oy]: where local (0, 0), the
 *  trailing head's binding site at the start of the cycle, sits in the canvas */
export const KIN_U = 12, KIN_FRAMES = 24;
function makeKinesin(p, big = false) {
  const W = big ? 80 : 72, H = big ? 42 : 58, ox = big ? 40 : 22, oy = H - 2, [c, g] = mk(W, H);   // room for the cargo trailing behind at the start of a cycle
  const img = g.createImageData(W, H), d = img.data, hex = {};
  const rgb = (col) => hex[col] || (hex[col] = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16)));
  const put = (x, y, col) => {
    x = Math.round(x) + ox; y = Math.round(y) + oy; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const [r, gg, b] = rgb(col), i = (y * W + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  };
  const ease = (t) => t * t * (3 - 2 * t), U = KIN_U, S = 2 * U;
  // where each head is: the trailing one lifts, swings forward over its partner and lands a full stride ahead
  const step = p < 0.5 ? 0 : 1, sp = (p % 0.5) * 2, sw = ease(Math.min(1, Math.max(0, (sp - 0.18) / 0.6)));
  const lift = Math.sin(Math.PI * sw) * (big ? 13 : 16), landed = sp > 0.78;
  const home = [0, U];                                       // head A trails at 0, head B leads at U
  const heads = [0, 1].map((h) => {
    const moving = h === step, x0 = home[h] + (step === 1 && h === 0 ? S : 0);
    return { x: moving ? x0 + S * sw : x0, y: moving ? -lift : 0, rot: moving ? -Math.sin(Math.PI * sw) * 1.1 : 0, moving, h };
  });
  const bound = heads[1 - step], free = heads[step];
  // the neck: the two neck linkers meet here, pulled towards the bound head while its partner is in the air
  const J = { x: bound.x * 0.55 + free.x * 0.45 + 1, y: -12 - lift * 0.3 };
  // the stalk rises, leaning back as the cargo drags; the cargo lurches with each step, then settles
  const drag = Math.sin(Math.PI * sw) * 3.5, bob = (landed ? Math.sin((sp - 0.78) / 0.22 * Math.PI) : 0) * 1.5;
  // the walkers on the walls trail their cargo back at a slant (it keeps them out of the lane); the convoy charges
  // heads first with its cargo slung out behind, long and low, the shape it hits you with
  const T = big ? { x: J.x - 15 - drag, y: J.y - 4 + bob } : { x: J.x - 10 - drag, y: J.y - 11 + bob };
  const R = big ? 10.5 : 8.5, C = big ? { x: T.x - R + 1, y: T.y - 3 } : { x: T.x - R * 0.75, y: T.y - R * 0.6 };

  // ---- the cargo: a vesicle, a lipid bilayer bag of cargo
  const ang0 = p * 0.6;
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
    const q = Math.hypot(x, y); if (q > R + 0.4) continue;
    const a = Math.atan2(y, x), bead = (((a + ang0) / (Math.PI * 2) * (R * 4.2)) | 0) & 1;
    let col;
    if (q > R - 1.4) col = bead ? '#f0dcff' : '#b48cff';                        // outer heads
    else if (q > R - 3) col = ((x + y) & 1) ? '#6a4aa0' : '#4a2f78';            // tails
    else if (q > R - 4.2) col = bead ? '#b48cff' : '#8a64d8';                   // inner heads
    else col = hash((x + 40) * 31 + (y + 40) * 7) < 0.12 ? '#3a2458' : '#24143a';
    if (q > R - 1.4 && x + y < -R * 0.9) col = '#ffffff';                       // glint on the upper rim
    put(C.x + x, C.y + y, col);
  }
  const cargo = big ? [['#ffd36a', 3], ['#7fe8f0', 2], ['#ff8fc8', 2], ['#c8f04a', 2], ['#ffd36a', 1]] : [['#ffd36a', 2], ['#7fe8f0', 1.5], ['#ff8fc8', 1.5]];
  cargo.forEach(([col, r], i) => {                                                // neurotransmitter, tumbling slowly inside
    const a = i * 2.4 + p * Math.PI * 2 * (i & 1 ? 1 : -1), rr = (R - 6) * (0.3 + 0.5 * ((i * 0.37) % 1));
    const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr * 0.8;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= r * r) put(C.x + cx + x, C.y + cy + y, x + y < 0 ? '#ffffff' : col);
    put(C.x + cx, C.y + cy, col);
  });
  // ---- light chains: the tail's grip on the cargo
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) put(T.x + s * (1 + k * 0.7), T.y - k * 0.9, k & 1 ? '#ffb0d8' : '#ff6fb8');

  // ---- the stalk: a coiled coil, two helices winding round each other, the twist rippling up it
  const dx = T.x - J.x, dy = T.y - J.y, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const pts = [];
  for (let k = 0; k <= L * 2; k++) {
    const t = k / (L * 2), ph = t * L / 2.1 - p * Math.PI * 4, o = Math.sin(ph) * 1.4;
    const kink = Math.sin(t * Math.PI) * drag * 0.25;                            // the hinge in the middle flexes
    const bx = J.x + dx * t + nx * kink, by = J.y + dy * t + ny * kink;
    pts.push([bx + nx * o, by + ny * o, Math.cos(ph) > 0, '#9ff4fa', '#3fb6c8'], [bx - nx * o, by - ny * o, Math.cos(ph) <= 0, '#ffffff', '#7fb8d0']);
  }
  for (const [x, y, front, , back] of pts) if (!front) put(x, y, back);          // the far strand first
  for (const [x, y, front, col] of pts) if (front) put(x, y, col);

  // ---- neck linkers: zipped tight along the bound head, flung loose from the swinging one
  const neck = (hd) => {
    const s = Math.sin(hd.rot), co = Math.cos(hd.rot), tx = hd.x + 2.5 * co + 4 * s, ty = hd.y - 5 * co + 2.5 * s;
    const n = Math.ceil(Math.hypot(J.x - tx, J.y - ty) * 2);
    for (let k = 0; k <= n; k++) { const t = k / n, sag = hd.moving ? Math.sin(t * Math.PI) * 1.5 : 0; put(tx + (J.x - tx) * t, ty + (J.y - ty) * t + sag, hd.moving ? '#ffb040' : '#ffe08a'); }
  };
  // ---- the heads: the motor domains, two amber teardrops. Bright ATP in the pocket of a head that has just landed,
  //      a dull ADP in one that is about to let go
  const head = (hd) => {
    const s = Math.sin(hd.rot), co = Math.cos(hd.rot), a = 5.8, b = 4.1;
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
      const lx = x * co + y * s, ly = -x * s + y * co, cy = ly + 3.9;           // local frame: sits on y = 0
      const w = a * (1 - 0.18 * cy / b);                                          // a teardrop: fatter at the foot
      const q = (lx / w) ** 2 + (cy / b) ** 2; if (q > 1) continue;
      const lit = -lx * 0.5 - cy * 0.85;
      const cleft = Math.abs(lx * 0.8 + cy * 0.6 - 0.6) < 0.5 && q < 0.6;   // the cleft between its lobes
      const col = cleft ? '#a85a08' : q > 0.72 ? (lit > 0.3 ? '#ffc04a' : '#b86a10') : lit > 1.5 ? '#fff0b0' : lit > -0.6 ? '#ffb02a' : '#e07a10';
      put(hd.x + x, hd.y + y - 0.2, col);
    }
    const atp = hd.moving ? sw > 0.6 : (hd === bound && (sp > 0.12 || step === 1 - hd.h));
    const px = hd.x - 1.5 * co + 0.5 * s, py = hd.y - 4.2 * co - 0.5;
    put(px, py, atp ? '#ffffff' : '#6a3a08'); put(px + 1, py, atp ? '#7fe8f0' : '#8a5010');
    if (!hd.moving) { for (const fx of [-4, -3, 3, 4]) put(hd.x + fx, 0, '#7a4408'); }   // feet pressed to the track
  };
  // the phosphate kicked out as the rear head lets go: a little cyan Pi drifting off
  if (sp < 0.5) { const t = sp / 0.5; put(free.x - 3 - t * 4, -6 - t * 9, t < 0.7 ? '#7fe8f0' : '#3fb6c8'); put(free.x - 2 - t * 4, -6 - t * 9, '#ffffff'); }
  const back = free.moving && sw < 0.5 ? free : bound, front = back === free ? bound : free;   // the swinging head passes in front
  neck(bound); neck(free); head(back); head(front);
  put(J.x, J.y, '#ffffff'); put(J.x + 1, J.y, '#ffe08a'); put(J.x, J.y + 1, '#ffe08a');   // the neck junction
  g.putImageData(img, 0, 0);
  return [outlined(c), ox + 1, oy + 1];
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
  SPR.kinesin = Array.from({ length: KIN_FRAMES }, (_, i) => makeKinesin(i / KIN_FRAMES));   // walkers on the lane walls
  SPR.orca = Array.from({ length: KIN_FRAMES }, (_, i) => {           // kinesin convoy: a giant one, hauling hard. Each
    const f = makeKinesin(i / KIN_FRAMES, true)[0], [c, g] = mk(f.width, f.height);   // frame slides back by the body's
    g.drawImage(f, -Math.round(i / KIN_FRAMES * KIN_U * 2), 0); return c;              // progress, so it holds still on screen
  });
  SPR.channel = makeChannel();                                          // the pore in a lock's membrane wall
  SPR.orcaFin = doubled(makeOrcaFin());
  // the convoy below the surface: the same giant kinesin, out of focus. A dark violet silhouette, half its pixels lit
  // in a checker, so it reads as a shape under the water rather than a slab
  SPR.orcaShadow = SPR.orca.map((f) => {
    const [c, g] = mk(f.width, f.height), src = f.getContext('2d').getImageData(0, 0, f.width, f.height).data;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
      if (src[(y * f.width + x) * 4 + 3] < 128) continue;
      g.fillStyle = (x + y) & 1 ? '#2a1e48' : ((x >> 1) + (y >> 1)) & 1 ? '#4a3a78' : '#382a60'; g.fillRect(x, y, 1, 1);
    }
    return c;
  });
  SPR.cutter = doubled(art([                                            // jumbo phage: big head, long tail, fibres. It fires DNA
    '....ccccc....', '...ccc#ccc...', '..ccc###ccc..', '.ccc#####ccc.', 'ccc#######ccc', 'ccc#######ccc', '.ccc#####ccc.', '..ccc###ccc..',
    '...ccc#ccc...', '....ccccc....', '.....###.....', '.....#x#.....', '.....###.....', '.....#x#.....', '.....###.....', '.....#x#.....',
    '.....###.....', '....#####....', '...#..#..#...', '..#...#...#..', '.#....#....#.'], ENEMY));
  SPR.croc = makeAmoeba();
  SPR.trolley = doubled(art([                                           // amyloid plaque: a clump of fibres
    '.a..a...a...', 'aaa.aa.aaa..', '.aaaaaaaaaa.', 'aa.aaaaa.aaa', '.aaaa.aaaaa.', 'aaaaaaa.aa..', '.aa.aaaaaaa.', '..a..aa..a..']));
  SPR.barrel = art(['..####..', '.######.', '########', '.######.', '..xxxx..', '.######.', '########', '.######.']);   // ribosome: two subunits
  SPR.cone = art(['.p...p..', 'pp..pp..', '.ppp.pp.', '..ppp.pp', '.pp.ppp.', 'pp...pp.', '.p....p.']);              // misfolded protein
  // bank props: little molecules standing on the membrane walls, each in its biome's colours (code names are canal-era)
  SPR.lamp = pal([                                                      // porin: a beta-barrel, its strands slanting round it
    '.wwwwww.', 'wdxxxxdw', 'tdwtdwtd', 'wtdwtdwd', 'twtdwtdd', 'tdwtdwtd', 'wtdwtdwd', 'twtdwtdd', 'tdwtdwtd', '.dddddd.'],
    { w: '#c8f8ff', t: '#4fc8d8', d: '#1f7f9a', x: BG });
  SPR.bollard = pal([                                                   // a phospholipid: polar head, glycerol, two tails (one kinked)
    '.hhh.', 'hHHHh', '.hhh.', '.ooo.', '.y.y.', '.y.y.', '.y.y.', '.y..y', '.y..y'],
    { h: '#4fc8d8', H: '#e8ffff', o: GINGER, y: '#f0d890' });
  SPR.signs = [
    pal(['..ccc..', '.cCCCc.', 'cCC#CCc', 'cC###Cc', 'cCC#CCc', '.cCCCc.', '..ccc..'], { c: '#1f9ab8', C: VAPE }),   // H+: a proton
    pal([                                                               // ATP: adenine, ribose, then three phosphates
      '.nnn.n..........', 'nNNNnNn.........', 'nNNNnNNn.rrr....', 'nNNNnNn.rRRRr...', '.nnn.n..rRRRrlolololo', '........lrrrl.O.O.O.'],
      { n: '#3f5fcf', N: '#9fb4ff', r: '#2f8f4f', R: '#8fe0a0', l: '#888888', o: '#ff8a2a', O: '#ffcf8a' }),
  ];
  SPR.cactus = pal([                                                    // chemoreceptor: ligand-binding head, helical rod, kinase at its foot
    '..lll..', '.lLLLl.', 'lLL#LLl', '.lLLLl.', '..lll..', '...h...', '..hH...', '...Hh..', '..hH...', '...Hh..', '..hH...', '.kkKkk.', 'kKKkKKk', '.k...k.'],
    { l: '#5f8f1f', L: '#c8f04a', h: '#5f8f1f', H: '#e6ffb0', k: '#8a5fc8', K: '#c8a8ff' });
  SPR.palm = pal([                                                      // dendrite: a branching shaft studded with spines
    'o...o..o.', '.s.s...s.', '..s...s..', '..ss.s..o', 'o..sss.s.', '.s..s.s..', '..s.sss..', '....s....', '...SSS...', '..SSSSS..'],
    { o: '#ffd8f0', s: '#c87ab4', S: '#8a4f8f' });
}
