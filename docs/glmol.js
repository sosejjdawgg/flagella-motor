// A WebGL2 Goodsell renderer for the site's figures. It draws the same sphere models as js/mol.js (the game's
// pixel renderer), with the same palette, but live at screen resolution and 60 fps.
//
//   1. Every sphere is a camera-facing quad; the fragment shader ray-traces a true sphere and writes its depth.
//      Pass 1 writes two targets: light level, part and flags; and depth (16 bit) plus a hash of the subunit.
//   2. Pass 2 works in screen space, like Illustrate: a black outline where depth jumps, a darker seam where two
//      subunits touch, ambient occlusion from nearer neighbours, fog with depth, then the part's five-tone ramp.
//      Smooth mode blends between ramp tones; pixel mode renders at half size and dithers through a Bayer matrix.
//
// Rotation, the C-ring's switch, cutaways and assembly all happen in the vertex shader, so a frame costs
// one upload of the moving protons and two draw calls. No dependencies.
import { partTables } from './js/mol.js';

const PT = partTables();
const NP = PT.names.length, PID = {}; PT.names.forEach((n, i) => { PID[n] = i; });
export const partIndex = (n) => PID[n];
export const partName = (i) => PT.names[i];
export const NONE = 255;
const WRAP = 0.062;                            // spin 3: the stator close-up's arc of C-ring teeth, one tooth apart                       // group code for spheres that can't be picked or dimmed (protons, CheY)

