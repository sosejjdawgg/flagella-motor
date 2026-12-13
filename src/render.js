// Draws the world and the in-run HUD. Three colours only: black, white, ginger.
import { VIEW, COLORS, BIOMES, VAPING, JUICE, IMMUNITY, PLAYER, SEA, LANDERS, KINESIN, OVERDRIVE } from './config.js';
import { ctx, view, rect, box, text, textO, textW, draw, drawDisc, face, SPR, hash, halo, LIGHTHOUSE_LAMP_Y } from './gfx.js';
import { G, S, DEV, orcaAt, vapes, enemies, hazards, clouds, parts, floaters, orbs, biomeAt, dangerAt, seaAt, leftAt, rightAt, playerY, metres, buildPower, kinesinCargo } from './game.js';
import { MOLSPR, statorFrames, drawHoop, cellSprite, PHAGE, drawLysoCloud, drawStatorPop, drawSlime, drawPulse, drawVent, drawCapsule } from './lab.js';
import { save, shopLvl, stick, STICK_R, moveVector } from './platform.js';
import { devOverlay } from './dev.js';
import { drawBoss, drawBossTop, bossHud } from './boss.js';

const { BG, FG, GINGER } = COLORS, W = VIEW.W;
export const BAR_H = 64;
let PY = 0, KY = 0, D = 0, VW = VIEW.W, VH = 640, checker = null, FXA = 1;   // FXA: opacity of your own weapon effects   // PY: the kayak's resting row; KY: where she is drawn (the camera can lead her)
const sy = (wy) => PY - Math.round(wy - D);

function getChecker() {
  if (checker) return checker;
  const c = document.createElement('canvas'); c.width = c.height = 2;
  const g = c.getContext('2d'); g.fillStyle = FG; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1);
  return checker = ctx.createPattern(c, 'repeat');
}
export function dither(x, y, w, h) { ctx.fillStyle = getChecker(); ctx.fillRect(x | 0, y | 0, w | 0, h | 0); }

let CX = 0;      // camera x: 0 inside the cell, follows the bacterium sideways in the open medium
const MOLS = ['#1f5f78', '#2f3f9a', '#5a3a8f', '#8a4f1f', '#1f7a5f', '#6f7f2a', '#7a2f5f'];   // muted protein colours
function drawWater(lo, hi) {
  const i0 = Math.floor(CX / 16) - 1, nI = Math.ceil(VW / 16) + 3;
  for (let j = Math.floor(lo / 16); j <= Math.floor(hi / 16); j++) {
    const y = sy(j * 16), sea = seaAt(j * 16);
    for (let i = i0; i < i0 + nI; i++) {
      const h = hash(j * 131 + i * 7919);
      // the reel's crowd: the cell is packed with proteins, drawn here as dim coloured blobs drifting past
      if (h < 0.07) { const x = i * 16 + h * 200, col = MOLS[(h * 9973 | 0) % MOLS.length]; rect(x, y, 2, 2, col); if (h < 0.035) { rect(x + 2, y + 1, 2, 2, col); rect(x + 1, y - 1, 1, 1, col); } }
      else if (sea > 0 && h < 0.07 + 0.05 * sea) {                       // outside the cell: ions jiggling in the medium
        const x = i * 16 + (h * 977 % 1) * 12, k = ((G.t * 3 + h * 9) | 0) & 1;
        rect(x + k, y, 1, 1, '#5f9fb0'); rect(x + 3 - k, y + 2, 1, 1, '#3f6f80');
      }
    }
  }
}
function bankGlyph(bi, x, y, j, c) {
  if (bi === 0) { rect(x, y + 3, 6, 1, c); rect(x + ((j & 1) ? 1 : 4), y + 4, 1, 3, c); }
  else if (bi === 1) { rect(x + 1, y + 2, 1, 1, c); rect(x + 5, y + 5, 1, 1, c); }
  else { rect(x + 1, y + 3, 4, 1, c); rect(x + 2, y + 2, 2, 1, c); rect(x + 3, y + 4, 2, 1, c); }
}
let hudShown = true;
// ordered-dither fills: a 4x4 Bayer tile per (colour, density), so the land thins out pixel by pixel
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], ditherFills = {};
function ditherFill(color, density) {
  const key = color + density;
  if (ditherFills[key]) return ditherFills[key];
  const px = BIOMES.BANK_DITHER_PX, c = document.createElement('canvas'); c.width = c.height = 4 * px;
  const g = c.getContext('2d'); g.fillStyle = color;
  for (let i = 0; i < 16; i++) if (BAYER[i] / 16 < density) g.fillRect((i % 4) * px, (i >> 2) * px, px, px);
  return ditherFills[key] = ctx.createPattern(c, 'repeat');
}
function drawBanks(lo, hi) {
  let lp = null, rp = null;
  for (let j = Math.floor(lo / 8) - 1; j <= Math.floor(hi / 8) + 1; j++) {
    const wy = j * 8, y = sy(wy + 8);
    const l = Math.round(leftAt(wy) / 4) * 4, r = Math.round(rightAt(wy) / 4) * 4;
    if (l < CX - 90 && r > CX + VW + 90) { lp = l; rp = r; continue; }       // out at sea: no banks in view
    if (l > CX) rect(CX, y, l - CX, 8, BG); if (r < CX + VW) rect(r, y, CX + VW - r, 8, BG);
    const b = biomeAt(wy), bi = Math.min(BIOMES.BANK_COLORS.length - 1, Math.floor(b) + (hash(j * 53) < b % 1 ? 1 : 0));
    const [edge, land] = BIOMES.BANK_COLORS[bi];
    const A = BIOMES.BANK_ALPHA;
    ctx.globalAlpha = A.land;
    for (const [off, w, dens] of BIOMES.BANK_FADE) {            // coloured land, dithering out to black
      ctx.fillStyle = dens >= 1 ? land : ditherFill(land, dens);
      ctx.fillRect(l - 3 - off - w, y, w, 8); ctx.fillRect(r + 3 + off, y, w, 8);
    }
    // late game: the bank edge flickers red and white, and bites (kept bright: it is a warning)
    const hot = dangerAt(wy), c = hot ? (((G.t * 6) | 0) & 1 ? FG : COLORS.ENEMY) : edge, t = 3;
    ctx.globalAlpha = hot ? A.danger : A.edge;
    rect(l - t, y, t, 8, c); rect(r, y, t, 8, c);
    if (lp !== null && lp !== l) rect(Math.min(l, lp) - t, y + 7, Math.abs(l - lp) + t, 2, c);
    if (rp !== null && rp !== r) rect(Math.min(r, rp), y + 7, Math.abs(r - rp) + t, 2, c);
    lp = l; rp = r;
    if (b < 2.9) {                                              // a microtubule laid along the inside of each wall: the kinesins' track
      const [ta, tb] = KINESIN.TRACK; ctx.globalAlpha = KINESIN.TRACK_ALPHA * Math.min(1, 2.9 - b);
      for (let i = 0; i < 8; i++) { const c2 = ((wy + 8 - i) % 24 + 24) % 24 < 12 ? ta : tb; rect(l, y + i, 3, 1, c2); rect(r - 3, y + i, 3, 1, c2); }
    }
    ctx.globalAlpha = A.deco;
    for (let k = 1; k <= 4; k++) {
      if (hash(j * 977 + k * 31) < 0.45 / k) bankGlyph(bi, l - 4 - k * 8, y, j + k, edge);
      if (hash(j * 613 + k * 17) < 0.45 / k) bankGlyph(bi, r - 2 + k * 8, y, j + k, edge);
    }
    const dh = hash(j * 271);
    if (dh < 0.045) {
      const s = bi === 0 ? (dh < 0.011 ? SPR.signs[(dh * 9973 | 0) % SPR.signs.length] : dh < 0.025 ? SPR.lamp : SPR.bollard) : bi === 1 ? SPR.cactus : SPR.palm;
      ctx.globalAlpha = A.prop;
      if (dh * 1000 % 2 < 1) { if (l - CX > s.width + 20) ctx.drawImage(s, l - s.width - 10, y); } else if (r < CX + VW - s.width - 20) ctx.drawImage(s, r + 11, y);
    }
    ctx.globalAlpha = 1;
  }
}
/** static bezel: the face is split down the middle and the split sits at the screen edges */
/** a strip of lipid bilayer, 32 wide: a row of heads on each face, two tails each hanging into the middle.
 *  Cached per colour, pose and height (22 for the bridge deck, 12 for a lock wall) */
