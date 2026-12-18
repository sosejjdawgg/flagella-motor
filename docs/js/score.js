// FLAGELLANS: the adaptive in-game score.
//
// A small 16-bit sound chip in Web Audio, in the spirit of the consoles of the early 90s:
//   - every instrument is a short sample, built here from maths, at 32 kHz, then squeezed through BRR
//     (the 4-bit ADPCM those chips stored samples in) and decoded again, so it carries the same grain;
//   - looped instruments are a few waveform cycles long and are pitched by playback rate, like the real thing;
//   - a stereo echo with a filter in its feedback loop (the chip's echo + FIR) washes the quiet parts;
//   - output is softened above ~11 kHz, like the chip's interpolation and DAC.
//
// The music is written to sound like the FLAGELLANS tapes: a low choir drone, a pocket-watch tick that speeds
// up, the faint pulsing tone, glass "pings", a tone that rises forever and deep brass hits, under tape hiss
// and a 50 Hz mains hum.
//
// It adapts, all the time, to a "mood" the game hands it every frame (see moodOf in main.js):
//   i      intensity 0-1 (speed, nearby threats, distance)  -> layers fade in: pulse, bass, drums, lead
//   d      danger 0-1 (low health)                          -> emergency: tritone chords, alarm, heartbeat, tunnel hearing
//   gear   0-6 permanent engine upgrades                    -> not just faster: new parts and grooves unlock
//   power  0-1 how strong the build is (damage)             -> heavier drums, more brass
//   shop   other permanent upgrades                         -> thicker choir, shimmer, wider echo
//   biome, od, boss, dead, level, menu                      -> key changes, stingers and transitions
// Changes ease in over seconds and land on beat, bar or phrase boundaries, so it never lurches.
//
// createScore(ac, out) works on any BaseAudioContext, so tools/score_preview.cjs can render it offline.

const SR = 32000;

// ---- samples ---------------------------------------------------------------------------------------------------------
// BRR: blocks of 16 samples, a 4-bit residual each, a shift and one of four predictors per block
const BRR_F = [[0, 0], [15 / 16, 0], [61 / 32, -15 / 16], [115 / 64, -13 / 16]];
function brr(x) {
  const out = new Float32Array(x.length);
  let p1 = 0, p2 = 0;
  for (let b = 0; b < x.length; b += 16) {
    let best = null, bestErr = Infinity;
    for (let f = 0; f < 4; f++) {
      for (let sh = 0; sh <= 12; sh++) {
        let q1 = p1, q2 = p2, err = 0; const dec = [];
        const step = Math.pow(2, sh) / 2;
        for (let i = b; i < b + 16 && i < x.length; i++) {
          const pred = q1 * BRR_F[f][0] + q2 * BRR_F[f][1], target = x[i] * 26000;
          const n = Math.max(-8, Math.min(7, Math.round((target - pred) / step)));
          const v = Math.max(-32768, Math.min(32767, Math.round(n * step + pred)));
          err += (v - target) * (v - target); dec.push(v); q2 = q1; q1 = v;
          if (err > bestErr) break;
        }
        if (err < bestErr) { bestErr = err; best = dec; }
      }
    }
    for (let i = 0; i < best.length; i++) out[b + i] = best[i] / 26000;
    p1 = best[best.length - 1]; p2 = best[best.length - 2] ?? p1;
  }
  return out;
}
const norm = (a, peak = 0.95) => { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < a.length; i++) a[i] *= peak / m; return a; };
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** a looped instrument: `periods` cycles in `len` samples (a multiple of 16), harmonics from amp(h, hz) */
function loopWave(periods, len, amp, maxHz = 14000) {
  const base = periods * SR / len, a = new Float32Array(len);
  for (let h = 1; h * base < maxHz; h++) {
    const k = amp(h, h * base); if (!k) continue;
    const ph = rand() * 6.283, w = 6.283185 * h * periods / len;
    for (let i = 0; i < len; i++) a[i] += k * Math.sin(w * i + ph);
  }
  norm(a);
  const twice = new Float32Array(len * 2); twice.set(a); twice.set(a, len);   // encode twice so the predictor settles
  return { data: brr(twice).slice(len), base, loop: true };
}
function oneShot(sec, fn, base = 1) {
  const n = Math.ceil(sec * SR / 16) * 16, a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fn(i / SR, i);
  return { data: brr(norm(a)), base, loop: false };
}
const formant = (f, c, bw) => Math.exp(-(((f - c) / bw) ** 2));