// ---- shaders ---------------------------------------------------------------------------------------------------
const SPHERE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 iA;      // x y z r
layout(location=2) in vec4 iB;      // part, sub hash, spin, k
layout(location=3) in vec4 iC;      // cx, cz, group, birth
uniform mat4 uView, uProj;
uniform float uAngle, uSAngle, uSwitch, uBuild, uHi, uLift;
uniform vec2 uToCam, uCut;
uniform sampler2D uFlags;
out vec3 vC; out vec3 vP; out float vR;
flat out vec4 vInfo;
void main() {
  vec4 fl = texelFetch(uFlags, ivec2(int(iB.x), 0), 0) * 255.0;
  vec3 p = iA.xyz; float r = iA.w;
  if (iB.z == 1.0) {
    float c = cos(uAngle), s = sin(uAngle);
    p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c);
    if (fl.g > 0.5) p.xz *= 1.0 + uSwitch * 0.07;
  } else if (iB.z >= 2.0) {
    float a = (iB.w < 0.0 ? uSAngle : uAngle) * iB.w;
    if (iB.z == 3.0) a = mod(a, ${WRAP});                       // a short arc of teeth that seems to run on forever
    float c = cos(a), s = sin(a);
    vec2 d = p.xz - iC.xy;
    p.xz = iC.xy + vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
  }
  float near = dot(p.xz, uToCam);
  bool hide = (fl.r == 1.0 && near > uCut.x) || (fl.r == 2.0 && near > uCut.y);
  float g = clamp((uBuild - iC.w) * 6.0, 0.0, 1.0);
  if (g <= 0.0) hide = true;
  if (hide) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  r *= g * g * (3.0 - 2.0 * g);
  p.y += (1.0 - g) * uLift;                                     // a new subunit drops into place
  vec4 c = uView * vec4(p, 1.0);
  vec3 w = normalize(c.xyz), u = normalize(cross(w, vec3(0.0, 1.0, 0.0))), v = cross(u, w);
  float D = length(c.xyz), k = 1.04 / sqrt(max(0.05, 1.0 - r * r / (D * D)));
  vec3 q = c.xyz + (u * corner.x + v * corner.y) * r * k;
  vC = c.xyz; vP = q; vR = r;
  float grp = iC.z, st = 0.0;
  if (uHi >= 0.0 && grp != ${NONE}.0) st = grp == uHi ? 2.0 : 1.0;   // 1 dim, 2 highlighted
  vInfo = vec4(iB.x, iB.y, fl.b + (fl.r == 1.0 ? 2.0 : 0.0) + st * 4.0, 0.0);
  gl_Position = uProj * vec4(q, 1.0);
}`;

const SPHERE_FS = `#version 300 es
precision highp float;
in vec3 vC; in vec3 vP; in float vR;
flat in vec4 vInfo;
uniform mat4 uProj;
uniform float uNear, uFar;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
void main() {
  vec3 d = normalize(vP);
  float b = dot(d, vC), h = b * b - dot(vC, vC) + vR * vR;
  if (h < 0.0) discard;
  vec3 hp = d * (b - sqrt(h)), n = (hp - vC) / vR;
  vec4 clip = uProj * vec4(hp, 1.0);
  gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  vec3 L = normalize(vec3(-0.42, 0.5, 0.78));
  float sb = dot(n, L);
  float spec = pow(max(0.0, dot(reflect(-L, n), -d)), 28.0);
  float ld = clamp((-hp.z - uNear) / (uFar - uNear), 0.0, 1.0) * 65535.0;
  o0 = vec4(clamp(sb * 0.5 + 0.5, 0.0, 1.0), vInfo.x / 255.0, vInfo.z / 255.0, spec);
  o1 = vec4(floor(ld / 256.0) / 255.0, mod(ld, 256.0) / 255.0, vInfo.y / 255.0, 1.0);
}`;

const POST_VS = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

const POST_FS = `#version 300 es
precision highp float;
uniform sampler2D t0, t1, uRamp;
uniform vec2 uScale;                 // target px per canvas px
uniform ivec2 uSize;                 // target size
uniform float uLine, uEdgeT, uAoR, uAoT, uFog0, uFog1, uFog, uPixel, uSeam, uEnvDim, uGloss;
out vec4 col;
const int BAYER[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
float dep(ivec2 q) { vec4 a = texelFetch(t1, q, 0); return a.a < 0.5 ? 9.0 : (a.r * 255.0 * 256.0 + a.g * 255.0) / 65535.0; }
float sub(ivec2 q) { return texelFetch(t1, q, 0).b; }
void main() {
  ivec2 p = ivec2(floor(gl_FragCoord.xy * uScale));
  vec4 a = texelFetch(t1, p, 0);
  if (a.a < 0.5) { col = vec4(0.0); return; }
  vec4 b = texelFetch(t0, p, 0);
  float d = dep(p), s = a.b;
  int part = int(b.g * 255.0 + 0.5), fl = int(b.b * 255.0 + 0.5);
  bool glow = (fl & 1) != 0, env = (fl & 2) != 0;
  int st = fl >> 2;
  int L = int(uLine);
  bool edge = false, seam = false;
  ivec2 off[4] = ivec2[4](ivec2(-L, 0), ivec2(L, 0), ivec2(0, -L), ivec2(0, L));
  for (int i = 0; i < 4; i++) {
    ivec2 q = clamp(p + off[i], ivec2(0), uSize - 1);
    float dq = dep(q);
    if (dq > d + uEdgeT) { edge = true; break; }
    if (abs(sub(q) - s) > 0.001 && dq > d - uEdgeT * 0.14) seam = true;
  }
  if (edge && !glow) { col = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float sb = b.r * 2.0 - 1.0, v;
  if (glow) v = uPixel > 0.5 ? 0.78 + sb * 0.3 : 0.6 + sb * 0.28;
  else {
    float occ = 0.0;
    for (int i = 0; i < 8; i++) {                                // the pixel renderer's eight samples: four straight, four diagonal
      float an = float(i) * 0.7854;
      ivec2 q = p + ivec2(round(vec2(cos(an), sin(an)) * uAoR * (i % 2 == 0 ? 1.0 : 0.99)));
      if (q.x < 0 || q.y < 0 || q.x >= uSize.x || q.y >= uSize.y) continue;
      if (dep(q) < d - uAoT) occ += 1.0;
    }
    v = 0.34 + sb * 0.62 - occ * 0.075 - uFog * clamp((d - uFog0) / (uFog1 - uFog0), 0.0, 1.0);
  }
  float lv;
  if (uPixel > 0.5) {
    ivec2 bq = p & 3;
    lv = floor(v * 5.0 + float(BAYER[bq.y * 4 + bq.x]) / 16.0 - 0.5);
    if (seam && !glow) lv -= 2.0;
  } else {
    lv = v * 5.0 - 0.5;
    if (seam && !glow) lv -= uSeam;
  }
  if (env) lv -= uEnvDim;
  lv = clamp(lv, 0.0, 4.0);
  float f = fract(lv); int i0 = int(floor(lv)), i1 = min(4, i0 + 1);
  vec3 c0 = texelFetch(uRamp, ivec2(i0, part), 0).rgb, c1 = texelFetch(uRamp, ivec2(i1, part), 0).rgb;
  vec3 c = uPixel > 0.5 ? c0 : mix(c0, c1, f);
  if (uPixel < 0.5 && !glow) c += b.a * uGloss * (env ? 0.25 : 1.0);
  if (st == 1) { float g = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, vec3(g * 0.36), 0.82); }
  else if (st == 2) c = c * 1.18 + 0.05;
  col = vec4(c, 1.0);
}`;

// ---- small matrix helpers ----------------------------------------------------------------------------------------
function perspective(fov, asp, n, f) {
  const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
}
function lookAt(e, c) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;          // up = +y
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
/** where the camera sits for { target, yaw, pitch, dist } */
export function eyeOf(cam) {
  const cp = Math.cos(cam.pitch);
  return [cam.target[0] + cam.dist * cp * Math.sin(cam.yaw), cam.target[1] + cam.dist * Math.sin(cam.pitch), cam.target[2] + cam.dist * cp * Math.cos(cam.yaw)];
}

// ---- meshes: one instance per sphere ------------------------------------------------------------------------------
const STRIDE = 12;
const hash8 = (s) => (Math.imul(s + 0x9e37, 0x2c1b3c6d) >>> 24);
/** opts.wrap: spin-2 spheres that turn with the rotor (k > 0) wrap round every WRAP radians;
 *  opts.group(partName, x, y, z, i) -> group index for picking and highlighting (or NONE);
 *  opts.birth(partName, x, y, z, i) -> the build value at which the sphere appears (assembly) */
export function packModel(m, opts = {}, into = null) {
  const n = m.n, a = into || new Float32Array(n * STRIDE);
  for (let i = 0; i < n; i++) {
    const o = i * STRIDE, pn = PT.names[m.P[i]];
    a[o] = m.X[i]; a[o + 1] = m.Y[i]; a[o + 2] = m.Z[i]; a[o + 3] = m.R[i];
    a[o + 4] = m.P[i]; a[o + 5] = hash8(m.S[i]); a[o + 6] = opts.wrap && m.SP[i] === 2 && m.K[i] > 0 ? 3 : m.SP[i]; a[o + 7] = m.K[i];
    a[o + 8] = m.CX[i]; a[o + 9] = m.CZ[i];
    a[o + 10] = opts.group ? opts.group(pn, m.X[i], m.Y[i], m.Z[i], i) : NONE;
    a[o + 11] = opts.birth ? opts.birth(pn, m.X[i], m.Y[i], m.Z[i], i) : -100;
  }
  return a;
}

/** the same transform as the vertex shader, on the CPU: for picking and labels */
export function placeSphere(a, o, u, out) {
  let x = a[o], y = a[o + 1], z = a[o + 2], r = a[o + 3];
  const part = a[o + 4], spin = a[o + 6];
  if (spin === 1) {
    const c = Math.cos(u.angle || 0), s = Math.sin(u.angle || 0), nx = x * c + z * s; z = -x * s + z * c; x = nx;
    if (PT.sw[part] && u.switch) { x *= 1 + u.switch * 0.07; z *= 1 + u.switch * 0.07; }
  } else if (spin >= 2) {
    const k = a[o + 7]; let an = (k < 0 ? (u.sAngle ?? u.angle ?? 0) : (u.angle || 0)) * k;
    if (spin === 3) an = ((an % WRAP) + WRAP) % WRAP;
    const c = Math.cos(an), s = Math.sin(an), dx = x - a[o + 8], dz = z - a[o + 9];
    x = a[o + 8] + dx * c + dz * s; z = a[o + 9] - dx * s + dz * c;
  }
  const near = x * u.toCam[0] + z * u.toCam[1], cu = PT.cut[part];
  if ((cu === 1 && near > u.cutEnv) || (cu === 2 && near > u.cutRing)) return false;
  const g = Math.min(1, Math.max(0, ((u.build ?? 100) - a[o + 11]) * 6));
  if (g <= 0) return false;
  out[0] = x; out[1] = y + (1 - g) * (u.lift || 0); out[2] = z; out[3] = r * g * g * (3 - 2 * g);
  return true;
}

class Mesh {
  constructor(gl, quad, cap) {
    this.gl = gl; this.cap = cap; this.n = 0; this.data = new Float32Array(cap * STRIDE);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, STRIDE * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    gl.bindVertexArray(null);
  }
  set(data, n) {
    const gl = this.gl; this.n = Math.min(n, this.cap);
    if (data !== this.data) this.data.set(data.subarray(0, this.n * STRIDE));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * STRIDE);
  }
}

// ---- the view ----------------------------------------------------------------------------------------------------
export class GLView {
  /** returns null when WebGL2 isn't available */
  static create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance' });
    return gl ? new GLView(canvas, gl) : null;
  }
  constructor(canvas, gl) {
    this.c = canvas; this.gl = gl;
    this.sp = this.program(SPHERE_VS, SPHERE_FS); this.pp = this.program(POST_VS, POST_FS);
    this.us = this.uniforms(this.sp); this.up = this.uniforms(this.pp);
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.empty = gl.createVertexArray();
    // part tables as textures
    const flags = new Uint8Array(NP * 4), ramp = new Uint8Array(NP * 5 * 4);
    for (let i = 0; i < NP; i++) {
      flags[i * 4] = PT.cut[i]; flags[i * 4 + 1] = PT.sw[i]; flags[i * 4 + 2] = PT.glow[i];
      for (let k = 0; k < 5; k++) { const c = PT.ramps[i][k], o = (i * 5 + k) * 4; ramp[o] = c[0]; ramp[o + 1] = c[1]; ramp[o + 2] = c[2]; ramp[o + 3] = 255; }
    }
    this.flagTex = this.tex(NP, 1, flags); this.rampTex = this.tex(5, NP, ramp);
    this.tw = this.th = 0;
    gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  uniforms(p) {
    const gl = this.gl, u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return u;
  }
  tex(w, h, data, filter) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  /** a mesh that holds up to cap spheres */
  mesh(cap) { return new Mesh(this.gl, this.quad, cap); }
  targets(w, h) {
    if (w === this.tw && h === this.th) return;
    const gl = this.gl;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.t0); gl.deleteTexture(this.t1); gl.deleteRenderbuffer(this.db); }
    this.tw = w; this.th = h;
    this.t0 = this.tex(w, h, null); this.t1 = this.tex(w, h, null);
    this.db = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.db); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.t0, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.t1, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.db);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }
  /** size the canvas to its box; returns true if it changed */
  fit(ratio) {
    const r = this.c.getBoundingClientRect(), w = Math.max(1, Math.round(r.width * ratio)), h = Math.max(1, Math.round(r.height * ratio));
    this.cssW = r.width; this.cssH = r.height;
    if (this.c.width === w && this.c.height === h) return false;
    this.c.width = w; this.c.height = h; return true;
  }
  /** camera matrices and helpers for this frame */
  camera(cam) {
    const asp = this.c.width / this.c.height, eye = eyeOf(cam);
    let fov = cam.fov || 0.5;
    if (cam.fitW && asp < cam.fitW) fov = 2 * Math.atan(Math.tan(fov / 2) * cam.fitW / asp);   // a tall, narrow canvas (a phone) keeps the same width in view
    const near = Math.max(1, cam.dist - (cam.depth || 160)), far = cam.dist + (cam.depth || 160);
    const view = lookAt(eye, cam.target), proj = perspective(fov, asp, near, far);
    const tx = eye[0] - cam.target[0], tz = eye[2] - cam.target[2], tl = Math.hypot(tx, tz) || 1;
    return { eye, view, proj, near, far, fov, asp, toCam: [tx / tl, tz / tl] };
  }
  /** draw. meshes: [Mesh]; cam: { target, yaw, pitch, dist, fov, depth }; u: uniforms (angle, sAngle, switch, cutEnv,
   *  cutRing, build, lift, hi) ; look: { pixel, fog, ao, aoT, edge, envDim, gloss } */
  draw(meshes, cam, u, look = {}) {
    const gl = this.gl; if (this.lost) return null;
    const pixel = !!look.pixel, W = this.c.width, H = this.c.height;
    const sc = pixel ? (look.pixelSize || 2) * (W / Math.max(1, this.cssW)) : 1;
    const tw = Math.max(1, Math.round(W / sc)), th = Math.max(1, Math.round(H / sc));
    this.targets(tw, th);
    const C = this.camera(cam); this.last = C;
    // pass 1: spheres into the two targets
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, tw, th);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    gl.useProgram(this.sp); const s = this.us;
    gl.uniformMatrix4fv(s.uView, false, C.view); gl.uniformMatrix4fv(s.uProj, false, C.proj);
    gl.uniform1f(s.uAngle, u.angle || 0); gl.uniform1f(s.uSAngle, u.sAngle ?? u.angle ?? 0); gl.uniform1f(s.uSwitch, u.switch || 0);
    gl.uniform1f(s.uBuild, u.build ?? 100); gl.uniform1f(s.uHi, u.hi ?? -1); gl.uniform1f(s.uLift, u.lift || 0);
    gl.uniform2f(s.uToCam, C.toCam[0], C.toCam[1]); gl.uniform2f(s.uCut, u.cutEnv ?? 1e4, u.cutRing ?? 1e4);
    gl.uniform1f(s.uNear, C.near); gl.uniform1f(s.uFar, C.far);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.flagTex); gl.uniform1i(s.uFlags, 0);
    for (const m of meshes) { if (!m || !m.n) continue; gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); }
    // pass 2: outlines, occlusion, ramps, onto the canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.pp); const p = this.up, span = C.far - C.near;
    const pxPerNm = th / (2 * cam.dist * Math.tan(C.fov / 2));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.t0); gl.uniform1i(p.t0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.t1); gl.uniform1i(p.t1, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.rampTex); gl.uniform1i(p.uRamp, 2);
    gl.uniform2f(p.uScale, tw / W, th / H); gl.uniform2i(p.uSize, tw, th);
    gl.uniform1f(p.uLine, pixel ? 1 : Math.max(1, Math.round((look.line || 1.8) * W / Math.max(1, this.cssW))));
    gl.uniform1f(p.uEdgeT, (look.edge || 2.2) / span); gl.uniform1f(p.uAoT, (look.aoT || 1.6) / span);
    gl.uniform1f(p.uAoR, Math.min(28, Math.max(2, (look.ao || 2.6) * pxPerNm)));
    const fogC = (cam.dist - C.near) / span;
    gl.uniform1f(p.uFog0, fogC - 50 / span); gl.uniform1f(p.uFog1, fogC + 50 / span); gl.uniform1f(p.uFog, look.fog ?? 0.35);
    gl.uniform1f(p.uPixel, pixel ? 1 : 0); gl.uniform1f(p.uSeam, look.seam ?? 1.1); gl.uniform1f(p.uEnvDim, look.envDim ?? 1); gl.uniform1f(p.uGloss, look.gloss ?? 0.16);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return C;
  }
  /** screen position (css px in the canvas box) of a world point, for the last frame drawn */
  project(x, y, z) {
    const C = this.last; if (!C) return null;
    const v = C.view, p = C.proj;
    const vx = v[0] * x + v[4] * y + v[8] * z + v[12], vy = v[1] * x + v[5] * y + v[9] * z + v[13], vz = v[2] * x + v[6] * y + v[10] * z + v[14];
    const cx = p[0] * vx, cy = p[5] * vy, cw = -vz;
    if (cw <= 0) return null;
    return [(cx / cw * 0.5 + 0.5) * this.cssW, (0.5 - cy / cw * 0.5) * this.cssH, cw];
  }
  /** the group under css point (px, py): ray-traces the packed spheres on the CPU with the shader's transform */
  pick(packs, px, py, u) {
    const C = this.last; if (!C) return null;
    const nx = px / this.cssW * 2 - 1, ny = 1 - py / this.cssH * 2, t = Math.tan(C.fov / 2);
    const v = C.view, dvx = nx * t * C.asp, dvy = ny * t, dvz = -1;
    let dx = v[0] * dvx + v[1] * dvy + v[2] * dvz, dy = v[4] * dvx + v[5] * dvy + v[6] * dvz, dz = v[8] * dvx + v[9] * dvy + v[10] * dvz;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const e = C.eye, q = [0, 0, 0, 0], uu = { ...u, toCam: C.toCam, cutEnv: u.cutEnv ?? 1e4, cutRing: u.cutRing ?? 1e4 };
    let best = 1e9, hit = -1;
    for (const { data, n } of packs) {
      for (let i = 0; i < n; i++) {
        const o = i * STRIDE; if (data[o + 10] === NONE) continue;
        if (!placeSphere(data, o, uu, q)) continue;
        const ox = q[0] - e[0], oy = q[1] - e[1], oz = q[2] - e[2], b = ox * dx + oy * dy + oz * dz;
        if (b < 0) continue;
        const h = b * b - (ox * ox + oy * oy + oz * oz) + q[3] * q[3];
        if (h < 0) continue;
        const tt = b - Math.sqrt(h);
        if (tt < best) { best = tt; hit = data[o + 10]; }
      }
    }
    return hit < 0 ? null : hit;
  }
}

/** fill a Dyn (protons, CheY: a few spheres that move every frame) into a mesh */
export function packDyn(d, mesh) {
  const a = mesh.data, n = Math.min(d.n, mesh.cap);
  for (let i = 0; i < n; i++) {
    const o = i * STRIDE;
    a[o] = d.X[i]; a[o + 1] = d.Y[i]; a[o + 2] = d.Z[i]; a[o + 3] = d.R[i];
    a[o + 4] = d.P[i]; a[o + 5] = hash8(d.S[i]); a[o + 6] = d.SP[i]; a[o + 7] = d.K[i]; a[o + 8] = d.CX[i]; a[o + 9] = d.CZ[i];
    a[o + 10] = NONE; a[o + 11] = -100;
  }
  mesh.set(a, n);
}