const bilayers = {};
function bilayer(col, pose, H = 22) {
  const key = col + pose + H; if (bilayers[key]) return bilayers[key];
  const c = document.createElement('canvas'); c.width = 32; c.height = H;
  const g = c.getContext('2d'), P = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); };
  const mix = (a, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const lite = '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(col.slice(i, i + 2), 16)) * 0.45).toString(16).padStart(2, '0')).join('');
  const hr = H > 14 ? 4 : 3, mid = H >> 1;
  for (let face = 0; face < 2; face++) for (let i = 0; i < 8; i++) {
    const x0 = i * 4 + face * 2, sway = Math.round(Math.sin(i * 1.7 + pose * 1.57 + face * 2) * 0.8), up = face === 0;
    const hy = up ? 0 : H - hr;                                            // the polar head: a bead, lit from above
    for (let yy = 0; yy < hr; yy++) for (let xx = 0; xx < 3; xx++) {
      const e = up ? yy : hr - 1 - yy;                                     // 0 at the outer face
      if (e === 0 && xx !== 1) continue;                                   // rounded off: a bead, not a brick
      P((x0 + xx) & 31, hy + yy, e <= 1 && xx < 2 ? lite : e === hr - 1 ? mix(col, 0.72) : col);
    }
    for (let t = 0; t < 2; t++) {                                          // two fatty tails, one kinked (a cis double bond)
      const tx = x0 + t * 2;
      for (let yy = hr; yy < mid; yy++) {
        const d = up ? yy : H - 1 - yy, kink = t === 1 && d > hr + 2 ? sway : 0;
        P((tx + kink) & 31, d, mix(col, 0.62 - (yy - hr) * 0.04));
      }
    }
  }
  return bilayers[key] = c;
}
/** kinesins walking up the inside of the lane walls, heads on the microtubule, cargo held out into the lane */
function drawKinesins() {
  const F = SPR.kinesin, n = F.length;
  ctx.globalAlpha = KINESIN.ALPHA;
  for (const k of G.kins) {
    const c = Math.floor(k.t / KINESIN.CYCLE), p = (k.t / KINESIN.CYCLE) - c, a = k.wy0 + c * 48, y = sy(a);   // drawn double size: 48 px a cycle
    if (y < -40 || y > VH + 140) continue;
    const wall = k.side < 0 ? Math.round(leftAt(a + 24) / 4) * 4 + 3 : Math.round(rightAt(a + 24) / 4) * 4 - 3;
    const [img, ox, oy] = F[Math.min(n - 1, (p * n) | 0)];
    ctx.save(); ctx.translate(wall, y); ctx.transform(0, -1, k.side < 0 ? -1 : 1, 0, 0, 0);   // turned on its side: walking up the screen
    ctx.scale(2, 2); ctx.drawImage(img, -ox, -oy); ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const k of G.kins) {                                       // the warning: a dotted line where the spray will go
    if (k.state !== 'arm') continue;
    const [x, wy] = kinesinCargo(k), y = sy(wy), on = ((G.t * 8) | 0) & 1, far = k.side < 0 ? rightAt(wy) : leftAt(wy);
    for (let px = x, i = 0; k.side < 0 ? px < far : px > far; px -= k.side * 8, i++) if ((i & 1) === on) rect(px - 2, y - 1, 4, 2, COLORS.ENEMY);
    if (on) { drawDisc(x, y, 12 + Math.round((1 - k.armT / KINESIN.WARN) * 5), 3); textO('!', x, y - 26, 3, COLORS.ENEMY, 0.5); }   // the vesicle swells, ready to burst
  }
}
const CARGO = ['#ffd36a', '#7fe8f0', '#c8a8ff'];
/** kinesin cargo in flight: little vesicles of neurotransmitter, outlined pink because they hurt */
function drawCargo() {
  for (const p of G.cargo) {
    const x = Math.round(p.x), y = sy(p.wy), c = CARGO[p.c];
    for (let t = 1; t <= 3; t++) rect(x - Math.sign(p.vx) * t * 5 - 1, y - 1, 2, 2, c);       // a short trail
    rect(x - 6, y - 4, 12, 8, COLORS.ENEMY); rect(x - 4, y - 6, 8, 12, COLORS.ENEMY);
    rect(x - 5, y - 3, 10, 6, c); rect(x - 3, y - 5, 6, 10, c); rect(x - 2, y - 3, 2, 2, FG);
  }
}
function drawHazards(top) {
  // the upper layer goes in two passes, decks then septums: the pool reorders items as others die (sweep swaps the
  // last one into the gap), so a bridge's deck could otherwise be drawn after its septums and paint them out,
  // leaving them invisible but still deadly
  for (let pass = top ? 0 : 1; pass < 2; pass++) drawHazardPass(top, top && pass === 0);
}
function drawHazardPass(top, decksOnly) {
  for (let i = 0; i < hazards.n; i++) {
    const h = hazards.items[i], y = sy(h.wy);
    if (y < -80 || y > VH + 80) continue;
    const upper = h.type === 'deck' || h.type === 'pier';
    if (upper !== top) continue;
    if (top && (h.type === 'deck') !== decksOnly) continue;
    if (h.type === 'barge') {
      const s = SPR.barge[h.len];
      if (h.fake) {       // heat haze: wobbly scanlines
        const x0 = Math.round(h.x - s.width / 2), y0 = y - (s.height >> 1), ph = (G.t * 10) | 0;
        for (let row = ph & 1; row < s.height; row += 2) ctx.drawImage(s, 0, row, s.width, 1, x0 + Math.round(Math.sin(G.t * 7 + row * 0.35) * 2), y0 + row, s.width, 1);
      } else draw(s, h.x, y);
    } else if (h.type === 'sandbar') draw(SPR.sandbar[h.seed % 3], h.x, y);
    else if (h.type === 'debris') draw(SPR[h.kind], h.x, y + Math.round(Math.sin(G.t * 3 + h.seed) * 1));
    else if (h.type === 'gate') {
      // a wall of solid membrane (pink, like the septums: it kills) with a channel protein lining the gap
      const x = Math.round(h.x - h.hw), w = Math.round(h.hw * 2), tile = bilayer('#ff4fa8', 0, 12);
      rect(x - 1, y - 7, w + 2, 14, BG);
      for (let gx = x; gx < x + w; gx += 32) ctx.drawImage(tile, 0, 0, Math.min(32, x + w - gx), 12, gx, y - 6, Math.min(32, x + w - gx), 12);
      const inner = h.side < 0 ? x + w : x;
      draw(SPR.channel, inner + (h.side < 0 ? -3 : 3), y);
    } else if (h.type === 'vine') {
      // an actin filament: two strands of G-actin beads twisting round each other, with Arp2/3 side branches
      const x0 = h.side < 0 ? h.x - h.hw : h.x + h.hw, n = (h.len / 3) | 0;
      for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
        const x = x0 - h.side * k * 3, yy = y + Math.round(Math.sin(k * 0.23 + h.seed) * 3), tw = Math.sin(k * 0.45 + G.t * 0.6);
        for (const s of [1, -1]) {
          if ((s * Math.cos(k * 0.45 + G.t * 0.6) > 0) !== (pass === 1)) continue;   // the far strand first
          rect(x - 1, yy + Math.round(tw * 2.2 * s) - 1, 3, 3, BG);
          rect(x - 1, yy + Math.round(tw * 2.2 * s) - 1, 2, 2, pass ? '#ffc8a0' : '#c8684a');
        }
        if (pass && k % 11 === 6) for (let q = 1; q <= 4; q++) {           // a branch, off at 70 degrees
          const bx = x - h.side * q, by = yy - (k & 1 ? 1 : -1) * q * 2.6;
          rect(bx - 1, by - 1, 3, 3, BG); rect(bx - 1, by - 1, 2, 2, q === 1 ? '#ffd36a' : '#ffb08a');
        }
      }
    } else if (h.type === 'vortex') {
      ctx.fillStyle = FG;
      for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 13; k++) {
        const a = -G.t * 4 + arm * 2.094 + k * 0.42, rad = 3 + k * 2.6, s = k > 8 ? 3 : 2;
        ctx.fillRect(Math.round(h.x + Math.cos(a) * rad), Math.round(y + Math.sin(a) * rad * 0.9), s, s);
      }
    } else if (h.type === 'deck') {
      const l = Math.round(leftAt(h.wy)) - 6, r = Math.round(rightAt(h.wy)) + 6, b = Math.min(3, Math.floor(biomeAt(h.wy)));
      const tile = bilayer(BIOMES.DECK_COLORS[b], ((G.t * 3) | 0) & 3);   // lipids jostle: four poses
      ctx.globalAlpha = 0.75;                                           // a membrane you pass under: kept see-through
      for (let x = l - (((l % 32) + 32) % 32); x < r; x += 32) {
        const sx = Math.max(0, l - x), w = Math.min(32, r - x) - sx;
        if (w > 0) ctx.drawImage(tile, sx, 0, w, 22, x + sx, y - 11, w, 22);
      }
      ctx.globalAlpha = 1;
    } else if (h.type === 'pier') draw(SPR.pier, h.x, y);
  }
}
function drawClouds() {
  for (let i = 0; i < clouds.n; i++) {
    const c = clouds.items[i], y = sy(c.wy), t = c.age / c.life;
    if (c.kind === 'nova') {
      if (c.r < 150) { ctx.globalAlpha = 0.16 * FXA; drawDisc(c.x, y, c.r - 6, 2); ctx.globalAlpha = 1; }   // a faint dither keeps the hit area readable
      drawPulse(c.x, y, c.r, c.id, t >= 0.6, FXA);                            // an expanding shell of protons, thinning as it goes
      continue;
    }
    if (y < -c.r || y > VH + c.r) continue;
    if (c.kind === 'ring') { if (t < 0.85 || ((G.t * 20) & 1)) drawHoop(c.x, y, c.r, G.t, FXA); continue; }      // a C-ring of FliG/M/N subunits, turning
    const sea = G.seaF > 0.5;                                        // at sea, lighter clouds: you can see the fight through them
    if (c.kind === 'poof') { ctx.globalAlpha = 0.25 * FXA; drawDisc(c.x, y, c.r, 2); ctx.globalAlpha = 1; drawStatorPop(c.x, y, c.r, c.id, c.age); continue; }
    if (c.kind === 'puff') {                                         // a burst of lysozyme, tumbling, thinning as it fades
      drawLysoCloud(c.x, y, c.r, c.id, G.t, (t < (sea ? 0.25 : 0.7) ? 1 : 0.45) * FXA);
      continue;
    }
    if (t >= (sea ? 0.3 : 0.65)) { ctx.globalAlpha = 0.25 * FXA; drawDisc(c.x, y, c.r, 2); ctx.globalAlpha = 1; }   // slime: a tangle of biofilm sugar over a faint wash
    drawSlime(c.x, y, c.r, c.id, G.t, (t < (sea ? 0.3 : 0.65) ? 1 : 0.5) * FXA);
  }
}
// lighthouses: a fixed beam from each one points the way to the next (never explained: you work it out)
let beamFill = null;
/** layer 'base': beams and the rocky island; layer 'top': the tower. Anything drawn between the two (the
 *  boss's snake) passes behind the tower but over the ground at its foot */