function makeSamples() {
  seed = 7;
  const S = {};
  // the choir: a dark "ooh", formants at 400 and 800 Hz
  S.choir = loopWave(8, 1024, (h, f) => (formant(f, 400, 160) + 0.55 * formant(f, 820, 230) + 0.12 * formant(f, 2600, 400)) / Math.sqrt(h) + 0.02 / h);
  S.string = loopWave(4, 512, (h) => Math.exp(-h / 28) / h);
  S.saw = loopWave(4, 512, (h) => 1 / h);      // the analog-synth saw: pads, sequenced bass, lead
  S.pulse = loopWave(2, 256, (h) => Math.abs(Math.sin(Math.PI * h * 0.25)) / h);
  S.pulseHi = loopWave(2, 256, (h) => Math.abs(Math.sin(Math.PI * h * 0.25)) / h, 4000);   // band-limited, for playing high without aliasing
  S.sine = loopWave(1, 128, (h) => (h === 1 ? 1 : h === 2 ? 0.06 : h === 3 ? 0.03 : 0));
  S.bass = loopWave(2, 256, (h) => (h < 24 ? 1 / Math.pow(h, 1.25) * (h % 2 ? 1 : 0.6) : 0));
  S.hum = loopWave(1, 640, (h) => (h > 60 ? 0 : (h === 2 ? 1 : h === 1 ? 0.5 : h === 3 ? 0.6 : 0.25 / h)));   // 50 Hz mains, buzzing at 100
  { // tape hiss: a second of soft, slightly dark noise
    const n = 32000, a = new Float32Array(n); let lp = 0;
    for (let i = 0; i < n; i++) { lp += (rand() * 2 - 1 - lp) * 0.35; a[i] = lp; }
    S.hiss = { data: brr(norm(a)), base: 1, loop: true };
  }
  // glass ping: inharmonic partials, the high ones die first
  S.glass = oneShot(2.4, (t) => {
    const e = Math.min(1, t / 0.002);
    return e * (Math.sin(6.283 * 500 * t) * Math.exp(-t * 2.2) + 0.35 * Math.sin(6.283 * 500 * 2.76 * t) * Math.exp(-t * 5)
      + 0.18 * Math.sin(6.283 * 500 * 5.4 * t) * Math.exp(-t * 9) + 0.08 * Math.sin(6.283 * 500 * 8.93 * t) * Math.exp(-t * 16));
  }, 500);
  { // brass hit: three detuned saws through a brightness envelope (the big low "BRAAM")
    // (a two-pole low-pass whose cutoff swells open and closes again, run over three naive saws)
    const base = 73.42, sec = 3.2, n = Math.ceil(sec * SR / 16) * 16, a = new Float32Array(n), dets = [1, 1.004, 0.996], ph = [0, 0.3, 0.6];
    let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR; let x = 0;
      for (let k = 0; k < 3; k++) { ph[k] = (ph[k] + base * dets[k] / SR) % 1; x += 2 * ph[k] - 1; }
      const fc = 120 + 2600 * Math.min(1, t / 0.12) * Math.exp(-t * 1.1), g = 1 - Math.exp(-6.283 * fc / SR);
      y1 += (x - y1) * g; y2 += (y1 - y2) * g;
      a[i] = Math.tanh(y2 * 1.2) * Math.min(1, t / 0.03) * Math.exp(-t * 0.9);
    }
    S.brass = { data: brr(norm(a)), base, loop: false };
  }
  S.tick = oneShot(0.07, (t) => (t < 0.0015 ? (rand() * 2 - 1) * 0.8 : 0) + Math.sin(6.283 * 3100 * t) * Math.exp(-t * 160) * 0.7 + Math.sin(6.283 * 1250 * t) * Math.exp(-t * 90) * 0.5);
  S.kick = oneShot(0.45, (t) => { const ph = 6.283 * (45 * t + (150 - 45) / 26 * (1 - Math.exp(-t * 26))); return Math.sin(ph) * Math.exp(-t * 7) + (t < 0.004 ? (rand() - 0.5) * 0.6 : 0); });
  { let lp = 0; S.snare = oneShot(0.28, (t) => { const n = rand() * 2 - 1; lp += (n - lp) * 0.6; return (n - lp * 0.5) * Math.exp(-t * 17) * 0.8 + Math.sin(6.283 * 185 * t) * Math.exp(-t * 28) * 0.6; }); }
  { let prev = 0; S.hat = oneShot(0.09, (t) => { const n = rand() * 2 - 1, v = n - prev; prev = n; return v * Math.exp(-t * 55); }); }
  // heartbeat: a thump high enough for phone speakers, with a soft knock on top so it reads on any speaker
  S.heart = oneShot(0.4, (t) => { const ph = 6.283 * (55 * t + (110 - 55) / 18 * (1 - Math.exp(-t * 18))); return Math.sin(ph) * Math.min(1, t / 0.006) * Math.exp(-t * 9) + 0.15 * Math.sin(6.283 * 1400 * t) * Math.exp(-t * 120); });
  return S;
}

// ---- the music ---------------------------------------------------------------------------------------------------------
const CH = { m: [0, 3, 7], M: [0, 4, 7], d: [0, 3, 6] };
// one chord per bar, four bars a phrase; [root in semitones above the key, quality]
const PROGS = {
  calm:   [[0, 'm'], [8, 'M'], [5, 'm'], [1, 'M']],    // i  bVI  iv  bII   (the Neapolitan keeps it uneasy)
  move:   [[0, 'm'], [8, 'M'], [3, 'M'], [7, 'M']],    // i  bVI  bIII  V
  drive:  [[0, 'm'], [10, 'M'], [8, 'M'], [7, 'M']],   // i  bVII  bVI  V  (the full-engine climb)
  danger: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'd']],    // i  bII  i  tritone
  boss:   [[0, 'm'], [1, 'M'], [8, 'M'], [7, 'M']],
};
// the FLAGELLANS motif: A D F E . C# D (in D), then an answer. [16th step in the bar, semitones above the key, length in 16ths]
const MOTIF = [
  [[0, 7, 2], [2, 12, 2], [4, 15, 2], [6, 14, 4], [10, 13, 2], [12, 14, 4]],
  [[0, 15, 8], [8, 14, 4], [12, 12, 4]],
  [[0, 7, 2], [2, 12, 2], [4, 15, 2], [6, 19, 4], [10, 18, 2], [12, 19, 4]],
  [[0, 20, 8], [8, 19, 4], [12, 15, 2], [14, 14, 2]],
];
const SCALE = [0, 1, 3, 5, 7, 8, 10];               // D phrygian-ish: the flat second does the haunting
const BIOME_KEY = [0, 1, 5, -2];                      // cytoplasm D, cell wall Eb, neuron G, open medium C
const BASS = {
  walk:  [0, null, null, null, 0, null, null, null, 12, null, null, null, 0, null, 10, null],
  eight: [0, null, 0, null, 12, null, 0, null, 0, null, 0, null, 10, null, 12, null],
  drive: [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 10, 0, 12, 7],
};
const hzOf = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sm = (v, lo, hi) => clamp01((v - lo) / (hi - lo));                    // a soft threshold
/** k hits spread as evenly as possible over n steps (a Euclidean rhythm) */
const euclid = (k, n, s) => k > 0 && Math.floor(((s + 1) * k) / n) !== Math.floor((s * k) / n);

