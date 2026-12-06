// Particle physics for Shatter and Swarm. One texel = one piece of the picture.
// Appended after "#define ART_PASS" + common.glsl + art/_img.glsl.
// State: RG = offset from the piece's home (centred units, short side = 2), BA = velocity.
// Springs pull every piece home (uHold); kicks blast them out from an epicentre, bass breathes
// them outward, mids swirl them through curl noise, the spectrum lifts each column like an
// equaliser, highs make them shiver, and the finger pushes them away.
uniform float uDt;
uniform float uReset;
uniform float uSeed;
uniform float uSeedAmt;
uniform float uShard;       // 1 = Shatter (heavy tiles), 0 = Swarm (light particles)
uniform vec4 uTouch;        // xy = uv, z = radius (centred units), w = strength

vec2 toQ(vec2 uv) { return (uv - 0.5) * uRes / min(uRes.x, uRes.y) * 2.0; }

void main() {
    if (uReset > 0.5) { fragColor = vec4(0.0); return; }
    ivec2 cell = ivec2(gl_FragCoord.xy);
    vec4 s = texelFetch(uLive, cell, 0);
    vec2 off = s.xy, vel = s.zw;
    vec2 iu = vUv;
    vec2 home = toQ(uvFromImg(iu));
    vec2 pos = home + off;
    vec2 cf = vec2(cell);
    float h1 = hash12(cf), h2 = hash12(cf + 17.3), h3 = hash12(cf + 41.9);

    // spring home: stiffer with Hold; Shatter's tiles are heavier and swing more
    float k = mix(1.5, 46.0, uHold * uHold) * mix(1.0, 0.7, uShard);
    float damp = 2.0 * sqrt(k) * mix(0.42, 0.3, uShard);
    vec2 target = home * uBass * (0.05 + 0.09 * h1) * (1.0 + uShard);       // bass breathes outward
    target.y += spec(iu.x) * (0.10 + 0.18 * h2) * (1.0 - 0.6 * uShard);    // equaliser lift
    vec2 acc = -k * (off - target) - damp * vel;

    vec2 uvNow = pos * min(uRes.x, uRes.y) / uRes * 0.5 + 0.5;
    float swirl = mix(0.8, 4.0, uStyle);
    acc += curlFlow(uvNow, swirl) * uFlow * (0.6 + 4.0 * uMid + 2.0 * uBass) * mix(1.4, 0.6, uShard);
    // highs: a fine shiver
    vec2 jit = vec2(hash12(cf + uTime * 61.0), hash12(cf - uTime * 47.0)) - 0.5;
    acc += jit * uHigh * mix(5.0, 3.0, uShard);

    // kicks: blast outward from an epicentre on the picture
    if (uSeedAmt > 0.0) {
        vec2 ep = vec2(hash11(uSeed * 7.31), hash11(uSeed * 3.17)) - 0.5;
        ep = toQ(uvFromImg(0.5 + ep * 0.6));
        vec2 d = pos - ep;
        float r = length(d) + 0.05;
        float fall = exp(-r * mix(1.2, 2.2, uHold));
        vec2 dir = d / r + (vec2(h2, h3) - 0.5) * 0.9;
        vel += dir * uSeedAmt * fall * (1.0 + 2.0 * h1) * mix(0.9, 1.0, uShard);
    }
    if (uTouch.w > 0.0) {
        vec2 d = pos - toQ(uTouch.xy);
        float g = exp(-dot(d, d) / (uTouch.z * uTouch.z));
        acc += normalize(d + 1e-4) * g * uTouch.w * 60.0;
    }
    float dt = min(uDt, 1.0 / 30.0);
    vel += acc * dt;
    float sp = length(vel);
    if (sp > 8.0) vel *= 8.0 / sp;
    off += vel * dt;
    off = clamp(off, vec2(-4.0), vec2(4.0));
    fragColor = vec4(off, vel);
}