function drawLights(layer) {
  const L = G.lights; if (!L.length) return;
  const base = layer !== 'top', tower = layer !== 'base';
  if (!beamFill) beamFill = [ditherFill(FG, 0.25), ditherFill(FG, 0.5)];
  for (let i = 0; i < L.length; i++) {
    const h = L[i], nx = L[i + 1], y = sy(h.wy), top = y + 10 - SPR.lighthouse.height, ly = top + 1 + LIGHTHOUSE_LAMP_Y;
    if (nx && base) {
      const a = Math.atan2(-(nx.wy - h.wy), nx.x - h.x);
      for (let k = 0; k < 2; k++) {
        const sp = SEA.BEAM_SPREAD * (k ? 0.45 : 1), len = SEA.BEAM_LEN * (k ? 0.7 : 1);
        ctx.fillStyle = beamFill[k]; ctx.beginPath(); ctx.moveTo(h.x, ly);
        ctx.lineTo(h.x + Math.cos(a - sp) * len, ly + Math.sin(a - sp) * len); ctx.lineTo(h.x + Math.cos(a + sp) * len, ly + Math.sin(a + sp) * len);
        ctx.closePath(); ctx.fill();
      }
    }
    if (y < -40 || top > VH + 40 || h.x < CX - 80 || h.x > CX + VW + 80) continue;
    if (base) {
    drawDisc(h.x, y + 14, 46, 2); drawDisc(h.x, y + 12, 36, 1);                 // surf and rock
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + h.x, rr = 18 + (hash(k * 31 + (h.wy | 0)) * 10 | 0); rect(h.x + Math.cos(a) * rr - 4, y + 10 + Math.sin(a) * rr * 0.6 - 3, 8, 6, BG); rect(h.x + Math.cos(a) * rr - 3, y + 10 + Math.sin(a) * rr * 0.6 - 2, 6, 3, FG); }
    }
    if (!tower) continue;
    if (((G.t * 3) | 0) & 1) drawDisc(h.x, ly, 16, 3);                    // the lamp pulses
    draw(MOLSPR.synthase ? MOLSPR.synthase[((G.t * 10) | 0) % MOLSPR.synthase.length] : SPR.lighthouse, h.x, top + SPR.lighthouse.height / 2);   // a turning ATP synthase
    if (h.visited) textO(':(', h.x, y + 30, 2, FG, 0.5);
  }
}
function drawPickups() {
  for (let i = 0; i < vapes.n; i++) {
    const v = vapes.items[i], y = sy(v.wy);
    if (y < -20 || y > VH + 20) continue;
    if (v.kind === 'tea') { draw(SPR.tea, v.x, y + Math.round(Math.sin(G.t * 4 + v.ang) * 1.5)); continue; }
    if (v.kind === 'cash') { draw(SPR.cash, v.x, y + Math.round(Math.sin(G.t * 5 + v.ang) * 1.5)); continue; }
    const fr = v.kind === 'big' ? SPR.bigVape : SPR.vape;
    draw(fr[((v.ang / 6.283 * 16) | 0) & 15], v.x, y);
  }
}
/** phages on the shore: drifting in (their shadow growing where they will land), planting their legs, contracting,
 *  and pumping a strand of DNA into the river. Tails point at the water */