let SAMPLES = null;
const bufCache = new WeakMap();
/** build the samples ahead of time (about 0.2-1 s of maths), so the first music frame doesn't stall */
export function warmScore() { if (!SAMPLES) SAMPLES = makeSamples(); }

// Arrangement tiers. Layers that carry rhythm only enter or leave on a phrase boundary, and a step up is
// announced by a one-bar build (snare roll, rising noise, the pad filter opening, a beat of silence) and lands
// on a brass hit: tension, then release. Pads, filters, tempo and the rising tone move continuously.
const TIER_UP = [0.3, 0.58], TIER_DOWN = [0.2, 0.45];

export function createScore(ac, out, cueOut = out) {
  warmScore();
  let B = bufCache.get(ac);
  if (!B) {
    B = {};
    for (const k in SAMPLES) { const s = SAMPLES[k], b = ac.createBuffer(1, s.data.length, SR); b.getChannelData(0).set(s.data); B[k] = b; }
    bufCache.set(ac, B);
  }
  const panOK = typeof ac.createStereoPanner === 'function';

  // ---- the mixer: layers -> chip softening -> tunnel-hearing filter -> master -> limiter -> out, with an echo send per layer
  const limiter = ac.createDynamicsCompressor();     // keeps the brass hits and the boss from clipping
  limiter.threshold.value = -14; limiter.knee.value = 8; limiter.ratio.value = 8; limiter.attack.value = 0.004; limiter.release.value = 0.25;
  limiter.connect(out);
  const master = ac.createGain(); master.gain.value = 0.5; master.connect(limiter);
  const tunnel = ac.createBiquadFilter(); tunnel.type = 'lowpass'; tunnel.frequency.value = 20000; tunnel.Q.value = 0.9; tunnel.connect(master);
  const chip = ac.createBiquadFilter(); chip.type = 'lowpass'; chip.frequency.value = 11000; chip.Q.value = 0.5; chip.connect(tunnel);
  const mix = ac.createGain(); mix.connect(chip);
  // stereo echo: two taps, each with a dark filter and a high-pass in its feedback loop
  const echoIn = ac.createGain(), echoOut = ac.createGain(); echoOut.gain.value = 0.6; echoOut.connect(mix);
  const echo = [0.27, 0.33].map((dt, ch) => {
    const d = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter();
    d.delayTime.value = dt; fb.gain.value = 0.5; lp.type = 'lowpass'; lp.frequency.value = 2600; hp.type = 'highpass'; hp.frequency.value = 160;
    echoIn.connect(d); d.connect(lp).connect(hp).connect(fb).connect(d);
    if (panOK) { const p = ac.createStereoPanner(); p.pan.value = ch ? 0.7 : -0.7; hp.connect(p).connect(echoOut); } else hp.connect(echoOut);
    return { d, fb, base: dt };
  });
  // stingers go out on their own, so the menu muffle doesn't swallow the shop and level-up cues
  const cueBus = ac.createGain(); cueBus.gain.value = 0.5; cueBus.connect(cueOut);
  // layers: [echo send, route]  route: 'post' skips the tunnel filter so it cuts through, 'cue' goes out unmuffled
  const LAYERS = { drone: [0.7], synth: [0.45], sub: [0], hum: [0], hiss: [0], tick: [0.35], stator: [0.4], pulse: [0.5], bells: [0.9], box: [0.8],
    bass: [0.15], arp: [0.55], drums: [0.12], lead: [0.45], brass: [0.5], shep: [0.6], fx: [0.5], alarm: [0.4, 'post'], heart: [0, 'post'], cue: [0, 'cue'] };
  const L = {};
  const padLP = ac.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 400; padLP.Q.value = 3; padLP.connect(mix);
  for (const k in LAYERS) {
    const g = ac.createGain(); g.gain.value = 0;
    const route = LAYERS[k][1];
    g.connect(k === 'synth' ? padLP : route === 'post' ? master : route === 'cue' ? cueBus : mix);
    if (LAYERS[k][0]) { const s = ac.createGain(); s.gain.value = LAYERS[k][0]; g.connect(s).connect(echoIn); }
    L[k] = { g, lvl: 0, sent: -1 };
  }
  L.cue.g.gain.value = L.cue.lvl = 1;

  function note(inst, t, freq, dur, vol, layer, o = {}) {
    if (vol <= 0.0005) return;
    const s = ac.createBufferSource(), g = ac.createGain(), smp = SAMPLES[inst];
    s.buffer = B[inst]; s.playbackRate.value = freq / smp.base;
    if (o.bend) { s.playbackRate.setValueAtTime(freq / smp.base, t); s.playbackRate.exponentialRampToValueAtTime(freq * o.bend / smp.base, t + dur); }
    if (smp.loop) { s.loop = true; s.loopStart = 0; s.loopEnd = B[inst].duration; }
    const a = o.a ?? 0.005, r = o.r ?? 0.08, hold = Math.max(a, dur), sus = o.sus ?? 0.5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    let end = vol;
    if (o.decay) {   // decay towards the sustain level, and release from wherever it has got to (no step, no click)
      g.gain.setTargetAtTime(vol * sus, t + a, o.decay);
      end = vol * (sus + (1 - sus) * Math.exp(-(hold - a) / o.decay));
    }
    g.gain.setValueAtTime(end, t + hold);
    g.gain.linearRampToValueAtTime(0, t + hold + r);
    let head = g;
    if (o.lp) {         // a resonant low-pass that sweeps closed: the analog synth "pluck"
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.lp[2] ?? 6;
      f.frequency.setValueAtTime(o.lp[0], t); f.frequency.setTargetAtTime(o.lp[1], t + 0.005, o.lp[3] ?? dur * 0.5);
      s.connect(f).connect(g); head = f;
    }
    let tail = g;
    if (panOK && o.pan) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); tail = p; }
    if (head === g) s.connect(g);
    tail.connect(L[layer].g);
    s.start(t); s.stop(t + hold + r + 0.02);
    s.onended = () => { s.disconnect(); g.disconnect(); if (tail !== g) tail.disconnect(); if (head !== g) head.disconnect(); };
  }

  // ---- continuous voices: the endless rising tone, tape hiss, mains hum
  const SHEP_N = 6, SHEP_LO = 55;
  const shep = [];
  for (let i = 0; i < SHEP_N; i++) {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = B.choir; s.loop = true; s.loopEnd = B.choir.duration; g.gain.value = 0;
    s.connect(g).connect(L.shep.g); s.start(0); shep.push({ s, g });
  }
  const loopVoice = (inst, rate, layer, vol) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[inst]; s.loop = true; s.loopEnd = B[inst].duration; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(L[layer].g); s.start(0); return s; };
  const contin = [loopVoice('hiss', 1, 'hiss', 0.5), loopVoice('hum', 1, 'hum', 0.6)];

  // ---- state
  const st = { i: 0, d: 0, rush: 0, bpm: 70, step: 0, next: -1, last: null, shepP: 0, key: 50, prog: 'calm', prev: null, active: true, dead: 0,
    tier: 0, want: 0, building: false, dangerT: 0, levelCueT: -99, autoT: 0, gear: 0, shop: {}, power: 0 };
  const keyFor = (m) => 50 + BIOME_KEY[m.biome || 0] + Math.min(6, m.od || 0);
  const chordAt = () => PROGS[st.prog][(st.step >> 4) & 3];

  function onBar(m) {
    const bar = (st.step >> 4) & 3;
    if (bar === 0) {          // phrase boundary: key changes, and the arrangement steps up or down
      st.key = keyFor(m);
      if (st.want !== st.tier) {
        const up = st.want > st.tier;
        st.tier = st.want;
        if (up && st.building) brassHit(st.next, st.key, 0.6);   // the drop
      }
      st.building = false;
    } else if (bar === 3 && st.want > st.tier && !st.dead) st.building = true;      // a build into the next phrase
    st.prog = m.boss ? 'boss' : st.d > 0.3 ? 'danger' : m.gear >= 6 && st.rush > 0.5 && st.i > 0.4 ? 'drive' : st.tier >= 1 ? 'move' : 'calm';
  }

  function schedule(t, dur, m) {
    const s = st.step, in16 = s & 15, bar = (s >> 4) & 3, phrase = s >> 6, I = st.i, D = st.d, R = st.rush, gear = m.gear || 0, power = m.power || 0, shop = m.shop || {};
    if (in16 === 0) onBar(m);
    const tier = st.tier, [cr, cq] = chordAt(), root = st.key + cr, tones = CH[cq], beat = dur * 4, barDur = dur * 16;
    const gap = st.building && in16 >= 14;          // the held breath before the drop
    const pan = () => (Math.random() - 0.5) * 1.2;

    // drone: the choir holds the chord, a bar at a time, overlapping
    if (in16 === 0 && L.drone.lvl > 0.01) {
      const v = 0.11;
      for (const k of [0, 1, 2]) note('choir', t, hzOf(root - 12 + tones[k] + (k === 0 ? 0 : 12)), barDur, v, 'drone', { a: barDur * 0.35, r: barDur * 0.6, pan: (k - 1) * 0.5 });
      note('choir', t, hzOf(root - 12) * 1.003, barDur, v * 0.8, 'drone', { a: barDur * 0.4, r: barDur * 0.6, pan: 0.2 });
      const cap = shop.heart || 0;      // the CAPSULE upgrades thicken it
      if (cap >= 1) note('choir', t, hzOf(root + 12 + tones[2]), barDur, v * 0.5, 'drone', { a: barDur * 0.5, r: barDur * 0.6, pan: -0.6 });
      if (cap >= 2) note('string', t, hzOf(root + tones[1]), barDur, v * 0.35, 'drone', { a: barDur * 0.5, r: barDur * 0.5, pan: 0.6 });
      if (cap >= 3) note('string', t, hzOf(root + 7 + 12), barDur, v * 0.25, 'drone', { a: barDur * 0.6, r: barDur * 0.5, pan: -0.3 });
      if (cap >= 4) note('choir', t, hzOf(root + 24), barDur, v * 0.25, 'drone', { a: barDur * 0.7, r: barDur * 0.5 });
      note('sine', t, hzOf(root - 12), barDur, 0.12, 'sub', { a: 0.4, r: barDur * 0.4 });
    }
    // the analog pad: detuned saws behind a low-pass that opens as things heat up (late-70s night-city synth)
    if (in16 === 0 && L.synth.lvl > 0.01) {
      for (const k of [0, 1, 2]) for (const det of [0.996, 1.004]) note('saw', t, hzOf(root - 12 + tones[k] + (k ? 12 : 0)) * det, barDur, 0.06, 'synth', { a: barDur * 0.2, r: barDur * 0.35, pan: (det - 1) * 150 });
    }

    // the clock: quarter notes when calm, eighths when moving, sixteenths when it's bad
    const tickDiv = D > 0.5 || tier >= 2 && I > 0.72 ? 1 : tier >= 1 || m.boss ? 2 : 4;
    if (!gap && in16 % tickDiv === 0) note('tick', t, ((s / tickDiv) & 1) ? 0.84 : 1, 0.05, (in16 % 4 === 0 ? 0.45 : 0.26), 'tick', { r: 0.02, pan: ((s / tickDiv) & 1) ? 0.35 : -0.35 });
    // MORE STATORS: each one adds a metal tick, spread evenly round the bar like stators round the rotor
    const stators = (shop.turbo || 0) * 2 + (shop.engine ? 1 : 0);
    if (!gap && euclid(Math.min(15, stators), 16, (in16 + 3) & 15)) note('tick', t, 1.5 + 0.08 * (in16 % 3), 0.04, 0.16 + 0.2 * Math.max(I, R), 'stator', { r: 0.02, pan: Math.sin(in16 * 0.8) * 0.8 });

    // the pulsing tone from the tapes: a held note chopped into eighths
    if (L.pulse.lvl > 0.01 && (in16 & 1) === 0) note('sine', t, hzOf(root + 12), dur * 1.6, 0.16, 'pulse', { a: dur * 0.6, r: dur * 0.8 });
    if (L.pulse.lvl > 0.01 && in16 === 0) note('pulse', t, hzOf(root + 12) * 0.5, barDur, 0.04, 'pulse', { a: barDur * 0.3, r: barDur * 0.4 });   // and its hollow shadow

    // glass pings: sparse, from the scale, mostly when it's quiet
    if ((in16 & 1) === 0 && L.bells.lvl > 0.02 && Math.random() < 0.09 + 0.06 * Math.min(1, (shop.xp || 0) / 3)) {
      const deg = SCALE[(Math.random() * 7) | 0];
      note('glass', t, hzOf(st.key + 24 + deg + (Math.random() < 0.3 ? 12 : 0)), 1.6, 0.12 + Math.random() * 0.08, 'bells', { r: 0.4, pan: pan() });
    }
    // ZORYA DEFENCE: a shimmer of glass up the chord every other bar
    if ((shop.immunity || 0) > 0 && (bar & 1) === 1 && in16 >= 8 && in16 < 8 + Math.min(4, shop.immunity) * 2 && (in16 & 1) === 0)
      note('glass', t, hzOf(st.key + 36 + cr + tones[((in16 - 8) >> 1) % 3]), 1, 0.06, 'bells', { r: 0.3, pan: (in16 - 11) / 5 });

    // the music box plays the motif, slowly, in the quiet: every other phrase, so it stays a memory, not a loop
    if (L.box.lvl > 0.02 && (phrase & 1) === 0) {
      for (const [st16, semi, len] of MOTIF[bar]) if (st16 === in16) note('glass', t, hzOf(st.key + 12 + semi), len * dur * 1.5, 0.2, 'box', { r: 0.5, pan: -0.2 });
    }

    // bass: walks when moving, eighths when it's intense; the engine's rush turns it into a driving sixteenth sequence
    if (L.bass.lvl > 0.01 && !gap) {
      const pat = gear >= 2 && R > 0.5 && tier >= 1 ? BASS.drive : tier >= 2 || m.boss ? BASS.eight : BASS.walk;
      const n = pat[in16];
      if (n !== null) {
        const v = 0.3 * (1 + power * 0.3) * (pat === BASS.drive && (in16 & 3) ? 0.75 : 1);
        const len = dur * (pat === BASS.walk ? 3.5 : 0.9), open = 500 + 1800 * I + 1200 * R + 700 * power;
        note('bass', t, hzOf(root - 12 + n), len, v * 0.6, 'bass', { a: 0.004, decay: dur * 2, sus: 0.6, r: 0.05 });
        note('saw', t, hzOf(root - 12 + n), len, v * 0.5, 'bass', { a: 0.003, r: 0.04, lp: [open, 160, 7, dur * 0.7] });   // sequenced synth bass
        if (power > 0.55) note('pulseHi', t, hzOf(root + n), dur * 0.7, 0.04, 'bass', { r: 0.03 });   // a strong build doubles it an octave up
      }
    }

    // arpeggiator (engine 3+): sixteenths up and down the chord, while the engine is pushing
    if (gear >= 3 && L.arp.lvl > 0.01 && !gap) {
      const seq = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3];
      const k = seq[in16], semi = tones[k % 3] + 12 * Math.floor(k / 3);
      note('pulseHi', t, hzOf(root + 12 + semi), dur * 0.8, 0.055, 'arp', { r: 0.03, pan: (k - 1.5) * 0.3 });
    }

    // drums: a slow heartbeat kick when moving, the full kit when it's intense, a breakbeat when the full engine is pushing
    if (L.drums.lvl > 0.01 && !gap) {
      const brk = gear >= 4 && R > 0.6 && tier >= 2, kv = 0.7 * (1 + power * 0.3) * (1 + 0.12 * (shop.starter || 0));
      const kicks = tier < 2 ? [0] : brk ? [0, 3, 6, 10, 11] : I > 0.7 ? [0, 8, 10] : [0, 8];
      if (kicks.includes(in16)) note('kick', t, 1, 0.4, kv * (in16 === 0 ? 1 : 0.8), 'drums');
      if (tier >= 2 && (in16 === 4 || in16 === 12)) note('snare', t, 1, 0.25, 0.42, 'drums', { pan: 0.1 });
      if (brk && (in16 === 7 || in16 === 15 || in16 === 9)) note('snare', t, 1.06, 0.15, 0.12, 'drums', { pan: -0.2 });   // ghost notes
      if (tier >= 2 && bar === 3 && !st.building && I > 0.78 && in16 >= 12) note('snare', t, 1 + (in16 - 12) * 0.05, 0.15, 0.2 + (in16 - 12) * 0.08, 'drums');   // a fill into the phrase
      const hatEvery = I > 0.85 || brk ? 1 : 2;
      if (tier >= 2 && in16 % hatEvery === 0) note('hat', t, in16 & 2 ? 1 : 1.12, 0.06, in16 % 4 === 2 ? 0.2 : 0.11, 'drums', { pan: 0.4 });
    }

    // the build: a snare roll that tightens from eighths to sixteenths, a noise riser and the pad opening
    if (st.building && !gap) {
      const k = in16 / 14;
      if (in16 < 8 ? (in16 & 1) === 0 : true) note('snare', t, 0.9 + 0.3 * k, 0.12, 0.06 + 0.22 * k * k, 'fx', { pan: (Math.random() - 0.5) * 0.4 });
      if (in16 === 0) note('hiss', t, 0.5, barDur * 14 / 16, 0.5, 'fx', { a: barDur * 0.8, r: 0.02, bend: 4 });
      if (in16 === 0) note('saw', t, hzOf(root - 12), barDur * 14 / 16, 0.08, 'fx', { a: barDur * 0.6, r: 0.02, bend: 2, lp: [300, 3000, 8, barDur * 0.6] });
    }

    // lead: the motif on strings with a detuned saw an octave up; it rests every fourth phrase to breathe,
    // and the second phrase answers a fourth higher. With the full engine pushing it runs in sixteenths.
    if (L.lead.lvl > 0.01 && tier >= 2 && !gap) {
      const v = phrase & 3, up = v === 1 && bar >= 2 ? 5 : 0, octave = v === 2 ? 12 : 0;
      if (v !== 3) {
        const ev = MOTIF[bar].find((e) => e[0] === in16), fast = gear >= 5 && R > 0.6 && I > 0.7;
        if (ev) {
          note('string', t, hzOf(st.key + ev[1] + up), ev[2] * dur * 0.95, 0.11, 'lead', { a: 0.02, r: 0.12, pan: -0.15 });
          for (const det of [0.995, 1.005]) note('saw', t, hzOf(st.key + 12 + ev[1] + up + octave) * det, ev[2] * dur * 0.9, 0.035, 'lead', { a: 0.01, r: 0.1, pan: (det - 1) * 100, lp: [3500, 900, 4, ev[2] * dur] });
        } else if (fast && (in16 & 1)) {   // passing notes fill the gaps
          const prevEv = [...MOTIF[bar]].reverse().find((e) => e[0] < in16) || MOTIF[bar][0];
          note('pulseHi', t, hzOf(st.key + 12 + prevEv[1] + up + (in16 & 2 ? 2 : -1)), dur * 0.7, 0.04, 'lead', { r: 0.03, pan: 0.3 });
        }
      }
    }

    // brass: saved for the moments that matter: drops and events (in cue), the boss's downbeats, and every
    // fourth phrase once it's intense. The full engine adds offbeat stabs while it's pushing.
    if (in16 === 0 && bar === 0 && !st.building && (m.boss || tier >= 2 && phrase % 4 === 0 || power > 0.6 && tier >= 2 && phrase % 2 === 0)) brassHit(t, root, m.boss ? 0.55 : 0.45);
    if (gear >= 5 && R > 0.6 && tier >= 2 && (in16 === 6 || in16 === 14) && bar !== 3) note('brass', t, hzOf(root - 12 + tones[1]), dur * 1.5, 0.12, 'brass', { r: 0.08 });

    // emergency: a two-tone tritone alarm and a heartbeat that cut through the muffle
    if (L.alarm.lvl > 0.01 && (in16 & 3) === 0) note('pulseHi', t, hzOf(st.key + 24 + ((in16 >> 2) & 1 ? 6 : 0)), beat * 0.45, 0.06, 'alarm', { a: 0.01, r: 0.06 });
    if (L.heart.lvl > 0.01 && (in16 & 7) === 0) { note('heart', t, 1, 0.3, 0.9, 'heart'); note('heart', t + beat * 0.28, 0.9, 0.3, 0.55, 'heart'); }
  }

  function brassHit(t, root, v) {
    note('brass', t, hzOf(root - 12), 2.8, v, 'brass', { a: 0.02, r: 0.4 });
    note('brass', t, hzOf(root - 5), 2.8, v * 0.55, 'brass', { a: 0.03, r: 0.4, pan: 0.3 });
    if (st.shop.starter) note('brass', t, hzOf(root + 2), 2.8, v * 0.3 * st.shop.starter, 'brass', { a: 0.04, r: 0.4, pan: -0.3 });   // PRIMED ENZYME
  }
  /** one-off stingers, quantised to the next eighth so they sit in time */
  function cue(name, now) {
    const dur = 60 / st.bpm / 4, q = st.next > now ? st.next + ((st.step & 1) ? dur : 0) : now + 0.02, key = st.key;
    const glass = (semis, step, vol, len = 1.2) => semis.forEach((s, k) => note('glass', q + k * dur * step, hzOf(key + 24 + s), len, vol, 'cue', { pan: k * 0.2 - 0.4 }));
    if (name === 'boss') { brassHit(q, key, 0.9); note('glass', q, hzOf(key + 30), 2, 0.3, 'cue'); }
    else if (name === 'biome' || name === 'od') { brassHit(q, key, 0.6); glass([0, 7, 12, 15], 1, 0.24); }
    else if (name === 'level') glass([0, 3, 7, 12, 15], 0.5, 0.2, 1);
    else if (name === 'buy') glass([0, 7, 12, 19, 24], 1, 0.26, 1.4);
    else if (name === 'hit') {   // a low stab, and the world drops out for a moment
      st.hitT = now;
      note('brass', q, hzOf(key - 12 + 1), 0.5, 0.35, 'brass', { a: 0.01, r: 0.2 });
      tunnel.frequency.cancelScheduledValues(now); tunnel.frequency.setValueAtTime(tunnel.frequency.value, now);
      tunnel.frequency.linearRampToValueAtTime(900, now + 0.04); tunnel.frequency.setTargetAtTime(20000 - 17500 * Math.pow(st.d, 0.7), now + 0.35, 0.25);
    }
    else if (name === 'dead') { brassHit(q, key, 0.8); note('choir', q, hzOf(key - 12), 4, 0.25, 'drone', { a: 0.1, r: 3 }); }
    else if (name === 'won') glass([0, 4, 7, 12, 16, 19], 1, 0.28, 1.6);
  }

  // how loud each layer wants to be, from the smoothed mood and the committed tier
  function targets(m) {
    const I = st.i, D = st.d, gear = m.gear || 0, tier = st.tier, dead = st.dead;
    const T = {
      drone: 0.75 - 0.45 * I,
      synth: 0.3 + 0.6 * sm(I, 0.15, 0.6),
      sub: 0.6 + 0.4 * I,
      hum: (m.menu ? 0.06 : 0.035) * (1 - I),
      hiss: 0.05 * (1 - 0.5 * I),
      tick: 0.6 + 0.4 * I,
      stator: 0.5 + 0.5 * Math.max(I, st.rush),
      pulse: Math.max(gear >= 1 ? 0.55 : 0, sm(I, 0.12, 0.4)) * (1 - 0.4 * D),
      bells: (1 - sm(I, 0.25, 0.6)) * (1 - D),
      box: m.menu ? 1 : (1 - sm(I, 0.1, 0.3)) * 0.8 * (1 - D),
      bass: tier >= 1 ? 1 : 0,
      arp: gear >= 3 && tier >= 1 ? sm(st.rush, 0.3, 0.6) * (1 - 0.5 * D) : 0,
      drums: tier >= 2 ? 1 : tier === 1 ? 0.55 : 0,
      lead: tier >= 2 ? 1 - 0.6 * D : 0,
      brass: 1,
      shep: 0.08 + 0.5 * sm(I, 0.3, 0.9) + 0.35 * D + (m.boss ? 0.3 : 0) + (st.building ? 0.25 : 0),
      fx: 1,
      alarm: sm(D, 0.25, 0.8) * (st.dangerT < 6 ? 1 : 0.2),
      heart: sm(D, 0.05, 0.4),
      cue: 1,
    };
    if (dead) for (const k of ['pulse', 'bass', 'arp', 'drums', 'lead', 'alarm', 'tick', 'stator', 'fx']) T[k] *= 1 - 0.9 * dead;
    return T;
  }

  function update(m, now = ac.currentTime) {
    const dt = st.last === null ? 0 : Math.max(0, Math.min(0.25, now - st.last)); st.last = now;
    st.gear = m.gear || 0; st.shop = m.shop || {}; st.power = m.power || 0;
    // events, from changes in the mood
    const p = st.prev;
    if (p && !m.menu && !p.menu && st.active) {
      if (m.boss && !p.boss) { st.tier = st.want = 2; cue('boss', now); }
      else if (m.biome > p.biome) { st.key = keyFor(m); cue('biome', now); }     // the new key lands with the new area
      else if ((m.od || 0) > (p.od || 0)) { st.key = keyFor(m); cue('od', now); }
      else if (m.level > p.level && now - st.levelCueT > 20) { st.levelCueT = now; cue('level', now); }
      if (m.hp < p.hp && !m.dead) { st.dangerT = 0; cue('hit', now); }
      if (m.dead && !p.dead) { st.tier = st.want = 0; st.building = false; cue('dead', now); }
      if (p.boss && !m.boss && !m.dead) cue('won', now);
    }
    if (p && st.active && m.shopSum > p.shopSum) cue('buy', now);
    if (!p || m.menu !== p.menu) { st.key = keyFor(m); if (m.menu) st.tier = st.want = 0; }
    st.prev = m;
    // ease towards the mood: intensity rises over ~3 s and falls over ~7 s; danger and the engine's rush come in fast
    const wantI = m.dead ? 0 : m.boss ? Math.max(0.85, m.i) : m.i, wantD = m.dead ? 0 : m.d, wantR = m.dead || m.menu ? 0 : (m.rush || 0);
    st.i += (wantI - st.i) * (1 - Math.exp(-dt / (wantI > st.i ? 3 : 7)));
    st.d += (wantD - st.d) * (1 - Math.exp(-dt / (wantD > st.d ? 0.6 : 3)));
    st.rush += (wantR - st.rush) * (1 - Math.exp(-dt / (wantR > st.rush ? 0.3 : 2)));
    st.dead += ((m.dead ? 1 : 0) - st.dead) * (1 - Math.exp(-dt / 0.5));
    if (st.dead < 0.01) st.dead = 0;
    st.dangerT = st.d > 0.3 ? st.dangerT + dt : 0;
    // the arrangement tier this intensity asks for (with hysteresis, so it doesn't flicker)
    if (!m.boss && !m.dead && !m.menu) {
      let w = st.want;
      while (w < 2 && st.i > TIER_UP[w]) w++;
      while (w > 0 && st.i < TIER_DOWN[w - 1]) w--;
      st.want = w;
    }
    // tempo: faster with intensity and danger; the engine adds drive while it's pushing
    const gear = m.gear || 0;
    const wantBpm = (m.menu ? 66 : 68 + 50 * st.i + 10 * st.d + (m.boss ? 8 : 0)) + gear * (1 + 2 * st.rush) + 2 * Math.min(4, m.od || 0);
    st.bpm += (wantBpm - st.bpm) * (1 - Math.exp(-dt / 4));

    // mix automation, about 15 times a second
    st.autoT += dt;
    if (st.autoT >= 1 / 15 || p === null) {
      st.autoT = 0;
      const T = targets(m);
      for (const k in L) {
        const want = st.active ? T[k] : 0, tau = k === 'alarm' || k === 'heart' ? 0.5 : k === 'bass' || k === 'drums' || k === 'lead' ? 0.35 : 1.6;
        L[k].lvl += (want - L[k].lvl) * (1 - Math.exp(-(1 / 15) / tau));
        if (Math.abs(want - L[k].sent) > 0.004) { L[k].g.gain.setTargetAtTime(want, now, tau); L[k].sent = want; }
      }
      // the chip echo: wide and wet when it's quiet, tighter when the arrangement is busy; MAGNETOSOMES widen it
      echoOut.gain.setTargetAtTime((0.75 - 0.35 * st.i) * (1 + 0.06 * (st.shop.magnet || 0)), now, 1);
      echo.forEach((e) => { e.fb.gain.setTargetAtTime(0.42 + 0.12 * (1 - st.i), now, 1); e.d.delayTime.setTargetAtTime(e.base * (st.tier >= 2 ? 0.75 : 1), now, 2); });
      padLP.frequency.setTargetAtTime(320 + 2600 * Math.pow(st.i, 1.6) + 1500 * st.rush + 600 * st.power + (st.building ? 1500 : 0), now, st.building ? 0.8 : 1.5);
      if (now > 0.5 + (st.hitT || 0)) tunnel.frequency.setTargetAtTime(20000 - 17500 * Math.pow(st.d, 0.7), now, 0.4);   // tunnel hearing when badly hurt
      // the endless rising tone: six octaves of choir, each fading in at the bottom and out at the top
      for (let k = 0; k < SHEP_N; k++) {
        const pos = (k + st.shepP) % SHEP_N, f = SHEP_LO * Math.pow(2, pos);
        shep[k].s.playbackRate.setTargetAtTime(f / SAMPLES.choir.base, now, 0.06);
        shep[k].g.gain.setTargetAtTime(0.06 * Math.pow(Math.sin(Math.PI * pos / SHEP_N), 2), now, 0.08);
      }
    }
    st.shepP = (st.shepP + dt * (0.012 + 0.05 * st.i + 0.07 * st.d + (m.boss ? 0.04 : 0) + (st.building ? 0.08 : 0))) % 1;

    // the sequencer
    if (!st.active) return;
    if (st.next < now - 0.5) st.next = now + 0.05;
    while (st.next < now + 0.25) {
      const dur = 60 / st.bpm / 4;
      schedule(st.next, dur, m);
      st.next += dur; st.step = (st.step + 1) % (64 * 64);
    }
  }

  return {
    update,
    cue,
    state: () => ({ i: +st.i.toFixed(2), d: +st.d.toFixed(2), rush: +st.rush.toFixed(2), tier: st.tier, building: st.building, bpm: Math.round(st.bpm), key: st.key, prog: st.prog, step: st.step,
      layers: Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.lvl.toFixed(2)])) }),
    /** stop scheduling (the caller fades the output); start again with setActive(true) */
    setActive(on, now = ac.currentTime) { st.active = on; if (on) { st.next = now + 0.05; st.prev = null; } },
    stop(t = ac.currentTime) { st.active = false; for (const v of shep) v.s.stop(t); for (const s of contin) s.stop(t); },
  };
}