function drawLanders() {
  if (!G.landers || !G.landers.length || !PHAGE.float) return;
  const D = LANDERS;
  for (const L of G.landers) {
    const y = sy(L.wy); if (y < -140 || y > VH + 60) continue;
    const edge = L.side < 0 ? leftAt(L.wy) : rightAt(L.wy), ang = L.side < 0 ? -Math.PI / 2 : Math.PI / 2;
    const fx = edge + L.side * (PHAGE.tip - 4), t = L.t;                       // centre, so its feet grip the bank's edge
    let spr, x = fx, yy = y, a = ang, k = 1;
    if (t < D.FALL) {
      const u = t / D.FALL, e = 1 - (1 - u) * (1 - u);
      drawDisc(edge + L.side * 6, y, 3 + Math.round(9 * u), u > 0.75 ? 1 : 2);            // its shadow on the bank
      x = fx + L.side * (1 - e) * 80 + Math.sin(t * 2.3 + L.seed) * 6 * (1 - e);
      yy = y - (1 - e) * 110 + Math.cos(t * 1.7 + L.seed) * 5 * (1 - e);
      a = ang * e + Math.sin(t * 1.9 + L.seed) * 0.35 * (1 - e);
      k = 1 + (1 - e) * 0.7;                                                     // nearer the eye while it's high up
      spr = PHAGE.float[((G.t * 7 + L.seed) | 0) % PHAGE.float.length];
    } else if (t < D.FALL + D.LAND) spr = PHAGE.land[Math.min(4, ((t - D.FALL) / D.LAND * 5) | 0)];
    else if (t < D.FALL + D.LAND + D.INJECT) {
      const u = (t - D.FALL - D.LAND) / D.INJECT;
      spr = PHAGE.inject[Math.min(5, (u * 8) | 0)];
      const len = Math.round(u * 46), dir = -L.side;                              // the DNA going in
      for (let i = 2; i < len; i++) {
        const wob = Math.round(Math.sin(i * 0.55 - G.t * 18) * 2 * Math.min(1, i / 8));
        rect(edge + dir * i, y + wob, 1, 1, i % 3 ? GINGER : FG); rect(edge + dir * i, y + wob + 1, 1, 1, '#7a4f00');
      }
      if (u > 0.85 && ((G.t * 20) & 1)) drawDisc(edge + dir * len, y, 6, 3);
    } else spr = PHAGE.spent[0];
    ctx.save(); ctx.translate(Math.round(x), Math.round(yy)); ctx.rotate(a); if (k !== 1) ctx.scale(k, k);
    ctx.drawImage(spr, -(spr.width >> 1), -(spr.height >> 1)); ctx.restore();
  }
}
function drawEnemies() {
  for (let i = 0; i < enemies.n; i++) {
    const e = enemies.items[i], y = sy(e.wy);
    if (y < -24 || y > VH + 24) continue;
    const s = SPR[e.type], bob = e.type === 'mozzie' || e.type === 'gull' ? 0 : Math.round(Math.sin(G.t * 6 + e.seed) * 1);
    if (e.elite) { drawElite(e, s, y + bob); continue; }
    if (e.type !== 'cutter' && e.type !== 'gull') { const hs = haloOf(s); ctx.drawImage(hs, Math.round(e.x - hs.width / 2), Math.round(y + bob - hs.height / 2)); }   // a black edge cuts it out of the fog
    if (e.flash > 0) drawDisc(e.x, y, e.r + 2, 0);
    else if (e.type === 'puffer' && e.inflate > 0) { const k = e.r / 7; ctx.drawImage(s, Math.round(e.x - s.width * k / 2), Math.round(y + bob - s.height * k / 2), Math.round(s.width * k), Math.round(s.height * k)); }
    else if (e.type === 'cutter') drawRot(s, e.x, y, Math.atan2(e.hx || 0, e.hy || 1));
    else if (e.type === 'gull') { ctx.save(); ctx.translate(Math.round(e.x), y); ctx.rotate(Math.atan2(-e.vwy, e.vx) - Math.PI / 2); ctx.drawImage(s, -(s.width >> 1), -(s.height >> 1)); ctx.restore(); }
    else draw(s, e.x, y + bob);
  }
}
const halos = new Map();
function haloOf(s) { let h = halos.get(s); if (!h) { h = halo(s, 2); halos.set(s, h); } return h; }
/** corner brackets round a box: the shape that says 'this one matters' */
function brackets(x, y, hw, hh, c, k = 4) {
  x = Math.round(x); y = Math.round(y); hw = Math.round(hw); hh = Math.round(hh);
  for (const [sx, sy2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x + sx * hw, cy = y + sy2 * hh;
    rect(sx < 0 ? cx : cx - k + 1, cy - (sy2 < 0 ? 0 : 1), k, 2, c); rect(cx - (sx < 0 ? 0 : 1), sy2 < 0 ? cy : cy - k + 1, 2, k, c);
  }
}
/** OVERDRIVE elites: twice the size, a black outline, blinking pink brackets and a health bar */
function drawElite(e, s, y) {
  const k = e.scale, w = Math.round(s.width * k), h = Math.round(s.height * k), hs = haloOf(s);
  ctx.drawImage(hs, Math.round(e.x - hs.width * k / 2), Math.round(y - hs.height * k / 2), Math.round(hs.width * k), Math.round(hs.height * k));
  ctx.drawImage(s, Math.round(e.x - w / 2), Math.round(y - h / 2), w, h);   // always drawn: it soaks up fire for seconds, a flash would hide it
  const R = e.r + 5;
  brackets(e.x, y, R, R, e.flash > 0 || ((G.t * 5) | 0) & 1 ? FG : COLORS.ENEMY, 6);
  const f = Math.max(0, e.hp / e.maxHp), bw = Math.round(R * 2);
  rect(e.x - R, y - R - 7, bw, 4, BG); rect(e.x - R + 1, y - R - 6, Math.max(1, Math.round((bw - 2) * f)), 2, COLORS.ENEMY);
}
/** the obstacles in your way: anything solid or harmful in your column, up ahead, gets pink brackets, blinking
 *  faster as it closes in. The river scrolls fast and the fight gets busy: this is what you must not miss */
const WARN = { barge: 1, pier: 1, gate: 1, debris: 1, sandbar: 1, vortex: 1 };
function drawWarnings() {
  if (G.dead || G.seaF > 0.5) return;
  for (let i = 0; i < hazards.n; i++) {
    const h = hazards.items[i]; if (!WARN[h.type]) continue;
    const dy = h.wy - G.dist, near = 1 - dy / 320;
    if (dy < -h.hh || near <= 0) continue;
    const hw = h.type === 'vortex' ? 14 : h.hw, hh = h.type === 'vortex' ? 14 : h.hh;
    if (Math.abs(h.x - G.px) > hw + 22) continue;
    if (((G.t * (4 + near * 10)) | 0) & 1) continue;
    brackets(h.x, sy(h.wy), hw + 3, hh + 3, COLORS.ENEMY, 5);
  }
}
// killer whales: a blinking dotted warning along the path, then the pod sweeps through, surfacing and diving
function drawRot(s, x, y, a) {
  if (!a) { draw(s, x, y); return; }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a); ctx.drawImage(s, -(s.width >> 1), -(s.height >> 1)); ctx.restore();
}
function drawPods() {
  if (!G.pods || !G.pods.length) return;
  for (const pod of G.pods) {
    const cx = pod.ax, cy = pod.ay;
    if (pod.t < SEA.ORCA_WARN + 0.35) {                                    // the warning: ripples along the line, ! where they come from
      const on = ((pod.t * 8) | 0) & 1;
      for (let s = 0; s <= pod.L; s += 12) {
        const f = s / pod.L, ux = (pod.x1 - pod.x0) / pod.L, uy = (pod.y1 - pod.y0) / pod.L, b = Math.sin(f * Math.PI) * pod.arc;
        const x = cx + pod.x0 + (pod.x1 - pod.x0) * f - uy * b, y = sy(cy + pod.y0 + (pod.y1 - pod.y0) * f + ux * b);
        if (((s / 12) & 1) === on) rect(x - 3, y - 1, 6, 2, COLORS.ENEMY);
      }
      const ex = Math.max(CX + 14, Math.min(CX + VW - 14, cx + pod.x0)), ey = Math.max(40, Math.min(VH - 90, sy(cy + pod.y0)));
      if (on) textO('!', ex, ey - 8, 4, COLORS.ENEMY, 0.5);
    }
    for (let i = pod.n - 1; i >= 0; i--) {
      const o = orcaAt(pod, i); if (!o) continue;
      const y = sy(o.wy);
      const left = Math.cos(o.ang) < 0;
      ctx.save(); ctx.translate(Math.round(o.x), y); ctx.rotate(-o.ang); if (left) ctx.scale(1, -1);   // side-on, belly always down
      if (o.up) { const s = SPR.orca[((G.t / 0.55 * SPR.orca.length + i * 5) | 0) % SPR.orca.length]; ctx.drawImage(s, -(s.width >> 1), -(s.height >> 1)); }   // striding fast: it can't be stopped
      else { const s = SPR.orcaShadow[((G.t / 0.9 * SPR.orcaShadow.length + i * 5) | 0) % SPR.orcaShadow.length]; ctx.drawImage(s, -(s.width >> 1), -(s.height >> 1)); }   // the dark shape under the surface: the kinesin, out of focus, still walking...
      ctx.restore();
      if (!o.up) {                                                      // ...and the fin slicing through it
        const f = SPR.orcaFin; ctx.save(); ctx.translate(Math.round(o.x), y - 6); if (left) ctx.scale(-1, 1);
        ctx.drawImage(f, -(f.width >> 1) + 4, -f.height); ctx.restore();
        if (((G.t * 10 + i) | 0) & 1) rect(o.x - 10, y - 5, 20, 1, FG);           // a little bow wave
      }
    }
  }
}
function drawFx() {
  for (let i = 0; i < parts.n; i++) {
    const p = parts.items[i], y = sy(p.wy);
    if (p.spr === 3) drawVent(p.x, y, p.size, (p.vid ??= (Math.random() * 1e6) | 0), p.age / p.life);   // a vented puff of protons
    else if (p.spr) { const fr = p.spr === 2 ? SPR.bigVape : SPR.vape; draw(fr[((p.age * 70) | 0) & 15], p.x, y); }
    else rect(p.x, y, p.size, p.size);
  }
  for (let i = 0; i < floaters.n; i++) {
    const f = floaters.items[i];
    if (f.age > f.life * 0.75 && ((f.age * 30) & 1)) continue;
    textO(f.txt, f.x, sy(f.wy) - 14, f.scale, FG, 0.5);
  }
}

/** mode: 'full' = everything, 'menu' = just water, banks and an idle kayak */
export function drawWorld(mode = 'full') {
  const Z = mode === 'full' ? G.zoom || 1 : 1;                           // at sea the camera pulls back
  VW = W / Z; VH = view.H / Z;
  PY = Math.round(VH * playerY() / view.H); D = Math.round(G.dist + (mode === 'full' ? G.camY || 0 : 0)); KY = sy(G.dist);
  CX = mode === 'full' ? Math.round((G.camX || 0) + (W - VW) / 2) : 0;
  const lo = D - (VH - PY), hi = D + PY;
  rect(0, 0, W, view.H, BG);
  ctx.save();
  if (Z !== 1) ctx.scale(Z, Z);
  if (G.shake > 0.3) ctx.translate(Math.round((Math.random() - 0.5) * G.shake * 2), Math.round((Math.random() - 0.5) * G.shake * 2));
  ctx.translate(-CX, 0);
  ctx.fillStyle = FG; drawWater(lo, hi);
  const full = mode === 'full';
  hudShown = full;
  // your own weapons go underneath everything that can hurt you, and thin out (fewer molecules per cloud) as the build grows, so obstacles and enemies
  // always read on top of them however stacked the build is
  const bp = full ? buildPower() : 0;
  FXA = 1 - Math.min(1, Math.max(0, (bp - 12) / (OVERDRIVE.FX_POWER - 12))) * (1 - OVERDRIVE.FX_MIN);
  if (full) {
    drawClouds();
    if (!G.boss) { for (const o of orbs) { const f = statorFrames(Math.min(o.r, 10))[((G.t * 16) | 0) & 7]; ctx.drawImage(f, Math.round(o.x - f.width / 2), Math.round(sy(o.wy) - f.height / 2)); } }   // stators: MotA5 spinning on MotB
    drawHazards(false);
  }
  drawBanks(lo, hi);
  if (full) {
    drawKinesins();
    drawBoss(sy); drawLights('base'); drawBossTop(sy); drawLights('top'); drawPickups(); drawLanders(); drawEnemies(); drawCargo(); drawPods();
    for (const sh of G.shots) { const y = sy(sh.wy); rect(sh.x - sh.vx * 0.05 - 2, y + sh.vy * 0.05 - 2, 4, 4, '#7a1010'); rect(sh.x - 5, y - 5, 10, 10, '#000'); rect(sh.x - 4, y - 4, 8, 8, COLORS.ENEMY); rect(sh.x - 2, y - 2, 4, 4, GINGER); rect(sh.x - 1, y - 1, 2, 2, FG); }   // DNA darts from jumbo phages
    drawWarnings();
  }
  const hd = Math.round((G.heading || 0) / (Math.PI / 16)) * (Math.PI / 16);     // 32 headings: crisp pixels, smooth enough to feel analog
  const me = cellSprite(G) || SPR.kayak[G.paddle], meHalo = cellSprite(G, true) || SPR.kayakHalo[G.paddle];   // the bacterium, its motor evolving with level
  if (full && !G.dead && shopLvl('immunity')) {             // Zorya defence: a capsule of sugar beads, behind the cell, filling as it recharges
    const cd = IMMUNITY.COOLDOWN[shopLvl('immunity') - 1];
    drawCapsule(G.px, KY, IMMUNITY.RADIUS + 3, G.shieldT <= 0 ? 1 : 1 - G.shieldT / cd, G.t);
  }
  if (full && !G.dead) drawRot(meHalo, G.px, KY, hd);   // keep her readable inside the fog: a black edge hugging her shape
  if (full && G.dashT > 0 && !G.dead) {                       // dash: afterimages streaming behind her
    for (let k = 3; k >= 1; k--) { ctx.globalAlpha = 0.5 - k * 0.12; drawRot(me, G.px - Math.sin(G.dashA) * k * 11, KY + Math.cos(G.dashA) * k * 11, hd); }
    ctx.globalAlpha = 1;
  }
  if (G.flipT > 0 && !G.dead) {                              // capsized: she spins
    drawRot(me, G.px, KY, hd + (1 - G.flipT / 0.8) * Math.PI * 2);
  } else if (!G.dead && !(full && G.inv > 0 && ((G.t * 14) & 1))) drawRot(me, G.px, KY, hd);
  if (full) drawHazards(true);
  drawFx();
  if (full && DEV.hitbox) {                                   // developer: show the real collision shapes
    const R = COLORS.ENEMY, ring = (x, y, r, c) => { ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.max(1, r), 0, 6.283); ctx.stroke(); };
    box(G.px - PLAYER.HIT_W, KY - PLAYER.HIT_H, PLAYER.HIT_W * 2, PLAYER.HIT_H * 2, R);
    ring(G.px, KY, PLAYER.PICKUP_R, COLORS.VAPE); ring(G.px, KY, PLAYER.MAGNET_R * (S.magnet || 1), '#3a6a8a');
    for (let i = 0; i < enemies.n; i++) { const e = enemies.items[i]; ring(e.x, sy(e.wy), e.r, R); }
    for (let i = 0; i < hazards.n; i++) { const h = hazards.items[i]; if (h.hw) box(h.x - h.hw, sy(h.wy) - h.hh, h.hw * 2, h.hh * 2, GINGER); }
    for (const h of G.lights || []) ring(h.x, sy(h.wy), SEA.LIGHT_R, GINGER);
  }
  if (full && G.burst > 22) {
    const n = Math.min(16, G.burst / 7) * JUICE.SPEED_FX, k = (G.t * 24) | 0;
    for (let i = 0; i < n; i++) rect(CX + hash(i * 13 + k * 7) * VW, hash(i * 29 + k * 3) * VH, 1, (20 + G.burst / 4) * JUICE.SPEED_FX);
  }
  ctx.restore();
  if (G.flash > 0) dither(0, 0, W, view.H);
}

function fit(str, w, max) { let sc = max; while (sc > 1 && textW(str, sc) > w - 6) sc--; return sc; }
function stat(x, w, y0, value, label) {
  box(x, y0 + 12, w, 52); box(x + 2, y0 + 14, w - 4, 48, FG, 1);
  const sc = fit(value, w - 6, 4);
  text(value, x + w / 2, y0 + 19 + (20 - sc * 5) / 2, sc, FG, 0.5);
  text(label, x + w / 2, y0 + 47, 2, FG, 0.5);
}
/** Status bar across the bottom: everything about the player lives down here. */
export function drawHud() {
  const H = view.H, y0 = H - BAR_H;
  rect(0, y0, W, BAR_H, BG); rect(0, y0, W, 2);
  // XP strip
  box(3, y0 + 4, W - 6, 7); rect(5, y0 + 6, Math.round((W - 10) * Math.min(1, G.xp / G.xpNeed)), 3);
  const frac = G.maxHp ? Math.max(0, G.hp) / G.maxHp : 0, pct = Math.max(0, Math.round(G.hp / PLAYER.HP * 100));
  stat(0, 92, y0, String(G.vapes), 'PROTONS');
  stat(92, 78, y0, pct + '%', 'HEALTH');
  stat(214, 68, y0, String(G.cash), 'SUGAR');
  box(282, y0 + 12, 78, 52); box(284, y0 + 14, 74, 48, FG, 1);
  text('LV ' + G.level, 321, y0 + 20, 3, FG, 0.5);
  text(metres() + 'µM', 321, y0 + 42, fit(metres() + 'µM', 72, 3), FG, 0.5);
  // the face
  box(170, y0 + 12, 44, 52);
  const tier = frac > 0.8 ? 0 : frac > 0.6 ? 1 : frac > 0.4 ? 2 : frac > 0.2 ? 3 : 4;
  const look = hash((G.t / 1.1) | 0);
  const mode = G.dead || G.hp <= 0 ? 'dead' : G.hurtT > 0 ? 'ouch' : G.dragT > VAPING.EXHALE ? 'drag' : G.dragT > 0 ? 'puff' : G.grinT > 0 ? 'grin' : look < 0.25 ? 'l' : look < 0.5 ? 'r' : 'c';
  const jolt = G.hurtT > 0.35 ? Math.round(Math.sin(G.t * 60) * 2) : 0;
  ctx.drawImage(face(tier, mode), 174 + jolt, y0 + 17);
  if (G.hurtT > 0.45 && ((G.t * 20) & 1)) box(171, y0 + 13, 42, 50, FG, 3);          // hit flash, palette-safe
  // pause button stays up top, out of the thumbs' way
  rect(W - 28, 6, 22, 22, BG); box(W - 28, 6, 22, 22, FG, 2); rect(W - 21, 12, 3, 10); rect(W - 16, 12, 3, 10);
  if (G.bannerT > 0 && !(G.bannerT < 0.8 && ((G.t * 12) & 1))) G.banner.split('\n').forEach((l, i) => textO(l, W / 2, H * 0.2 + i * 24, i ? 2 : fit(l, W, 3), FG, 0.5));
  if (G.od && !G.boss) {                                                     // OVERDRIVE: tier, and how long until the next
    const lbl = 'OVERDRIVE ' + G.od, tw = textW(lbl, 2) + 10;
    rect(4, 6, tw, 22, BG); box(4, 6, tw, 22, COLORS.ENEMY, 2);
    text(lbl, 9, 10, 2, FG); rect(8, 22, Math.round((tw - 8) * G.odT / OVERDRIVE.TIER_EVERY), 2, COLORS.ENEMY);
    if (save.bestOd) text('BEST ' + save.bestOd, 6, 32, 1, FG);
  }
  drawStick();
  bossHud(W);
  if (save.runs < 2 && G.t < 6 && !G.dead && G.seaF < 0.5 && ((G.t * 3) & 1)) {
    textO('< TAP', 28, PY + 70, 2); textO('TAP >', W - 28, PY + 70, 2, FG, 1);
  }
  devOverlay();
}
/** the open-water analog stick: a dotted ring where your thumb landed, a knob that follows it,
 *  and a ginger pointer showing which way she's paddling. Before you touch, a ghost of it pulses. */
let stickA = 0;
function drawStick() {
  const sea = G.mode === 'play' && G.seaF > 0.5 && !G.dead;
  stickA = Math.max(0, Math.min(1, stickA + (sea && stick.on ? 0.25 : -0.12)));
  if (!sea) return;
  const ghost = !stick.on && G.seaT < 8 && !G.boss, a = stick.on ? stickA : ghost ? 0.5 + 0.5 * Math.sin(G.t * 4) : 0;
  if (a <= 0.05 && !stick.on) return;
  const R = STICK_R, ox = stick.on ? stick.ox : W / 2, oy = stick.on ? stick.oy : view.H - BAR_H - 70;
  const mv = stick.on ? moveVector() : { x: Math.sin(G.t * 1.7) * 0.8, y: Math.cos(G.t * 1.7) * 0.8 };
  const kx = ox + mv.x * R, ky = oy - mv.y * R, n = 28;
  ctx.globalAlpha = Math.max(0.25, a);
  ctx.fillStyle = BG;                                                                   // a clean dotted ring, nothing cloud-like
  for (let i = 0; i < n; i++) { const t = i / n * 6.283; ctx.fillRect(Math.round(ox + Math.cos(t) * R) - 2, Math.round(oy + Math.sin(t) * R) - 2, 4, 4); }
  for (let i = 0; i < n; i++) { const t = i / n * 6.283, big = i % 7 === 0; ctx.fillStyle = big ? GINGER : FG; ctx.fillRect(Math.round(ox + Math.cos(t) * R) - 1, Math.round(oy + Math.sin(t) * R) - 1, big ? 3 : 2, big ? 3 : 2); }
  rect(ox - 4, oy, 9, 1, FG); rect(ox, oy - 4, 1, 9, FG);                                // centre mark
  const ready = 1 - (G.dashCd || 0) / SEA.DASH_CD, dn = 20;                               // dash meter: an inner ring that fills ginger
  for (let i = 0; i < dn; i++) { const t = -1.571 + i / dn * 6.283, on = i < ready * dn; if (on || ((i & 1) === 0)) rect(Math.round(ox + Math.cos(t) * (R - 9)) - 1, Math.round(oy + Math.sin(t) * (R - 9)) - 1, 2, 2, on ? (ready >= 1 ? GINGER : FG) : '#444'); }
  const m = Math.hypot(mv.x, mv.y);
  if (m > 0.05) {                                                                       // ginger pointer on the rim
    const ang = Math.atan2(-mv.y, mv.x);
    for (let k = -2; k <= 2; k++) { const t = ang + k * 0.09; rect(Math.round(ox + Math.cos(t) * (R + 5)) - 2, Math.round(oy + Math.sin(t) * (R + 5)) - 2, 4, 4, GINGER); }
    for (let s = 6; s < m * R; s += 5) rect(Math.round(ox + mv.x / m * s) - 1, Math.round(oy - mv.y / m * s) - 1, 2, 2, FG);   // the throw
  }
  drawDisc(kx, ky, 15, 0); drawDisc(kx, ky, 15, 3); drawDisc(kx, ky, 6, 1);              // the knob
  rect(Math.round(kx) - 2, Math.round(ky) - 2, 4, 4, GINGER);
  ctx.globalAlpha = 1;
  if (ghost && ((G.t * 2) & 1)) { textO('DRAG TO SWIM', W / 2, oy + R + 12, 2, FG, 0.5); textO('TAP TO DASH', W / 2, oy + R + 26, 2, GINGER, 0.5); }
}
export const PAUSE_RECT = { x: W - 48, y: 0, w: 48, h: 44 };   // generous: thumbs are big
